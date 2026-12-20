"""The files in public/data/, against figures worked out separately from the same sources
before this pipeline was written."""
import csv
import hashlib
import json
import shutil
from pathlib import Path

import pytest

from pipeline.config import DOWNLOADS, OUT, RELEASE
from pipeline.validate import check, check_downloads, load

MAJORS = {m["name"]: m for m in json.loads((OUT / "majors.json").read_text(encoding="utf-8"))}
SCHOOLS = {s["name"]: s for s in load(OUT / "schools.json")}


def rows(major):
    return {r["school"]: r for r in load(OUT / "majors" / f"{MAJORS[major]['id']}.json")}


def at(major, school):
    return rows(major)[SCHOOLS[school]["id"]]


def test_the_files_pass_their_own_checks():
    counts = check(OUT)
    assert counts == json.loads((OUT / "manifest.json").read_text())["counts"]
    assert counts["schools"] == 2142


def test_accounting_uses_earlier_location_counts_and_current_earnings_counts():
    for school, share, counted in [
        ("Herzing University-Madison", 52, 20), ("Herzing University-Kenosha", 52, 20),
        ("University of Wisconsin-Madison", 43, 90), ("Marquette University", 45, 76),
        ("Carroll University", 83, 27),
    ]:
        row = at("Accounting", school)
        assert (row["in_state"], row["counted"]) == (share, counted)
    assert SCHOOLS["Herzing University-Madison"]["opeid6"] == SCHOOLS["Herzing University-Kenosha"]["opeid6"] == "009621"


def test_accounting_near_la_crosse():
    eau_claire = at("Accounting", "University of Wisconsin-Eau Claire")
    assert (eau_claire["year4"], eau_claire["in_state"]) == (83018, 66)
    assert SCHOOLS["University of Wisconsin-Eau Claire"]["admits"] == pytest.approx(0.82, abs=0.005)
    assert at("Accounting", "Viterbo University")["year4"] == 60949
    assert at("Accounting", "Clarke University")["year4"] is None
    assert MAJORS["Accounting"]["us"]["year4"] == 76194


def work(state, major):
    return json.loads((OUT / "work" / f"{state}.json").read_text(encoding="utf-8")).get(MAJORS[major]["id"])


# Worked out a second way, with one query over the Census Bureau's files of all states.
@pytest.mark.parametrize("state, major, people, median, margin", [
    ("WI", "Accounting", 89, 64018, 4287), ("WI", "Nursing", 191, 71594, 1831), ("WI", "Mechanical engineering", 113, 80438, 6803),
    ("WI", "Computer science", 104, 79431, 7418), ("CA", "Computer science", 1666, 104947, 2782), ("TX", "Nursing", 788, 68216, 2198),
    ("NY", "Accounting", 404, 72618, 6804), ("DC", "Political science", 275, 73463, 6052)])
def test_pay_of_young_graduates_working_in_a_state(state, major, people, median, margin):
    got = work(state, major)
    assert (got["people"], got["median"]) == (people, median)
    assert got["margin"] == pytest.approx(margin, abs=1)


def test_the_same_people_in_all_states_together():
    us = json.loads((OUT / "us.json").read_text(encoding="utf-8"))
    # Worked out a second way, with one query over the Census Bureau's files of all states.
    accounting, social = us["majors"][MAJORS["Accounting"]["id"]], us["groups"]["social science"]
    assert (accounting["people"], accounting["median"], accounting["margin"]) == (4881, 66821, 1542)
    assert (social["people"], social["median"], social["margin"]) == (13030, 58094, 1127)
    assert len(us["majors"]) == 97 and len(us["groups"]) == 19
    # Every figure of a group of majors in a state has the same group in the US to stand beside.
    groups = {f["group"] for p in (OUT / "work").glob("*.json") for f in json.loads(p.read_text()).values() if "group" in f}
    assert groups <= us["groups"].keys()


