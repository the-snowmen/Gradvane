"""The file of people, on a small made-up sample. No downloads."""
import gzip
import zipfile

import duckdb
import pytest

from pipeline.config import STATE_CODES
from pipeline.people import COLUMNS, WEIGHTS, extract
from pipeline.sources import checksum

NAMES = ["SERIALNO", "SPORDER", "STATE", "AGEP", "SCHL", "SCH", "FOD1P", "PERNP", "ADJINC", "POWSP", *WEIGHTS]


def person(state, order, **changed):
    """Someone the rules keep, who works in the state they live in."""
    row = {"SERIALNO": f"2024GQ{state:07}", "SPORDER": order, "STATE": f"{state:02}", "AGEP": 25, "SCHL": "21", "SCH": "1",
           "FOD1P": "2102", "PERNP": 50_000, "ADJINC": 1_000_000, "POWSP": f"{state:03}", **{w: 7 for w in WEIGHTS}, **changed}
    return [row[n] for n in NAMES]


def sample():
    rows = {state: [person(state, 1)] for state in STATE_CODES}
    rows[55] += [
        person(55, 2, POWSP="027", PERNP=60_000, PWGTP3=-2),  # works in Minnesota; a replicate weight can be negative
        person(55, 3, AGEP=29), person(55, 4, AGEP=23), person(55, 5, SCHL="22"), person(55, 6, SCH="2"),
        person(55, 7, PERNP=0), person(55, 8, PERNP=""), person(55, 9, POWSP=""), person(55, 10, POWSP="303"),
    ]
    return rows


@pytest.fixture
def zips(tmp_path):
    """As the Census Bureau publishes them: one zip per state, every value as text."""
    folder = tmp_path / "zips"
    folder.mkdir()
    for state, rows in sample().items():
        text = "\n".join(",".join(map(str, r)) for r in [NAMES, *rows]) + "\n"
        with zipfile.ZipFile(folder / f"csv_p{STATE_CODES[state].lower()}.zip", "w") as z:
            z.writestr(f"psam_p{state:02}.csv", text)
            z.writestr("ACS2020_2024_PUMS_README.pdf", "not a table")
    return folder


@pytest.fixture
def parquet(tmp_path):
    """As a data store keeps them: one file per state, lowercase names, numbers as numbers."""
    folder = tmp_path / "parquet"
    folder.mkdir()
    text = {"serialno", "state", "schl", "sch", "fod1p", "powsp"}
    for state, rows in sample().items():
        values = ", ".join("(" + ", ".join("NULL" if v == "" else repr(v) for v in r) + ")" for r in rows)
        columns = ", ".join(f"{n.lower()}::{'VARCHAR' if n.lower() in text else 'INTEGER'} AS {n.lower()}" for n in NAMES)
        duckdb.sql(f"COPY (SELECT {columns} FROM (VALUES {values}) AS t({', '.join(NAMES)})) TO '{folder / STATE_CODES[state].lower()}.parquet'")
    return folder


def test_both_kinds_of_file_give_the_same_people(zips, parquet, tmp_path):
    made = [tmp_path / "from_zips.csv.gz", tmp_path / "from_parquet.csv.gz"]
    assert [extract(zips, made[0]), extract(parquet, made[1])] == [52, 52]
    assert checksum(made[0], packed=True) == checksum(made[1], packed=True)


def test_the_rules_choose_the_people(zips, tmp_path):
    made = tmp_path / "people.csv.gz"
    extract(zips, made)
    lines = gzip.open(made, "rt").read().splitlines()
    assert lines[0].split(",") == COLUMNS
    wisconsin = [dict(zip(COLUMNS, line.split(","))) for line in lines[1:] if line.split(",")[1] == "55"]
    assert [(p["POWSP"], p["PERNP"], p["PWGTP3"]) for p in wisconsin] == [("55", "50000", "7"), ("27", "60000", "-2")]


def test_a_missing_state_stops_it(zips, tmp_path):
    (zips / "csv_pwy.zip").unlink()
    with pytest.raises(SystemExit, match="50 states"):
        extract(zips, tmp_path / "people.csv.gz")
