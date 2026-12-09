"""The files in public/data/, against figures worked out separately from the same sources
before this pipeline was written."""
import json

import pytest

from pipeline.config import OUT
from pipeline.validate import check, load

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


def test_accounting_near_la_crosse():
    eau_claire = at("Accounting", "University of Wisconsin-Eau Claire")
    assert (eau_claire["year4"], eau_claire["in_state"]) == (83018, 55)
    assert SCHOOLS["University of Wisconsin-Eau Claire"]["admits"] == pytest.approx(0.82, abs=0.005)
    assert at("Accounting", "Viterbo University")["year4"] == 60949
    assert at("Accounting", "Clarke University")["year4"] is None
    assert MAJORS["Accounting"]["us"]["year4"] == 76194


@pytest.mark.parametrize("major, people, median, margin", [
    ("Accounting", 86, 64018, 4426), ("Nursing", 182, 71594, 1631), ("Mechanical engineering", 110, 80438, 6863)])
def test_pay_of_young_graduates_working_in_wisconsin(major, people, median, margin):
    wi = MAJORS[major]["work"]["WI"]
    assert (wi["people"], wi["median"]) == (people, median)
    assert wi["margin"] == pytest.approx(margin, abs=1)


def test_the_middle_half_is_left_out_when_it_is_too_uncertain():
    assert MAJORS["Accounting"]["work"]["WI"]["half"] == [51778, 76144]
    assert all("half" not in MAJORS[m]["work"]["WI"] for m in ("Mechanical engineering", "Psychology", "Finance"))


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
    assert MAJORS["Computer science"]["us"]["year4"] == 107009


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
