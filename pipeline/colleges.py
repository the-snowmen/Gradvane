"""Schools and what their graduates earn, from the two College Scorecard files."""
from pathlib import Path
from statistics import median
from urllib.parse import urlsplit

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
           try_cast(h.EARN_IN_STATE_4YR AS INT) AS in_state,
           try_cast(h.EARN_COUNT_WNE_4YR AS INT) AS location_total,
           try_cast(f.EARN_MDN_1YR_NAT AS DOUBLE)::INT AS us1,
           try_cast(f.EARN_MDN_4YR_NAT AS DOUBLE)::INT AS us4,
           try_cast(f.DEBT_ALL_STGP_EVAL_MDN AS DOUBLE)::INT AS debt,
           -- What the source wrote in place of a figure it does not give, for the download tables.
           CASE WHEN try_cast(f.EARN_MDN_1YR AS DOUBLE) IS NULL THEN f.EARN_MDN_1YR END AS held1,
           CASE WHEN try_cast(f.EARN_MDN_4YR AS DOUBLE) IS NULL THEN f.EARN_MDN_4YR END AS held4,
           CASE WHEN try_cast(f.DEBT_ALL_STGP_EVAL_MDN AS DOUBLE) IS NULL THEN f.DEBT_ALL_STGP_EVAL_MDN END AS held_debt
    FROM read_csv('{programs}', all_varchar = true) f
    JOIN all_schools s ON s.UNITID = f.UNITID
    -- Both employment counts must come from the same historical table.
    -- The most recent file pairs the older numerator with a newer denominator.
    LEFT JOIN read_csv('{location}', all_varchar = true) h
      ON h.UNITID = f.UNITID AND h.OPEID6 = f.OPEID6
     AND h.CIPCODE = f.CIPCODE AND h.CREDLEV = f.CREDLEV
    WHERE f.CREDLEV = '3' AND f.DISTANCE <> '3'
      AND coalesce(try_cast(f.IPEDSCOUNT1 AS DOUBLE), 0) + coalesce(try_cast(f.IPEDSCOUNT2 AS DOUBLE), 0) > 0
      AND s.CURROPER = '1' AND s.DISTANCEONLY <> '1'
      AND try_cast(s.LATITUDE AS DOUBLE) IS NOT NULL AND try_cast(s.LONGITUDE AS DOUBLE) IS NOT NULL
"""

# Campuses with the same OPEID6 share one earnings figure for each major.
# An admission rate of 0 means a school took no new students that year, so it is no rate.
SCHOOLS = """
    SELECT s.UNITID, s.OPEID6, s.INSTNM, s.CITY, s.STABBR, s.LATITUDE::DOUBLE, s.LONGITUDE::DOUBLE,
           nullif(try_cast(s.ADM_RATE AS DOUBLE), 0), g.campuses, g.states,
           CASE WHEN s.CONTROL IN ('1', '2', '3') THEN s.CONTROL = '1' END,
           try_cast(s.C150_4 AS DOUBLE), s.INSTURL
    FROM all_schools s
    JOIN (SELECT OPEID6, count(*) AS campuses, count(DISTINCT STABBR) AS states
          FROM all_schools GROUP BY 1) g USING (OPEID6)
    WHERE s.UNITID IN (SELECT school FROM programs)
    ORDER BY s.UNITID::INT
"""


# What a year costs and what graduates owe, for each school on the map. Net price is in one
# column for public schools and another for private ones. The five after it are the net
# price by family income, lowest income first. COSTT4_A is the cost before grants at schools
# that run by the school year, COSTT4_P at those that run by the program.
NET = "coalesce(try_cast(s.NPT4{band}_PUB AS DOUBLE), try_cast(s.NPT4{band}_PRIV AS DOUBLE))::INT"
COSTS = f"""
    SELECT s.UNITID,
           try_cast(s.TUITIONFEE_IN AS DOUBLE)::INT, try_cast(s.TUITIONFEE_OUT AS DOUBLE)::INT,
           {NET.format(band="")}, [{", ".join(NET.format(band=band) for band in "12345")}],
           coalesce(try_cast(s.COSTT4_A AS DOUBLE), try_cast(s.COSTT4_P AS DOUBLE))::INT,
           try_cast(s.GRAD_DEBT_MDN AS DOUBLE)::INT, try_cast(s.C150_4 AS DOUBLE), s.CONTROL = '1'
    FROM all_schools s
    WHERE s.UNITID IN (SELECT school FROM programs)
