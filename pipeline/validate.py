"""Checks on the files that were written. The build fails if one does not hold."""
import csv
import hashlib
import json
from pathlib import Path


def need(ok: bool, message: str) -> None:
    if not ok:
        raise SystemExit(f"The data is not right: {message}")


def load(path: Path) -> list[dict]:
    t = json.loads(path.read_text(encoding="utf-8"))
    return [dict(zip(t["columns"], r)) for r in t["rows"]]


def check(out: Path) -> dict:
    schools = {s["id"]: s for s in load(out / "schools.json")}
    majors = json.loads((out / "majors.json").read_text(encoding="utf-8"))
    states = json.loads((out / "states.json").read_text(encoding="utf-8"))["states"]
    need(len(states) == 51, "a state or DC has no price level")
    need(len({m["id"] for m in majors}) == len(majors), "two majors have the same id")
    need(len({m["name"] for m in majors}) == len(majors), "two majors have the same name")
    need(all(m["id"] != "all" for m in majors), "a major has the id the page keeps for all majors")
    need(all(m["family"] and m["family"][0].isupper() and not m["family"].isupper() for m in majors), "a major has no family, or one in capitals")
    codes = [c for m in majors for c, _ in m["codes"]]
    need(len(set(codes)) == len(codes), "a code is in two majors")
    for s in schools.values():
        need(len(s["opeid6"]) == 6 and s["opeid6"].isdigit(), f"{s['name']} has an invalid reporting ID")
        need(-15 < s["lat"] < 72 and (s["lon"] < -64 or s["lon"] > 130), f"{s['name']} is off the map")
        need(s["admits"] is None or 0 < s["admits"] <= 1, f"{s['name']} has an odd admission rate")
        need(isinstance(s["public"], bool), f"{s['name']} has no school type")
        need(s["finish"] is None or 0 <= s["finish"] <= 1, f"{s['name']} has an odd graduation rate")
    group_counts = {}
    rows = pay = owed = 0
    by_school = {p.stem: {r["major"]: r for r in load(p)} for p in (out / "schools").glob("*.json")}
    need(by_school.keys() == schools.keys(), "a school has no file, or a file has no school")
    taught: set[str] = set()
    for m in majors:
        table = load(out / "majors" / f"{m['id']}.json")
        ids = [r["school"] for r in table]
        need(len(set(ids)) == len(ids), f"a school is in {m['name']} twice")
        need(set(ids) <= schools.keys(), f"{m['name']} has a school that is not in the list")
        need(len(ids) == m["schools"], f"the count of {m['name']} is wrong")
        for year, key in (("year1", "with_pay1"), ("year4", "with_pay")):
            missing = {r["school"] for r in table if r[year] is None}
            need(m[key] == len(table) - len(missing), f"{m['name']} has the wrong pay count for {year}")
            need(set(m["unavailable"][year]) <= missing, f"{m['name']} has a reason for a reported figure")
        if m["across"]:
            need(m["across"] == sorted(m["across"]), f"the range of {m['name']} is not in order")
        for r in table:
            its = by_school[r["school"]].get(m["id"])
            need(its is not None and (its["year1"], its["year4"], its["counted"]) == (r["year1"], r["year4"], r["counted"]), f"{m['name']} differs in the file of a school")
            need((r["year4"] is None) == (r["counted"] is None), f"{m['name']} has pay without a count of graduates, or a count without pay")
            need(r["code"] in dict(m["codes"]), f"{m['name']} has a row of another major")
            for k in ("year1", "year4"):
                need(r[k] is None or 5_000 < r[k] < 400_000, f"{m['name']} has pay of {r[k]}")
            if r["year4"] is not None and r["counted"] is not None:
                key = (schools[r["school"]]["opeid6"], r["code"])
                need(group_counts.setdefault(key, r["counted"]) == r["counted"], f"conflicting graduate counts for {key}")
            need(r["in_state"] is None or 0 <= r["in_state"] <= 100, f"{m['name']} has an odd share")
            need(r["debt"] is None or 1_000 <= r["debt"] < 150_000, f"{m['name']} has debt of {r['debt']}")
        rows += len(table)
        pay += sum(r["year4"] is not None for r in table)
        owed += sum(r["debt"] is not None for r in table)
        taught |= set(ids)
    need(taught == schools.keys(), "a school teaches no major")
    need(sum(map(len, by_school.values())) == rows, "the files of the schools have other rows")
    need(all(len(by_school[s]) == schools[s]["majors"] for s in schools), "a count of majors is wrong")
    index = {m["id"]: m for m in majors}
    compared = above = 0
    for s in schools.values():
        # Counted here as the page of a school counts them, from the school's own file.
        beside = []
        for r in by_school[s["id"]].values():
            major = index[r["major"]]
            national = major["byCode"][major["schoolCodes"][s["id"]]] if "byCode" in major else major["us"]
            if r["year4"] is not None and national["year4"] is not None:
                beside.append((r["year4"], national["year4"]))
        need((s["compared"], s["above"]) == (len(beside), sum(own > us for own, us in beside)), f"{s['name']} counts its majors above the US median wrong")
        compared += s["compared"] > 0
        above += s["above"]
    for s in schools.values():
        named = json.loads((out / "schools" / f"{s['id']}.json").read_text(encoding="utf-8")).get("campuses")
        need((named is None) == (s["campuses"] == 1), f"{s['name']} shares its figures and names no campus, or the other way around")
        if named:
            need(len(named) == s["campuses"] and len({state for _, _, state, _ in named}) == s["states"], f"the campuses of {s['name']} do not match their count")
            need([unit for unit, _, _, _ in named].count(s["id"]) == 1, f"{s['name']} is not among its own campuses")
    costs = {c["id"]: c for c in load(out / "costs.json")}
    need(costs.keys() == schools.keys(), "a school is missing from the costs, or the costs have another school")
    for s in schools.values():
        cost = json.loads((out / "schools" / f"{s['id']}.json").read_text(encoding="utf-8")).get("cost") or {}
        need(all(cost.get(k) == costs[s["id"]][listed] for k, listed in (("tuition_in", "tuition_in"), ("tuition_out", "tuition_out"), ("net", "net"), ("debt", "debt_all"))), f"the costs of {s['name']} differ in its own file")
        need(cost.get("bands") == costs[s["id"]]["bands"], f"{s['name']} has different net prices by income")
        need(not cost or (s["public"], s["finish"]) == (cost["public"], cost.get("finish")), f"{s['name']} has different school details")
        need(all(0 <= cost.get(k, 0) < 100_000 for k in ("tuition_in", "tuition_out", "full")), f"{s['name']} has an odd tuition or cost: {cost}")
        need(all(-30_000 < price < 100_000 for price in [cost.get("net", 0), *cost.get("bands", [])] if price is not None) and len(cost.get("bands", [0] * 5)) == 5, f"{s['name']} has an odd net price: {cost}")
        need(1_000 <= cost.get("debt", 1_000) < 150_000 and 0 <= cost.get("finish", 0) <= 1, f"{s['name']} has an odd debt or share who finish: {cost}")
        need(not cost or isinstance(cost.get("public"), bool), f"{s['name']} does not say whether it is public")
    towns = load(out / "towns.json")
    need(len({(t["name"], t["state"]) for t in towns}) == len(towns), "a town is listed twice")
    zips = [z for p in sorted((out / "zips").glob("*.json")) for z in json.loads(p.read_text()).values()]
    need(len(zips) > 33_000, "ZIP codes are missing")
    areas = json.loads((out / "areas.json").read_text(encoding="utf-8"))
    need(areas["price_year"] == json.loads((out / "states.json").read_text(encoding="utf-8"))["price_year"], "states and metro areas have prices of different years")
    need(all(50 < a["prices"] < 150 and a["name"] and a["states"] for a in areas["areas"].values()), "a metro area has no name, no state or no price level")
    in_area = [(t["state"], t["area"]) for t in towns if t["area"]] + [(z[2], z[3]) for z in zips if z[3]]
    need(all(str(area) in areas["areas"] and state in areas["areas"][str(area)]["states"] for state, area in in_area),
         "a town or a ZIP code is in a metro area that is not in its state")
    need({area for _, area in in_area} == {int(a) for a in areas["areas"]}, "a metro area has no town in it")
    work = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted((out / "work").glob("*.json"))}
    need(work.keys() == states.keys(), "a state has no file of pay, or a file has no state")
    us = json.loads((out / "us.json").read_text(encoding="utf-8"))
    for state, figures in {**work, "the US": us["majors"], "the US, by group": us["groups"]}.items():
        need(state == "the US, by group" or figures.keys() <= {m["id"] for m in majors}, f"{state} has pay for a major that is not in the list")
        for f in figures.values():
            need(f["people"] >= 30 and 5_000 < f["median"] < 400_000 and 0 < f["margin"] <= 0.15 * f["median"] + 1, f"{state} has an odd figure: {f}")
            need("half" not in f or f["half"][0] <= f["median"] <= f["half"][1], f"{state} has a middle half that is not in order: {f}")
    return {"towns": len(towns), "zips": len(zips), "metro_areas": len(areas["areas"]), "towns_and_zips_in_an_area": len(in_area), "schools": len(schools), "majors": len(majors), "rows": rows, "rows_with_pay": pay,
            "rows_with_debt": owed, **{f"schools_with_{name}": sum(c[k] is not None for c in costs.values()) for k, name in (("tuition_in", "tuition"), ("net", "net_price"), ("debt_all", "debt"))},
            "majors_with_state_pay": {state: len(figures) for state, figures in work.items()},
            "schools_with_a_major_to_compare": compared, "majors_above_the_us_median": above, "majors_with_us_pay": len(us["majors"]), "groups_with_us_pay": len(us["groups"])}


