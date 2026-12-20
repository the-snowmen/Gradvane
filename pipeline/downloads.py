"""The whole tables as CSV files, for people who want the figures outside the page.

Each table holds every college and major, not only what a search lists. A figure the
source holds back is an empty cell, and a column beside it says why. Nothing is ever 0 in
place of a missing figure. The records of people from the Census sample are not here: the
Census Bureau offers them.
"""
import csv
import json
from dataclasses import dataclass
from pathlib import Path

from .config import DOLLARS, DOWNLOADS, RELEASE
from .sources import checksum

# What the two College Scorecard files write in place of a figure, and what a table says
# for it. One word, because the largest table says it tens of thousands of times.
HELD = {"PS": "privacy"}
NOT_THERE = "not available"
WHY = 'privacy when the source holds it back to protect graduates, not available when the source has none'

# The bands of family income the net price comes in, as the names of their columns.
INCOMES = ["0_30k", "30k_48k", "48k_75k", "75k_110k", "over_110k"]
INCOME_WORDS = ["$30,000 or less", "$30,001 to $48,000", "$48,001 to $75,000", "$75,001 to $110,000", "over $110,000"]


@dataclass(frozen=True)
class Table:
    id: str
    name: str
    # What one row is, for the line under the name.
    per: str
    # Each column with what it means.
    columns: tuple[tuple[str, str], ...]


PAY = f"in {DOLLARS} dollars"
# What debt counts, as the source's documentation defines it.
DEBT = "for the whole degree. Loans taken at that college only, without interest"

TABLES = (
    Table("colleges", "Colleges", "One row per college", (
        ("unitid", "The college's federal ID"),
        ("name", "Its name"),
        ("city", "Its city"),
        ("state", "Its state, as two letters"),
        ("latitude", "Where it is, in degrees north"),
        ("longitude", "Where it is, in degrees east"),
        ("admission_rate", "Share of applicants it admits, 0 to 1. Empty when the source has none"),
        ("campuses", "Number of campuses in the federal reporting group"),
        ("campus_states", "How many states those campuses are in"),
        ("majors", "How many majors it teaches"),
        ("opeid6", "Federal reporting group shared by campuses. Keep leading zeros"),
    )),
    Table("majors", "Majors", "One row per major, with its federal codes", (
        ("major_id", "The major's ID in these tables"),
        ("name", "Its name"),
        ("family", "The federal family of majors it belongs to"),
        ("cip4", "The federal codes it covers, with ; between them"),
        ("colleges", "How many colleges teach it"),
        ("colleges_with_pay", "How many of them show pay 4 years after graduating"),
        ("us_median_1yr", f"US median pay for a year, 1 year out, {PAY}. For combined majors see program_earnings.csv by code"),
        ("us_median_4yr", "The same, 4 years after graduating"),
        ("colleges_low_4yr", "Approximate 10th percentile of college medians 4 years out. Empty with fewer than 10 colleges"),
        ("colleges_high_4yr", "Approximate 90th percentile of college medians 4 years out"),
    )),
    Table("program_earnings", "Pay by college and major", "One row per college and major", (
        ("unitid", "The college's federal ID"),
        ("major_id", "The major, as in the table of majors"),
        ("cip4", "The federal code the figures are reported under"),
        ("median_1yr", f"Median pay for a year, 1 year after graduating, {PAY}"),
        ("median_4yr", f"Median pay for a year, 4 years after graduating, {PAY}"),
        ("graduates_counted", "Approximate count for four-year earnings. Count each opeid6 and cip4 pair once across campuses"),
        ("share_working_in_state", "Percent working in the college's state four years out, measured in 2019 and 2020 for earlier classes"),
        ("median_debt", f"Median federal loans of the major's graduates there who borrowed, {DEBT}"),
        ("earnings_note", f"Why the 4-year figure is empty: {WHY}"),
        ("debt_note", f"Why the debt is empty: {WHY}"),
        ("us_median_1yr", "US median for the reported CIP and degree 1 year out"),
        ("us_median_4yr", "US median for the reported CIP and degree 4 years out"),
    )),
    Table("state_field_earnings", "Pay by state and field", "State and national estimates by major or broader field", (
        ("state", "The state people work in, as two letters. US is all states together"),
        ("major_id", "The major, as in the table of majors. Empty in a row for a whole group of majors"),
        ("field_group", "The group of majors the figure is for, when a major has too few people of its own"),
        ("people", "How many people in the Census sample the figure is from"),
        ("median", f"Median pay for a year of graduates aged 24 to 28 who work in the state, {PAY}"),
        ("margin", "The 90% margin of error of the median"),
        ("middle_half_low", "A quarter earn less than this. Empty when it is too uncertain"),
        ("middle_half_high", "A quarter earn more than this"),
        ("census_field", "Census field of degree or broader group used for the estimate"),
        ("difference_margin", "90% margin for the state minus US median using paired replicate weights, in dollars"),
    )),
    Table("state_prices", "Price levels", "One row per state or metro area", (
        ("kind", "state or metro"),
        ("code", "The state's two letters, or the metro area's federal code"),
        ("name", "Its name"),
        ("price_level", "Its prices beside the US at 100"),
        ("states", "The states a metro area reaches into, with ; between them"),
        ("year", "The year of the prices"),
    )),
    Table("college_costs", "Cost and debt by college", "One row per college", (
        ("unitid", "The college's federal ID"),
        ("tuition_in_state", "Tuition and fees for a year (2025–26) for a student from the state, before aid"),
        ("tuition_out_of_state", "The same for a student from outside the state"),
        ("net_price", "What a year (2024–25) cost full-time, first-year students with federal aid after grants, with housing, food and books"),
        *((f"net_price_{band}", f"Net price for a family income of {words}") for band, words in zip(INCOMES, INCOME_WORDS)),
        ("net_price_counts", "Whose net price it is: in-state students at a public college, all students elsewhere"),
        ("cost_before_grants", "The cost of a year before grants, with housing, food and books"),
        ("median_debt", f"Median federal loans of graduates who borrowed, {DEBT}. It leaves out private loans and what parents borrowed"),
        ("share_finishing", "Share of full-time, first-time students who finish within 6 years, 0 to 1"),
        ("debt_note", f"Why the debt is empty: {WHY}"),
    )),
)


