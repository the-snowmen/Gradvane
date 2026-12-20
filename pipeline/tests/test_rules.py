"""The rules, on small made-up cases. No downloads."""
import pytest

from pipeline.colleges import above_us, by_admission, cost_of, rows_of, share_in_state
from pipeline.majors import FAMILIES, FIELD_GROUPS, MAJORS, Major, all_majors, family_of, tidy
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
    result = figure(people)
    assert len(result.pop("_errors")) == 80
    assert result == {"people": 30, "median": 50_000, "margin": 3_678}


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


@pytest.mark.parametrize("local,total,expected", [
    (25, 48, 52), (43, 96, 45), (20, 20, 100), (0, 20, 0),
    (21, 20, None), (-1, 20, None), (None, 20, None), (5, None, None), (0, 0, None),
])
def test_share_uses_only_matching_location_counts(local, total, expected):
    assert share_in_state({"in_state": local, "location_total": total, "counted": 20}) == expected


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


def test_a_major_is_in_the_family_of_the_code_it_is_named_for():
    assert family_of(Major("music", "Music", ("5009",))) == "Visual and performing arts"
    assert family_of(Major("accounting", "Accounting", ("5203",))) == "Business"
    # Joined from codes of two families.
    assert family_of(Major("information-systems", "Information systems", ("5212", "1104"))) == "Business"
    assert all(family_of(major) for major in MAJORS)


def test_family_names_are_short_and_not_twice():
    assert len(set(FAMILIES.values())) == len(FAMILIES)
    for code, name in FAMILIES.items():
        assert len(code) == 2 and code.isdigit()
        assert name[0].isupper() and not name.endswith(".") and "/" not in name and len(name) <= 45, name


COST = {"tuition_in": 9000, "tuition_out": 19000, "net": 14000, "bands": [8000, 9000, 10000, 15000, 18000], "full": 20000, "debt": 21000, "finish": 0.5562, "public": True}


def test_majors_above_the_us_median_count_only_those_with_both_figures():
    rows = [{"code": "a", "year4": 60_000}, {"code": "b", "year4": 50_000}, {"code": "c", "year4": None}, {"code": "d", "year4": 70_000}, {"code": "e", "year4": 40_000}]
    # b is at the median, which is not above it. c shows no pay, and d has no US median.
    assert above_us(rows, {"a": 55_000, "b": 50_000, "c": 45_000, "d": None, "e": 45_000}) == (3, 1)
    assert above_us([], {}) == (0, 0)


def test_cost_keeps_only_what_the_source_has():
    assert cost_of(COST) == {**COST, "finish": 0.556}
    assert cost_of({**COST, "net": None, "debt": None}).keys() == {"tuition_in", "tuition_out", "full", "bands", "finish", "public"}
    # A service academy charges nothing, and that is a figure.
    assert cost_of({**COST, "tuition_in": 0})["tuition_in"] == 0


def test_net_price_by_income_keeps_the_place_of_a_band_the_source_holds_back():
    assert cost_of({**COST, "bands": [8000, None, 10000, 15000, 18000]})["bands"] == [8000, None, 10000, 15000, 18000]
    assert "bands" not in cost_of({**COST, "bands": [None] * 5})


def test_a_school_with_no_cost_figure_has_none():
    assert cost_of({**dict.fromkeys(COST), "bands": [None] * 5, "finish": 0.5, "public": False}) is None


def test_a_download_says_why_a_figure_is_empty():
    from pipeline.downloads import TABLES, cost_row, held
    assert [held("PS"), held("NA"), held(None)] == ["privacy", "not available", "not available"]
    # A net price says whose it is. A college without one says nothing.
    assert cost_row(cost_of(COST))[8] == "in-state students"
    assert cost_row(cost_of({**COST, "public": False}))[8] == "all students"
    assert cost_row(cost_of({**COST, "net": None, "bands": [None] * 5}))[8] == ""
    assert cost_row({}) == [None] * 8 + [""] + [None] * 3
    assert all(len(row := cost_row(cost_of(COST))) + 2 == len(t.columns) for t in TABLES if t.id == "college_costs") and row[3:8] == COST["bands"]


def test_matching_replicates_cancel_shared_error():
    from pipeline.pay import difference_margin
    assert difference_margin([500] * 80, [500] * 80) == 0
    assert difference_margin([500] * 80, [450] * 80) == pytest.approx(164.5)


def test_signed_replicate_weights_are_retained():
    people = [uneven(10, -1), uneven(20, 2), uneven(30, 2)]
    assert estimate(people, 0.5) == (20, pytest.approx(1.645 * (4 / 80 * 100) ** 0.5))