def test_the_middle_half_is_left_out_when_it_is_too_uncertain():
    assert work("WI", "Accounting")["half"] == [51778, 76144]
    assert all("half" not in work("WI", m) for m in ("Mechanical engineering", "Psychology", "Finance"))


def test_every_state_has_a_file_and_a_small_one_can_be_empty():
    counts = check(OUT)["majors_with_state_pay"]
    assert len(counts) == 51 and counts["CA"] == 94 and counts["WI"] == 74
    assert counts["AK"] == counts["WY"] == 0
    assert work("WI", "Civil engineering")["people"] == 31  # its own figure, with the people who drive in from other states
    assert work("MT", "Accounting") is None and work("MT", "Special education")["group"] == "education"


@pytest.mark.parametrize("major, teach, colleges, typical", [
    ("Accounting", 908, [16, 31, 161, 324], [108672, 86222, 77426, 72796]),
    ("Nursing", 942, [19, 35, 158, 340], [87763, 87582, 84492, 83952])])
def test_pay_by_admission_rate(major, teach, colleges, typical):
    got = MAJORS[major]["admission"]
    assert got["teach"] == teach and got["counted"] == sum(colleges)
    assert [g["colleges"] for g in got["groups"]] == colleges
    assert [g["typical"] for g in got["groups"]] == pytest.approx(typical, abs=1)


def test_computer_science_finds_uw_madison():
    madison = at("Computer science", "University of Wisconsin-Madison")
    assert (madison["code"], madison["year4"]) == ("1101", 119655)
    major = MAJORS["Computer science"]
    assert major["us"]["year4"] is None
    assert major["byCode"]["1107"]["year4"] == 107009
    assert major["byCode"][major["schoolCodes"]["240444"]]["year4"] == 92374


def test_campuses_that_share_a_figure_are_marked():
    assert SCHOOLS["Rasmussen University-Wisconsin"]["campuses"] == 19


def test_prices():
    states = json.loads((OUT / "states.json").read_text())
    assert states["price_year"] == 2024 and states["states"]["WI"] == {"name": "Wisconsin", "prices": 94.095}


def test_towns_and_zip_codes():
    towns = {(t["name"], t["state"]): t for t in load(OUT / "towns.json")}
    assert towns["La Crosse", "WI"]["lat"] == pytest.approx(43.825)
    assert towns["San Francisco", "CA"]["lon"] == pytest.approx(-122.419)
    assert json.loads((OUT / "zips" / "5.json").read_text())["54601"][2] == "WI"
    assert json.loads((OUT / "zips" / "0.json").read_text())["00601"][2] == "PR"


def test_metro_areas_and_the_towns_in_them():
    areas = json.loads((OUT / "areas.json").read_text(encoding="utf-8"))
    assert areas["price_year"] == json.loads((OUT / "states.json").read_text())["price_year"] == 2024
    assert len(areas["areas"]) == 387
    assert areas["areas"]["29100"] == {"name": "La Crosse", "states": ["WI", "MN"], "prices": 91.769}
    assert areas["areas"]["35620"] == {"name": "New York", "states": ["NY", "NJ"], "prices": 112.563}
    towns = {(t["name"], t["state"]): t["area"] for t in load(OUT / "towns.json")}
    # La Crescent is across the river in Minnesota, in the same area. Dodgeville's county is part of Madison's.
    assert [towns[t] for t in (("La Crosse", "WI"), ("La Crescent", "MN"), ("Madison", "WI"), ("Dodgeville", "WI"), ("Fort Worth", "TX"))] == [29100, 29100, 31540, 31540, 19100]
    assert [towns[t] for t in (("Rhinelander", "WI"), ("Juneau", "AK"), ("San Juan", "PR"))] == [0, 0, 0]
    zips = {z: v for p in (OUT / "zips").glob("*.json") for z, v in json.loads(p.read_text()).items()}
    assert [zips[z][3] for z in ("54601", "10001", "54501")] == [29100, 35620, 0]
    # The simplified cartographic outlines lost these points along the coast and Lake Michigan.
    assert [towns[t] for t in (("Portland", "ME"), ("Santa Monica", "CA"))] == [38860, 31080]
    assert [zips[z][3] for z in ("03905", "60208")] == [38860, 16980]
    # Every town and ZIP code in an area is in a state that the area's name has.
    assert all(state in areas["areas"][str(area)]["states"] for (_, state), area in towns.items() if area)
    assert all(state in areas["areas"][str(area)]["states"] for _, _, state, area in zips.values() if area)
    assert (sum(map(bool, towns.values())), sum(1 for v in zips.values() if v[3])) == (16809, 18581)


