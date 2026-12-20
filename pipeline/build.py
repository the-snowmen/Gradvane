"""Build public/data/ from the sources. Run: python -m pipeline.build"""
import json
import shutil
from importlib.metadata import version
from pathlib import Path

from . import areas, colleges, downloads, pay, prices, towns
from .census_fields import FIELDS
from .config import (ACROSS_ENDS, ADMIT_SPLITS, AGES, DOLLARS, MAX_MARGIN, MAX_RANGE_MARGIN, MIN_ACROSS, MIN_COLLEGES, MIN_PEOPLE,
                     DOWNLOADS, OUT, RELEASE, SCHEMA_VERSION, SOURCES, TERRITORIES)
from .majors import FIELD_GROUPS, all_majors, family_of
from .sources import checksum, fetch
from .validate import check, check_downloads

# `compared` and `above` are for the list of all majors: how many of a school's majors show pay and have a US median,
# and how many of those are above it.
SCHOOL_COLUMNS = ["id", "name", "city", "state", "lat", "lon", "admits", "campuses", "states", "majors", "compared", "above", "public", "finish", "alias", "opeid6"]
ROW_COLUMNS = ["school", "code", "year1", "year4", "counted", "in_state", "debt"]
# What the list can show in its last column for every school, read only when it is asked for.
# `debt_all` is the debt of all the school's graduates, beside the debt of one major in a major's rows.
COST_COLUMNS = ["id", "tuition_in", "tuition_out", "net", "debt_all", "bands"]
COST_FROM = {"debt_all": "debt"}
SCHOOL_ROW_COLUMNS = ["major", "year1", "year4", "counted"]


def write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def table(columns: list[str], rows: list[dict]) -> dict:
    return {"columns": columns, "rows": [[r[c] for c in columns] for r in rows]}