"""
COST_NAMES = "tuition_in tuition_out net bands full debt finish public"

# Pay counts only graduates who had federal aid. How many students that is at a school: the
# shares of its undergraduates in one year with a Pell grant and with a federal loan, 0 to 1.
# The source has no share with either, so the page says the larger one as "at least".
AID = """
    SELECT s.UNITID, try_cast(s.PCTPELL AS DOUBLE), try_cast(s.PCTFLOAN AS DOUBLE)
    FROM all_schools s
    WHERE s.UNITID IN (SELECT school FROM programs)
"""


# Every campus under the federal ID of a school on the map, the main one first. A campus
# can be on the list without being on the map: it has closed, or teaches no bachelor's degree.
CAMPUSES = """
    SELECT s.UNITID, list([c.UNITID, c.INSTNM, c.STABBR, (c.CURROPER = '1')::INT::VARCHAR] ORDER BY c.MAIN DESC, c.INSTNM, c.UNITID::INT)
    FROM all_schools s JOIN all_schools c USING (OPEID6)
    WHERE s.UNITID IN (SELECT school FROM programs)
    GROUP BY 1 HAVING count(*) > 1
"""


def school_alias(url: str | None) -> str | None:
    """The school's own .edu domain often gives its familiar short name, e.g. web.mit.edu."""
    if not url:
        return None
    parts = (urlsplit(url if "://" in url else "//" + url).hostname or "").split(".")
    if len(parts) < 2 or parts[-1] != "edu":
        return None
    key = parts[-2].replace("-", "")
    return key if key.isalnum() and 2 <= len(key) <= 18 else None


def read(programs: Path, schools: Path, location: Path) -> tuple[list[dict], list[dict]]:
    db = duckdb.connect()
    db.execute(f"CREATE TABLE all_schools AS FROM read_csv('{schools}', all_varchar = true)")
    db.execute(PROGRAMS.format(programs=programs, location=location))

    def rows(sql: str, names: str) -> list[dict]:
        return [dict(zip(names.split(), r)) for r in db.execute(sql).fetchall()]

    shared = {school: [[unit, name, state, int(is_open)] for unit, name, state, is_open in campuses]
              for school, campuses in db.execute(CAMPUSES).fetchall()}
    costs = {school: cost_of(dict(zip(COST_NAMES.split(), figures))) for school, *figures in db.execute(COSTS).fetchall()}
    aid = {school: {"pell": round(pell, 4), "loan": round(loan, 4)} for school, pell, loan in db.execute(AID).fetchall() if pell is not None and loan is not None}
    debt_held = dict(db.execute("SELECT UNITID, GRAD_DEBT_MDN FROM all_schools WHERE try_cast(GRAD_DEBT_MDN AS DOUBLE) IS NULL").fetchall())
    return (
        [{**s, "alias": school_alias(s["url"]), "finish": round(s["finish"], 3) if s["finish"] is not None else None,
          "shared": shared.get(s["id"]), "cost": costs[s["id"]], "aid": aid.get(s["id"]), "debt_held": debt_held.get(s["id"])}
         for s in rows(SCHOOLS, "id opeid6 name city state lat lon admits campuses states public finish url")],
        rows("SELECT * FROM programs ORDER BY code, school::INT", "school code title year1 year4 counted in_state location_total us1 us4 debt held1 held4 held_debt"),
    )


def cost_of(found: dict) -> dict | None:
    """A school's cost figures without the empty ones, or None when it has none. The net
    price by family income keeps all five bands, with None for one the source holds back,
    and is left out when all five are empty. `public` says whether the net price counts
    in-state students only."""
    out = {k: v for k, v in found.items() if v is not None and k not in ("bands", "public", "finish")}
    if any(band is not None for band in found["bands"]):
        out["bands"] = found["bands"]
    if not out:
        return None
    if found["finish"] is not None:
        out["finish"] = round(found["finish"], 3)
    return {**out, "public": bool(found["public"])}


def share_in_state(program: dict) -> int | None:
    """Use only comparable four-year counts. Privacy noise can make a pair inconsistent."""
    local, total = program["in_state"], program["location_total"]
    if local is None or not total or not 0 <= local <= total:
        return None
    return round(100 * local / total)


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


def above_us(rows: list[dict], us: dict[str, int | None]) -> tuple[int, int]:
    """How many of a school's majors can be set beside the US median for the same major,
    4 years out, and how many of those are above it. `us` is that median by the id of the major."""
    compared = [r for r in rows if r["year4"] is not None and us.get(r["major"]) is not None]
    return len(compared), sum(r["year4"] > us[r["major"]] for r in compared)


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