def test_the_range_across_schools():
    # 666 schools show pay for accounting: the 67th from each end is the 10% mark.
    assert MAJORS["Accounting"]["across"] == [20245, 58430, 96109, 141931]
    assert MAJORS["Computer science"]["across"] == [29212, 68774, 137931, 268121]
    small = next(m for m in MAJORS.values() if 0 < m["with_pay"] < 10)
    assert small["across"] is None


def test_each_school_has_a_file_of_its_majors():
    madison = SCHOOLS["University of Wisconsin-Madison"]
    own = {r["major"]: r for r in load(OUT / "schools" / f"{madison['id']}.json")}
    assert madison["majors"] == len(own) == 97
    assert sum(r["year4"] is not None for r in own.values()) == 70
    assert own["computer-science"]["year4"] == 119655
    # What the list of all majors shows: 70 majors with pay and a US median for the major, 53 of them above it.
    assert (madison["compared"], madison["above"]) == (70, 53)


def test_a_school_file_says_how_many_students_had_federal_aid():
    la_crosse = SCHOOLS["University of Wisconsin-La Crosse"]
    assert json.loads((OUT / "schools" / f"{la_crosse['id']}.json").read_text())["aid"] == {"pell": 0.1709, "loan": 0.4155}
    files = list((OUT / "schools").glob("*.json"))
    with_aid = [f for f in files if "aid" in json.loads(f.read_text())]
    assert len(with_aid) > 0.9 * len(files)


def test_each_major_names_its_federal_family():
    assert MAJORS["Music"]["family"] == "Visual and performing arts"
    assert MAJORS["Accounting"]["family"] == "Business"
    assert MAJORS["Computer science"]["family"] == "Computer and information sciences"
    # Joined from codes of two families: it has the family of the code it is named for.
    assert [code[:2] for code, _ in MAJORS["Information systems"]["codes"]] == ["52", "11"]
    assert MAJORS["Information systems"]["family"] == MAJORS["Accounting"]["family"]
    assert len({m["family"] for m in MAJORS.values()}) == 38


def school_file(name):
    return json.loads((OUT / "schools" / f"{SCHOOLS[name]['id']}.json").read_text(encoding="utf-8"))


def test_a_school_that_shares_its_figures_names_the_campuses():
    milwaukee = school_file("University of Wisconsin-Milwaukee")["campuses"]
    assert [name for _, name, _, _ in milwaukee] == ["University of Wisconsin-Milwaukee", "University of Wisconsin-Milwaukee Flex"]
    assert milwaukee[0][0] == SCHOOLS["University of Wisconsin-Milwaukee"]["id"]
    herzing = school_file("Herzing University-Madison")["campuses"]
    assert (len(herzing), len({state for _, _, state, _ in herzing})) == (12, 8)
    assert "campuses" not in school_file("University of Wisconsin-Madison")
    # A campus that has closed is still named, and marked.
    shared = [c for s in SCHOOLS.values() if s["campuses"] > 1 for c in school_file(s["name"])["campuses"]]
    assert {is_open for _, _, _, is_open in shared} == {0, 1}


def test_a_school_file_counts_the_graduates_behind_each_figure():
    its = {r["major"]: r for r in load(OUT / "schools" / f"{SCHOOLS['University of Wisconsin-Milwaukee']['id']}.json")}
    assert its["accounting"]["counted"] == at("Accounting", "University of Wisconsin-Milwaukee")["counted"] == 145


