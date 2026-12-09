"""The rules, on small made-up cases. No downloads."""
import pytest

from pipeline.colleges import by_admission, rows_of, share_in_state
from pipeline.majors import FIELD_GROUPS, MAJORS, Major, all_majors, family_names, family_of, tidy
from pipeline.pay import estimate, figure, for_major, quantile
from pipeline.towns import town_name


def program(school, code, year4=None, year1=None, **more):
    return {"school": school, "code": code, "year1": year1, "year4": year4, **more}


def person(pay, weight=1):
    return (pay, weight, [weight] * 80)


def test_quantile_counts_people_by_weight():
    assert quantile([10, 20, 30], [1, 1, 1], 0.5) == 20
    assert quantile([10, 20], [1, 1], 0.5) == 15
    assert quantile([10, 20, 30], [1, 1, 8], 0.5) == 30
    assert quantile([10, 20, 30], [2, 0, 2], 0.5) == 20


def test_margin_is_zero_when_the_replicates_agree():
    assert estimate([person(p) for p in (30, 10, 20)], 0.5) == (20, 0)


def test_margin_follows_the_census_formula():
    people = [(10.0, 1, [1] * 80), (20.0, 1, [1] * 80), (30.0, 1, [3] + [1] * 79)]
    # One replicate of 80 gives 30 instead of 20.
    assert estimate(people, 0.5) == (20, pytest.approx(1.645 * (4 / 80 * 100) ** 0.5))


def uneven(pay, weight):
    """A person whose first replicate weight differs, so a margin can be measured."""
    return (pay, 1, [weight] + [1] * 79)


def test_no_figure_for_too_few_people():
    # The first replicate puts the middle at 60,000 instead of 50,000.
    people = [person(40_000)] * 15 + [person(60_000)] * 14 + [uneven(60_000, 3)]
    assert figure(people[1:]) is None
    assert figure(people) == {"people": 30, "median": 50_000, "margin": 3_678}


def test_no_figure_when_the_margin_is_zero():
    # Everyone reports the same pay, so no replicate moves the middle. That is not a sign
    # of an exact figure.
    assert estimate([person(50_000)] * 30, 0.5) == (50_000, 0)
    assert figure([person(50_000)] * 30) is None


def test_no_middle_half_when_the_margin_of_an_end_is_zero():
    people = [person(40_000)] * 15 + [person(60_000)] * 14 + [uneven(60_000, 3)]
    assert estimate(people, 0.25) == (40_000, 0)
    assert "half" not in figure(people)


def test_a_small_major_gets_the_figure_of_its_group_and_says_so():
    people = {"2102": [person(90_000)] * 4 + [uneven(90_000, 100)], "2100": [person(70_000)] * 40, "6201": [person(1)] * 99}
    got = for_major(Major("x", "X", ("1107",), ("2102",)), people)
    assert got["group"] == "computing" and got["people"] == 45 and got["median"] == 70_000
    assert for_major(Major("x", "X", ("1107",)), people) is None


def test_a_school_is_listed_once_under_the_code_the_major_is_named_for():
    major = Major("cs", "Computer science", ("1107", "1101"))
    rows = rows_of(major, {
        "1107": [program("1", "1107", 90), program("2", "1107"), program("4", "1107")],
        "1101": [program("1", "1101", 70), program("2", "1101", 80), program("3", "1101", 60), program("4", "1101", None, 50)],
    })
    assert [(r["school"], r["code"]) for r in rows] == [("1", "1107"), ("2", "1101"), ("3", "1101"), ("4", "1101")]


def test_share_in_state_stops_at_100():
    assert share_in_state({"in_state": 21, "counted": 20}) == 100
    assert share_in_state({"in_state": 11, "counted": 20}) == 55
    assert share_in_state({"in_state": None, "counted": 20}) is None


def admission(rates, state="WI", campuses=1):
    schools = {str(i): {"state": state, "admits": r, "campuses": campuses} for i, r in enumerate(rates)}
    return by_admission([program(i, "1", 50_000) for i in schools], schools)


def test_four_groups_then_two_then_none():
    assert [g["colleges"] for g in admission([.1] * 10 + [.3] * 10 + [.5] * 10 + [.75] * 10)["groups"]] == [10] * 4
    assert [g["colleges"] for g in admission([.1] * 9 + [.3] * 10 + [.5] * 10 + [1] * 10)["groups"]] == [19, 20]
    assert admission([.1] * 9 + [.9] * 50)["groups"] == []


def test_admission_leaves_out_territories_and_shared_figures():
    assert admission([.2] * 20, state="PR") == {"teach": 0, "counted": 0, "groups": []}
    assert admission([.2] * 20, campuses=2)["counted"] == 0


def test_the_table_of_majors():
    codes = [c for x in MAJORS for c in x.codes]
    assert len(codes) == len(set(codes))
    assert len({x.id for x in MAJORS}) == len(MAJORS)
    assert all(len(c) == 4 and c.isdigit() for x in MAJORS for c in x.codes + x.fields)
    every = all_majors({"1107": "Computer Science.", "9999": "Some Other Field."})
    assert [x.name for x in every if "9999" in x.codes] == ["Some other field"]
    assert len(every) == len(MAJORS) + 1
    assert all(len(k) == 2 for k in FIELD_GROUPS)


def test_tidy_keeps_the_capitals_of_names():
    assert tidy("American Indian/Native American Languages.") == "American Indian/Native American languages"
    assert tidy("Sales, Merchandising and  Marketing.") == "Sales, merchandising and marketing"


@pytest.mark.parametrize("source, state, plain", [
    ("La Crosse city", "WI", "La Crosse"), ("Kansas City city", "MO", "Kansas City"), ("Arden village", "DE", "Arden"),
    ("Nashville-Davidson metropolitan government (balance)", "TN", "Nashville"), ("Abanda CDP", "AL", "Abanda"),
    ("Indianapolis city (balance)", "IN", "Indianapolis"), ("Juneau city and borough", "AK", "Juneau"),
    ("Athens-Clarke County unified government (balance)", "GA", "Athens")])
def test_town_names(source, state, plain):
    assert town_name(source, state) == plain


def test_family_names_come_from_the_two_digit_rows(tmp_path):
    source = tmp_path / "list.csv"
    source.write_text(
        '﻿"CIPFamily","CIPCode","Action","TextChange","CIPTitle","CIPDefinition","CrossReferences","Examples"\n'
        '="50",="50","No substantive changes",no,"VISUAL AND PERFORMING ARTS.","","",\n'
        '="50",="50.09","No substantive changes",no,"Music.","","",\n'
        '="52",="52","No substantive changes",no,"BUSINESS, MANAGEMENT,  MARKETING, AND RELATED SUPPORT SERVICES.","","",\n',
        encoding="utf-8")
    names = family_names(source)
    assert names == {"50": "Visual and performing arts", "52": "Business, management, marketing, and related support services"}
    assert family_of(Major("music", "Music", ("5009",)), names) == "Visual and performing arts"
    assert family_of(Major("information-systems", "Information systems", ("5212", "1104")), names) == names["52"]
