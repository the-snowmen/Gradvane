"""Schools and what their graduates earn, from the two College Scorecard files."""
from pathlib import Path
from statistics import median

import duckdb

from .config import ACROSS_ENDS, ADMIT_SPLITS, MIN_ACROSS, MIN_COLLEGES, TERRITORIES
from .majors import Major

# A school is on the map when it is open, has a place and teaches some bachelor's degree
# in person that someone finished in the last two years counted. IPEDSCOUNT1 and 2 are
# those graduates. DISTANCE 3 is a program taught only online.
PROGRAMS = """
    CREATE TABLE programs AS
    SELECT f.UNITID AS school, f.CIPCODE AS code, f.CIPDESC AS title,
           try_cast(f.EARN_MDN_1YR AS DOUBLE)::INT AS year1,
           try_cast(f.EARN_MDN_4YR AS DOUBLE)::INT AS year4,
           try_cast(f.EARN_COUNT_WNE_4YR AS DOUBLE)::INT AS counted,
           try_cast(f.EARN_IN_STATE_4YR AS DOUBLE)::INT AS in_state,
           try_cast(f.EARN_MDN_1YR_NAT AS DOUBLE)::INT AS us1,
           try_cast(f.EARN_MDN_4YR_NAT AS DOUBLE)::INT AS us4
    FROM read_csv('{programs}', all_varchar = true) f
    JOIN all_schools s ON s.UNITID = f.UNITID
    WHERE f.CREDLEV = '3' AND f.DISTANCE <> '3'
      AND coalesce(try_cast(f.IPEDSCOUNT1 AS DOUBLE), 0) + coalesce(try_cast(f.IPEDSCOUNT2 AS DOUBLE), 0) > 0
      AND s.CURROPER = '1' AND s.DISTANCEONLY <> '1'
      AND try_cast(s.LATITUDE AS DOUBLE) IS NOT NULL AND try_cast(s.LONGITUDE AS DOUBLE) IS NOT NULL
"""

# Campuses with the same OPEID6 share one earnings figure for each major.
# An admission rate of 0 means a school took no new students that year, so it is no rate.
SCHOOLS = """
    SELECT s.UNITID, s.INSTNM, s.CITY, s.STABBR, s.LATITUDE::DOUBLE, s.LONGITUDE::DOUBLE,
           nullif(try_cast(s.ADM_RATE AS DOUBLE), 0), g.campuses, g.states
    FROM all_schools s
    JOIN (SELECT OPEID6, count(*) AS campuses, count(DISTINCT STABBR) AS states
          FROM all_schools GROUP BY 1) g USING (OPEID6)
    WHERE s.UNITID IN (SELECT school FROM programs)
    ORDER BY s.UNITID::INT
"""


# Every campus under the federal ID of a school on the map, the main one first. A campus
# can be on the list without being on the map: it has closed, or teaches no bachelor's degree.
CAMPUSES = """
    SELECT s.UNITID, list([c.UNITID, c.INSTNM, c.STABBR, (c.CURROPER = '1')::INT::VARCHAR] ORDER BY c.MAIN DESC, c.INSTNM, c.UNITID::INT)
    FROM all_schools s JOIN all_schools c USING (OPEID6)
    WHERE s.UNITID IN (SELECT school FROM programs)
    GROUP BY 1 HAVING count(*) > 1
"""


def read(programs: Path, schools: Path) -> tuple[list[dict], list[dict]]:
    db = duckdb.connect()
    db.execute(f"CREATE TABLE all_schools AS FROM read_csv('{schools}', all_varchar = true)")
    db.execute(PROGRAMS.format(programs=programs))

    def rows(sql: str, names: str) -> list[dict]:
        return [dict(zip(names.split(), r)) for r in db.execute(sql).fetchall()]

    shared = {school: [[unit, name, state, int(is_open)] for unit, name, state, is_open in campuses]
              for school, campuses in db.execute(CAMPUSES).fetchall()}
    return (
        [{**s, "shared": shared.get(s["id"])} for s in rows(SCHOOLS, "id name city state lat lon admits campuses states")],
        rows("SELECT * FROM programs ORDER BY code, school::INT", "school code title year1 year4 counted in_state us1 us4"),
    )


def share_in_state(program: dict) -> int | None:
    """The percent who work in the school's state. The source adds noise to both counts
    for privacy, which can push it over 100."""
    if program["in_state"] is None or not program["counted"]:
        return None
    return min(100, round(100 * program["in_state"] / program["counted"]))


def rows_of(major: Major, programs: dict[str, list[dict]]) -> list[dict]:
    """One program for each school that teaches the major: the first code with pay 4 years
    out, else the first with pay 1 year out, else the first the school has."""
    by_school: dict[str, list[dict]] = {}
    for code in major.codes:
        for p in programs.get(code, []):
            by_school.setdefault(p["school"], []).append(p)
    return [
        min(ps, key=lambda p: (p["year4"] is None, p["year1"] is None, major.codes.index(p["code"])))
        for _, ps in sorted(by_school.items(), key=lambda kv: int(kv[0]))
    ]


def across(rows: list[dict]) -> list[int] | None:
    """How far apart schools are: the lowest median, the two that 8 of 10 schools lie
    between, and the highest."""
    pays = sorted(r["year4"] for r in rows if r["year4"] is not None)
    if len(pays) < MIN_ACROSS:
        return None
    cut = round((len(pays) - 1) * ACROSS_ENDS)
    return [pays[0], pays[cut], pays[-1 - cut], pays[-1]]


def by_admission(rows: list[dict], schools: dict[str, dict]) -> dict:
    """The typical pay of colleges grouped by the share of applicants they admit. Counts
    colleges in the 50 states and DC with a figure of their own and an admission rate."""
    teach = [(r, schools[r["school"]]) for r in rows if schools[r["school"]]["state"] not in TERRITORIES]
    pairs = [(s["admits"], r["year4"]) for r, s in teach
             if r["year4"] is not None and s["admits"] is not None and s["campuses"] == 1]
    out = {"teach": len(teach), "counted": len(pairs), "groups": []}
    for splits in ADMIT_SPLITS:
        edges = (0, *splits, 1.01)
        groups = [[pay for rate, pay in pairs if lo <= rate < hi] for lo, hi in zip(edges, edges[1:])]
        if min(map(len, groups)) >= MIN_COLLEGES:
            out["groups"] = [{"from": lo, "to": min(hi, 1), "colleges": len(g), "typical": round(median(g))}
                             for lo, hi, g in zip(edges, edges[1:], groups)]
            break
    return out