def cost(school):
    return json.loads((OUT / "schools" / f"{SCHOOLS[school]['id']}.json").read_text(encoding="utf-8")).get("cost")


def test_what_a_year_costs_and_what_graduates_owe():
    madison = "University of Wisconsin-Madison"
    assert cost(madison) == {"tuition_in": 12166, "tuition_out": 44191, "net": 16600, "full": 29943, "debt": 18375,
                             "bands": [3424, 3837, 6026, 15839, 28208], "finish": 0.897, "public": True}
    assert at("Accounting", madison)["debt"] == 19500
    marquette = cost("Marquette University")
    assert (marquette["tuition_in"], marquette["tuition_out"], marquette["net"], marquette["public"]) == (53270, 53270, 30561, False)
    assert cost("United States Air Force Academy")["tuition_in"] == 0


def test_the_costs_the_list_reads_match_each_school():
    costs = {c["id"]: c for c in load(OUT / "costs.json")}
    madison = SCHOOLS["University of Wisconsin-Madison"]["id"]
    assert costs[madison] == {"id": madison, "tuition_in": 12166, "tuition_out": 44191, "net": 16600, "debt_all": 18375, "bands": [3424, 3837, 6026, 15839, 28208]}
    assert SCHOOLS["University of Wisconsin-Madison"]["public"] is True
    assert SCHOOLS["University of Wisconsin-Madison"]["finish"] == 0.897
    assert SCHOOLS["Marquette University"]["public"] is False
    assert SCHOOLS["Massachusetts Institute of Technology"]["alias"] == "mit"
    counts = json.loads((OUT / "manifest.json").read_text())["counts"]
    assert (counts["schools_with_tuition"], counts["schools_with_net_price"], counts["schools_with_debt"], counts["rows_with_debt"]) == (2048, 2016, 1910, 20310)


def download(table):
    with (DOWNLOADS / RELEASE / f"{table}.csv").open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def test_the_download_tables_say_what_the_page_says():
    rows = check_downloads(OUT, DOWNLOADS)
    assert rows == {"colleges": 2142, "majors": 348, "program_earnings": 53264, "state_field_earnings": 2786, "state_prices": 438, "college_costs": 2142}
    assert json.loads((OUT / "manifest.json").read_text())["downloads"] == {"release": RELEASE, "rows": rows}
    latest = json.loads((DOWNLOADS / "latest.json").read_text(encoding="utf-8"))
    assert latest["release"] == RELEASE and all(t["file"].startswith(f"{RELEASE}/") for t in latest["tables"])


def test_release_notes_cover_the_downloads_and_their_sources(tmp_path):
    latest = json.loads((DOWNLOADS / "latest.json").read_text(encoding="utf-8"))
    notes = (DOWNLOADS / latest["notes"]["file"]).read_text(encoding="utf-8")
    sources = json.loads((OUT / "manifest.json").read_text(encoding="utf-8"))["sources"]
    assert all(Path(t["file"]).name in notes for t in latest["tables"])
    assert all(source["url"] in notes for source in sources.values())
    assert "cb_2024_us_state_5m.zip" in notes
    assert "cb_2024_us_cbsa_500k.zip" in (DOWNLOADS / "2026-12-09/SOURCES.txt").read_text(encoding="utf-8")
    # A stale copy must not pass as this release’s source notes.
    (tmp_path / RELEASE).mkdir()
    shutil.copy(DOWNLOADS / "latest.json", tmp_path)
    shutil.copy(DOWNLOADS / "2026-12-09/SOURCES.txt", tmp_path / RELEASE)
    with pytest.raises(SystemExit, match="SOURCES.txt differs"):
        check_downloads(OUT, tmp_path)