def number(cell: str) -> float | None:
    return float(cell) if cell else None


def check_downloads(out: Path, tables: Path) -> dict[str, int]:
    """The download tables against the files the page reads, cell by cell. A table that
    says something the page does not, or leaves a figure out, stops the build."""
    latest = json.loads((tables / "latest.json").read_text(encoding="utf-8"))
    notes = latest["notes"]
    need(notes["file"] == f"{latest['release']}/SOURCES.txt", "source notes belong to another release")
    data = (tables / notes["file"]).read_bytes()
    need(len(data) == notes["bytes"] and hashlib.sha256(data).hexdigest() == notes["sha256"], "SOURCES.txt differs from latest.json")
    found: dict[str, list[dict]] = {}
    for t in latest["tables"]:
        path = tables / t["file"]
        data = path.read_bytes()
        need(len(data) == t["bytes"] and hashlib.sha256(data).hexdigest() == t["sha256"], f"{t['file']} is not the file latest.json describes")
        with path.open(encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            found[t["id"]] = list(reader)
            need(reader.fieldnames == [name for name, _ in t["columns"]], f"{t['file']} has other columns than latest.json names")
        need(len(found[t["id"]]) == t["rows"], f"{t['file']} has another count of rows than latest.json says")
        need(all(meaning and not meaning.endswith(".") for _, meaning in t["columns"]), f"a column of {t['file']} has no meaning, or one that ends in a period")

    def same(table: str, got: list, expected: list, what: str) -> None:
        need(len(got) == len(expected), f"{table} has {len(got)} rows and the page has {len(expected)}")
        for a, b in zip(got, expected):
            need(a == b, f"{table} differs from the page for {what}: {a} is not {b}")

    schools = load(out / "schools.json")
    same("colleges", [[r["unitid"], r["name"], r["city"], r["state"], number(r["latitude"]), number(r["longitude"]), number(r["admission_rate"]),
                       number(r["campuses"]), number(r["campus_states"]), number(r["majors"]), r["opeid6"]] for r in found["colleges"]],
         [[s["id"], s["name"], s["city"], s["state"], s["lat"], s["lon"], s["admits"], s["campuses"], s["states"], s["majors"], s["opeid6"]] for s in schools], "a college")

    majors = json.loads((out / "majors.json").read_text(encoding="utf-8"))
    same("majors", [[r["major_id"], r["name"], r["family"], r["cip4"].split(";"), number(r["colleges"]), number(r["colleges_with_pay"]), number(r["us_median_1yr"]),
                     number(r["us_median_4yr"]), number(r["colleges_low_4yr"]), number(r["colleges_high_4yr"])] for r in found["majors"]],
         [[m["id"], m["name"], m["family"], [code for code, _ in m["codes"]], m["schools"], m["with_pay"], m["us"]["year1"], m["us"]["year4"],
           *((m["across"][1], m["across"][2]) if m["across"] else (None, None))] for m in majors], "a major")

    pay = [(m["id"], r) for m in majors for r in load(out / "majors" / f"{m['id']}.json")]
    same("program_earnings", [[r["unitid"], r["major_id"], r["cip4"], number(r["median_1yr"]), number(r["median_4yr"]), number(r["graduates_counted"]),
                               number(r["share_working_in_state"]), number(r["median_debt"])] for r in found["program_earnings"]],
         [[r["school"], major, r["code"], r["year1"], r["year4"], r["counted"], r["in_state"], r["debt"]] for major, r in pay], "a college and major")
    index = {m["id"]: m for m in majors}
    for row in found["program_earnings"]:
        major = index[row["major_id"]]
        if "byCode" in major:
            need(major["schoolCodes"][row["unitid"]] == row["cip4"], "wrong school benchmark code")
        national = major.get("byCode", {}).get(row["cip4"], major["us"])
        need(all(number(row[f"us_median_{y}yr"]) == national[f"year{y}"] for y in (1, 4)), "wrong national benchmark")
    unavailable = {m["id"]: set(m["unavailable"]["year4"]) for m in majors}
    for r in found["program_earnings"]:
        need((r["unitid"] in unavailable[r["major_id"]]) == (r["earnings_note"] == "not available"), "wrong reason for missing four-year earnings")
        need((r["median_4yr"] == "") == bool(r["earnings_note"]) and (r["median_debt"] == "") == bool(r["debt_note"]),
             f"program_earnings has an empty figure without its reason, or a reason beside a figure: {r}")

    work = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted((out / "work").glob("*.json"))}
    us = json.loads((out / "us.json").read_text(encoding="utf-8"))
    figures = [(state, major, f.get("group", ""), f) for state in sorted(work) for major, f in work[state].items()]
    figures += [("US", major, f.get("group", ""), f) for major, f in us["majors"].items()] + [("US", "", group, f) for group, f in us["groups"].items()]
    same("state_field_earnings", [[r["state"], r["major_id"], r["field_group"], number(r["people"]), number(r["median"]), number(r["margin"]),
                                   number(r["middle_half_low"]), number(r["middle_half_high"]), r["census_field"], number(r["difference_margin"])] for r in found["state_field_earnings"]],
         [[state, major, group, f["people"], f["median"], f["margin"], *f.get("half", [None, None]), group or index[major]["field"], f.get("differenceMargin")] for state, major, group, f in figures], "a state and major")

    states = json.loads((out / "states.json").read_text(encoding="utf-8"))
    areas = json.loads((out / "areas.json").read_text(encoding="utf-8"))
    same("state_prices", [[r["kind"], r["code"], r["name"], number(r["price_level"]), r["states"], number(r["year"])] for r in found["state_prices"]],
         [*(["state", code, s["name"], s["prices"], "", states["price_year"]] for code, s in states["states"].items()),
          *(["metro", code, a["name"], a["prices"], ";".join(a["states"]), areas["price_year"]] for code, a in areas["areas"].items())], "a state or metro area")

    costs = {s["id"]: json.loads((out / "schools" / f"{s['id']}.json").read_text(encoding="utf-8")).get("cost") or {} for s in schools}
    bands = ["net_price_0_30k", "net_price_30k_48k", "net_price_48k_75k", "net_price_75k_110k", "net_price_over_110k"]
    same("college_costs", [[r["unitid"], number(r["tuition_in_state"]), number(r["tuition_out_of_state"]), number(r["net_price"]), [number(r[band]) for band in bands],
                            number(r["cost_before_grants"]), number(r["median_debt"]), number(r["share_finishing"])] for r in found["college_costs"]],
         [[s["id"], c.get("tuition_in"), c.get("tuition_out"), c.get("net"), c.get("bands", [None] * 5), c.get("full"), c.get("debt"), s["finish"]] for s in schools for c in [costs[s["id"]]]],
         "a college")
    for r in found["college_costs"]:
        priced = r["net_price"] != "" or any(r[band] != "" for band in bands)
        need((r["median_debt"] == "") == bool(r["debt_note"]), f"college_costs has an empty debt without its reason, or a reason beside a figure: {r}")
        need(r["net_price_counts"] == ("" if not priced else "in-state students" if costs[r["unitid"]]["public"] else "all students"), f"college_costs says the wrong students for a net price: {r}")
    return {t["id"]: t["rows"] for t in latest["tables"]}