def held(mark: str | None) -> str:
    """Why a figure is empty, from what the source wrote in its place."""
    return HELD.get(mark or "", NOT_THERE)


def rows_of(schools: list[dict], majors: list[dict], taught: dict[str, list[dict]], work: dict[str, dict], us: dict, levels: dict[str, dict], metros: dict[str, dict], year: int) -> dict[str, list[list]]:
    """The rows of every table, from what the build has in hand. `taught` is each major's rows."""
    fields = {m["id"]: m.get("field") for m in majors}

    def figure(state: str, major: str, f: dict) -> list:
        return [state, major, f.get("group", ""), f["people"], f["median"], f["margin"], *f.get("half", [None, None]), f.get("group") or fields[major], f.get("differenceMargin")]

    return {
        "colleges": [[s["id"], s["name"], s["city"], s["state"], round(s["lat"], 5), round(s["lon"], 5), s["admits"], s["campuses"], s["states"], s["majors"], s["opeid6"]] for s in schools],
        "majors": [[m["id"], m["name"], m["family"], ";".join(code for code, _ in m["codes"]), m["schools"], m["with_pay"], m["us"]["year1"], m["us"]["year4"],
                    *((m["across"][1], m["across"][2]) if m["across"] else (None, None))] for m in majors],
        "program_earnings": [[r["school"], m["id"], r["code"], r["year1"], r["year4"], r["counted"], r["in_state"], r["debt"],
                              "" if r["year4"] is not None else held(r["held4"]), "" if r["debt"] is not None else held(r["held_debt"]), *(m.get("byCode", {}).get(r["code"], m["us"])[y] for y in ("year1", "year4"))]
                             for m in majors for r in taught[m["id"]]],
        "state_field_earnings": [
            *(figure(state, major, f) for state in sorted(work) for major, f in work[state].items()),
            *(figure("US", major, f) for major, f in us["majors"].items()),
            *(figure("US", "", {**f, "group": group}) for group, f in us["groups"].items()),
        ],
        "state_prices": [
            *(["state", code, s["name"], s["prices"], "", year] for code, s in levels.items()),
            *(["metro", code, a["name"], a["prices"], ";".join(a["states"]), year] for code, a in metros.items()),
        ],
        "college_costs": [[s["id"], *cost_row({**(s["cost"] or {}), "finish": s["finish"]}), "" if (s["cost"] or {}).get("debt") is not None else held(s["debt_held"])] for s in schools],
    }


def cost_row(cost: dict) -> list:
    counts = "" if cost.get("net") is None and "bands" not in cost else "in-state students" if cost["public"] else "all students"
    return [cost.get("tuition_in"), cost.get("tuition_out"), cost.get("net"), *cost.get("bands", [None] * 5), counts, cost.get("full"), cost.get("debt"), cost.get("finish")]


def write(rows: dict[str, list[list]], out: Path) -> dict:
    """Write each table under the release's own folder, and latest.json, which names the
    release and each file with its size and checksum. An older release keeps its address."""
    # Source notes are reviewed with the release. Include them in a rebuild to another folder.
    notes = out / RELEASE / "SOURCES.txt"
    notes.parent.mkdir(parents=True, exist_ok=True)
    original = DOWNLOADS / RELEASE / notes.name
    if original.resolve() != notes.resolve():
        notes.write_bytes(original.read_bytes())
    listed = []
    for table in TABLES:
        path = out / RELEASE / f"{table.id}.csv"
        with path.open("w", encoding="utf-8", newline="") as f:
            writer = csv.writer(f, lineterminator="\n")
            writer.writerow(name for name, _ in table.columns)
            writer.writerows(["" if cell is None else cell for cell in row] for row in rows[table.id])
        listed.append({"id": table.id, "name": table.name, "per": table.per, "file": f"{RELEASE}/{path.name}", "rows": len(rows[table.id]),
                       "bytes": path.stat().st_size, "sha256": checksum(path), "columns": [list(column) for column in table.columns]})
    latest = {
        "release": RELEASE,
        "dollars": DOLLARS,
        "notes": {"file": f"{RELEASE}/{notes.name}", "bytes": notes.stat().st_size, "sha256": checksum(notes)},
        "tables": listed,
    }
    (out / "latest.json").write_text(json.dumps(latest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return latest