def test_the_download_tables_say_what_each_figure_is_for():
    latest = json.loads((DOWNLOADS / "latest.json").read_text(encoding="utf-8"))
    meaning = {(t["id"], name): words for t in latest["tables"] for name, words in t["columns"]}
    # Pay is for one year. Tuition and net price too. Debt is for the whole degree, at that college, without interest.
    for column in (("majors", "us_median_1yr"), ("program_earnings", "median_1yr"), ("program_earnings", "median_4yr"), ("state_field_earnings", "median")):
        assert "pay for a year" in meaning[column], column
    for column in ("tuition_in_state", "net_price", "cost_before_grants"):
        assert "a year" in meaning[("college_costs", column)], column
    for table in ("program_earnings", "college_costs"):
        assert "for the whole degree. Loans taken at that college only, without interest" in meaning[(table, "median_debt")], table


def test_the_download_tables_hold_every_college_and_give_a_reason_for_an_empty_figure():
    madison = SCHOOLS["University of Wisconsin-Madison"]["id"]
    pay = {(r["unitid"], r["major_id"]): r for r in download("program_earnings")}
    assert pay[(madison, "accounting")] == {"unitid": madison, "major_id": "accounting", "cip4": "5203", "median_1yr": "69389", "median_4yr": "101390", "graduates_counted": "90",
                                            "share_working_in_state": "43", "median_debt": "19500", "us_median_1yr": "60798", "us_median_4yr": "76194", "earnings_note": "", "debt_note": ""}
    clarke = pay[(SCHOOLS["Clarke University"]["id"], "accounting")]
    assert (clarke["median_4yr"], clarke["earnings_note"]) == ("", "privacy")
    # Never a 0 in place of a figure the source does not give.
    assert not any(r[k] == "0" for r in pay.values() for k in ("median_1yr", "median_4yr", "median_debt"))
    cost = {r["unitid"]: r for r in download("college_costs")}[madison]
    assert (cost["tuition_in_state"], cost["tuition_out_of_state"], cost["net_price"], cost["net_price_0_30k"], cost["net_price_counts"], cost["median_debt"]) == (
        "12166", "44191", "16600", "3424", "in-state students", "18375")
    us = [r for r in download("state_field_earnings") if r["state"] == "US"]
    assert len(us) == 97 + 19 and sum(r["major_id"] == "" for r in us) == 19
    assert [r["kind"] for r in download("state_prices")].count("metro") == 387


def test_a_download_table_that_differs_from_the_page_stops_the_build(tmp_path):
    shutil.copytree(DOWNLOADS, tmp_path / "downloads")
    table = tmp_path / "downloads" / RELEASE / "college_costs.csv"
    table.write_text(table.read_text(encoding="utf-8").replace(",12166,44191,", ",12167,44191,"), encoding="utf-8")
    with pytest.raises(SystemExit, match="college_costs.csv is not the file latest.json describes"):
        check_downloads(OUT, tmp_path / "downloads")
    # With the checksum made to fit, the cell itself is caught.
    latest = tmp_path / "downloads" / "latest.json"
    described = json.loads(latest.read_text(encoding="utf-8"))
    for t in described["tables"]:
        if t["id"] == "college_costs":
            t["sha256"] = hashlib.sha256(table.read_bytes()).hexdigest()
    latest.write_text(json.dumps(described), encoding="utf-8")
    with pytest.raises(SystemExit, match="college_costs differs from the page for a college"):
        check_downloads(OUT, tmp_path / "downloads")


def test_completion_is_exported_even_without_costs():
    west = next(r for r in download("college_costs") if r["unitid"] == "449870")
    assert west["share_finishing"] == "0.429" and not west["net_price"]


def test_paired_comparison_and_census_label():
    rows = {(r["state"], r["major_id"]): r for r in download("state_field_earnings")}
    wi = rows["WI", "business-administration"]
    assert round(float(wi["difference_margin"])) == 3325
    for field in ["philosophy", "religious-studies"]:
        assert rows["CA", field]["census_field"] == "Philosophy and religious studies"
