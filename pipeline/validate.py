"""Checks on the files that were written. The build fails if one does not hold."""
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
    need(all(m["family"] and m["family"][0].isupper() and not m["family"].isupper() for m in majors), "a major has no family, or one in capitals")
    codes = [c for m in majors for c, _ in m["codes"]]
    need(len(set(codes)) == len(codes), "a code is in two majors")
    for s in schools.values():
        need(-15 < s["lat"] < 72 and (s["lon"] < -64 or s["lon"] > 130), f"{s['name']} is off the map")
        need(s["admits"] is None or 0 < s["admits"] <= 1, f"{s['name']} has an odd admission rate")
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
        if m["across"]:
            need(m["across"] == sorted(m["across"]), f"the range of {m['name']} is not in order")
        for r in table:
            its = by_school[r["school"]].get(m["id"])
            need(its is not None and (its["year1"], its["year4"], its["counted"]) == (r["year1"], r["year4"], r["counted"]), f"{m['name']} differs in the file of a school")
            need((r["year4"] is None) == (r["counted"] is None), f"{m['name']} has pay without a count of graduates, or a count without pay")
            need(r["code"] in dict(m["codes"]), f"{m['name']} has a row of another major")
            for k in ("year1", "year4"):
                need(r[k] is None or 5_000 < r[k] < 400_000, f"{m['name']} has pay of {r[k]}")
            need(r["in_state"] is None or 0 <= r["in_state"] <= 100, f"{m['name']} has an odd share")
            need(r["debt"] is None or 1_000 <= r["debt"] < 150_000, f"{m['name']} has debt of {r['debt']}")
        rows += len(table)
        pay += sum(r["year4"] is not None for r in table)
        owed += sum(r["debt"] is not None for r in table)
        taught |= set(ids)
    need(taught == schools.keys(), "a school teaches no major")
    need(sum(map(len, by_school.values())) == rows, "the files of the schools have other rows")
    need(all(len(by_school[s]) == schools[s]["majors"] for s in schools), "a count of majors is wrong")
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
        need(all(cost.get(k) == costs[s["id"]][k] for k in ("tuition_in", "tuition_out", "net")), f"the costs of {s['name']} differ in its own file")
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
            "rows_with_debt": owed, **{f"schools_with_{name}": sum(c[k] is not None for c in costs.values()) for k, name in (("tuition_in", "tuition"), ("net", "net_price"))},
            "majors_with_state_pay": {state: len(figures) for state, figures in work.items()},
            "majors_with_us_pay": len(us["majors"]), "groups_with_us_pay": len(us["groups"])}