def build(out: Path = OUT, tables: Path = DOWNLOADS) -> None:
    schools, programs = colleges.read(fetch("programs"), fetch("schools"), fetch("work_location"))
    by_id = {s["id"]: s for s in schools}
    by_code: dict[str, list[dict]] = {}
    for p in programs:
        by_code.setdefault(p["code"], []).append(p)
    # National figures can be blank on suppressed school rows. Each code has one
    # national median per year wherever the source supplies it.
    national_by_code = {}
    for code, programs_of_code in by_code.items():
        national_by_code[code] = {}
        for year in (1, 4):
            values = {p[f"us{year}"] for p in programs_of_code if p[f"us{year}"] is not None}
            if len(values) > 1:
                raise ValueError(f"Conflicting US medians for {code}, year {year}")
            national_by_code[code][f"year{year}"] = next(iter(values), None)
    people = pay.read_people(fetch("people"))
    year, levels = prices.read(fetch("prices"))
    area_year, metros = areas.read(fetch("area_prices"))
    if area_year != year:
        raise SystemExit(f"the price levels of states are of {year}, and those of metro areas of {area_year}")

    if out.exists():
        shutil.rmtree(out)
    index = []
    taught: dict[str, list[dict]] = {}
    # Each major's rows as its file has them, for the download tables.
    by_major: dict[str, list[dict]] = {}
    work: dict[str, dict[str, dict]] = {state: {} for state in people}
    # The same people in all states together, so a state can be set beside the US.
    us_people = pay.everywhere(people)
    us: dict[str, dict[str, dict]] = {"majors": {}, "groups": {name: f for code, name in FIELD_GROUPS.items() if (f := pay.of_group(code, us_people))}}
    groups: dict[str, dict] = {state: {} for state in people}
    for major in all_majors({c: ps[0]["title"] for c, ps in by_code.items()}):
        rows = colleges.rows_of(major, by_code)
        if not rows:
            continue
        benchmarks = {code: national_by_code[code] for code in major.codes if code in by_code}
        combined = len(benchmarks) > 1
        uncertain = []
        for state in people:
            if found := pay.for_major(major, people[state], groups[state]):
                work[state][major.id] = found
            elif major.fields and pay.enough_people(major, people[state]):
                uncertain.append(state)
        if major.fields and (found := pay.figure([p for f in major.fields for p in us_people.get(f, [])])):
            us["majors"][major.id] = found
        index.append({
            "id": major.id, "name": major.name, "also": list(major.also), "family": family_of(major),
            # A list, because a browser sorts an object's number-like keys.
            "codes": [[c, by_code[c][0]["title"].rstrip(".")] for c in major.codes if c in by_code],
            "schools": len(rows), "with_pay": sum(r["year4"] is not None for r in rows),
            "with_pay1": sum(r["year1"] is not None for r in rows),
            # A missing median is withheld for privacy only when the source says PS.
            # The short exception lists serve both school pages and major lists.
            "unavailable": {f"year{k}": [r["school"] for r in rows if r[f"year{k}"] is None and r[f"held{k}"] != "PS"] for k in (1, 4)},
            "us": {"year1": None, "year4": None} if combined else next(iter(benchmarks.values())),
            **({"byCode": benchmarks, "schoolCodes": {r["school"]: r["code"] for r in rows}} if combined else {}),
            **({"field": " / ".join(FIELDS[f] for f in major.fields), "uncertain": uncertain} if major.fields else {}),
            "across": colleges.across(rows), "admission": colleges.by_admission(rows, by_id),
        })
        if bounds := index[-1]["across"]:
            index[-1]["inside"] = sum(r["year4"] is not None and bounds[1] <= r["year4"] <= bounds[2] for r in rows)
        by_major[major.id] = [{**r, "in_state": colleges.share_in_state(r)} for r in rows]
        write(out / "majors" / f"{major.id}.json", table(ROW_COLUMNS, by_major[major.id]))
        for r in rows:
            taught.setdefault(r["school"], []).append({"major": major.id, "code": r["code"], "year1": r["year1"], "year4": r["year4"], "counted": r["counted"]})
    write(out / "majors.json", index)
    for state, figures in work.items():
        for key, f in figures.items():
            national = us["groups"].get(f["group"]) if "group" in f else us["majors"].get(key)
            errors = f.pop("_errors")
            if national:
                f["differenceMargin"] = round(pay.difference_margin(errors, national["_errors"]), 2)
        write(out / "work" / f"{state}.json", figures)
    for estimates in us.values():
        for f in estimates.values():
            del f["_errors"]
    write(out / "us.json", us)
    for school, rows in taught.items():
        # The campuses that share the school's figures, when there are others: id, name, state, and 1 when open.
        shared = by_id[school]["shared"]
        cost, aid = by_id[school]["cost"], by_id[school]["aid"]
        write(out / "schools" / f"{school}.json", {**table(SCHOOL_ROW_COLUMNS, rows), **({"campuses": shared} if shared else {}), **({"cost": cost} if cost else {}), **({"aid": aid} if aid else {})})
    us_year4 = {code: figures["year4"] for code, figures in national_by_code.items()}
    for s in schools:
        s["majors"] = len(taught[s["id"]])
        s["compared"], s["above"] = colleges.above_us(taught[s["id"]], us_year4)
    write(out / "schools.json", table(SCHOOL_COLUMNS, [{**s, "lat": round(s["lat"], 5), "lon": round(s["lon"], 5)} for s in schools]))
    write(out / "costs.json", table(COST_COLUMNS, [{"id": s["id"], **{k: (s["cost"] or {}).get(COST_FROM.get(k, k)) for k in COST_COLUMNS[1:]}} for s in schools]))
    states = {abbr: {"name": name, "prices": levels[name]} for name, abbr in prices.STATES.items()}
    write(out / "states.json", {"price_year": int(year), "states": states})

    write(out / "areas.json", {"price_year": int(year), "areas": metros})
    outlines = fetch("area_outlines")

    def locate(points: list[tuple[float, float]]) -> list[int]:
        return areas.locate(points, outlines, set(metros))

    write(out / "towns.json", {"columns": ["name", "state", "lat", "lon", "area"], "rows": towns.read_towns(fetch("towns"), locate)})
    for digit, zips in towns.read_zips(fetch("zips"), fetch("zip_counties"), locate).items():
        write(out / "zips" / f"{digit}.json", zips)

    latest = downloads.write(downloads.rows_of(schools, index, by_major, work, us, states, metros, int(year)), tables)

    counts = check(out)
    check_downloads(out, tables)
    files = sorted(p for p in out.rglob("*.json"))
    write(out / "manifest.json", {
        "schema_version": SCHEMA_VERSION,
        "dollars": DOLLARS,
        "sources": {k: {n: v for n, v in s.items() if n != "member"} for k, s in SOURCES.items()},
        "rules": {
            "ages": AGES, "min_people": MIN_PEOPLE, "max_margin": MAX_MARGIN, "max_range_margin": MAX_RANGE_MARGIN,
            "admit_splits": ADMIT_SPLITS, "min_colleges": MIN_COLLEGES,
            "across_ends": ACROSS_ENDS, "min_across": MIN_ACROSS, "left_out_of_admission": TERRITORIES,
        },
        "counts": counts,
        "tools": {"duckdb": version("duckdb")},
        "downloads": {"release": RELEASE, "rows": {t["id"]: t["rows"] for t in latest["tables"]}},
        "files": {str(p.relative_to(out)): checksum(p) for p in files if p.parent == out},
    })
    size = sum(p.stat().st_size for p in out.rglob("*.json"))
    print(json.dumps(counts, indent=2), f"\n{len(files) + 1} files, {size / 1e6:.1f} MB")
    print(f"download tables of {RELEASE}: " + ", ".join(f"{t['id']} {t['rows']:,} rows {t['bytes'] / 1e6:.2f} MB" for t in latest["tables"]))


if __name__ == "__main__":
    build()
