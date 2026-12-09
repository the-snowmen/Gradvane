"""Make the small file of people that pay.py reads, from the Census Bureau's sample of every state.

Run: python -m pipeline.people FOLDER

FOLDER holds the source's zips of the 50 states and DC (csv_pak.zip to csv_pwy.zip), or one
Parquet file per state made from them with the same column names. The result goes to
pipeline/.cache/. Its checksum is printed, and config.py pins it.
"""
import gzip
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

import duckdb

from .config import AGES, CACHE, SOURCES, STATE_CODES
from .sources import checksum

REPLICATES = 80
WEIGHTS = ["PWGTP"] + [f"PWGTP{i}" for i in range(1, REPLICATES + 1)]
COLUMNS = ["POWSP", "STATE", "FOD1P", "PERNP", "ADJINC", *WEIGHTS]


def select(source: str) -> str:
    """Workers with a bachelor's degree and no more, not in school, with pay, in the age
    range, who live in a state or DC and whose job is in one. The same query reads both
    kinds of file: the names are the same, and a cast of a number does nothing."""
    codes = ",".join(map(str, STATE_CODES))
    weights = ", ".join(f"{w}::INT AS {w}" for w in WEIGHTS)
    return f"""
        SELECT POWSP::INT AS POWSP, STATE::INT AS STATE, SERIALNO, SPORDER::INT AS SPORDER,
               FOD1P AS FOD1P, PERNP::INT AS PERNP, ADJINC::INT AS ADJINC, {weights}
        FROM {source}
        WHERE SCHL = '21' AND SCH = '1' AND try_cast(PERNP AS INT) > 0
          AND AGEP::INT BETWEEN {AGES[0]} AND {AGES[1]}
          AND try_cast(POWSP AS INT) IN ({codes}) AND STATE::INT IN ({codes})"""


def extract(folder: Path, out: Path) -> int:
    """Write the people of every state in `folder` to `out`, and say how many they are."""
    db = duckdb.connect()
    zips = sorted(folder.glob("csv_p??.zip"))
    made = False

    def add(source: str) -> None:
        nonlocal made
        db.execute(("INSERT INTO people " if made else "CREATE TABLE people AS ") + select(source))
        made = True

    if zips:
        with tempfile.TemporaryDirectory(dir=out.parent) as unpacked:
            for archive in zips:
                with zipfile.ZipFile(archive) as z:
                    for member in (m for m in z.namelist() if m.endswith(".csv")):
                        table = Path(z.extract(member, unpacked))
                        add(f"read_csv('{table}', all_varchar = true)")
                        table.unlink()
    else:
        add(f"read_parquet('{folder}/*.parquet')")
    states = db.execute("SELECT count(DISTINCT STATE) FROM people").fetchone()[0]
    if states != len(STATE_CODES):
        raise SystemExit(f"{folder} has the people of {states} states, not of {len(STATE_CODES)}.")
    plain = out.with_suffix("")
    db.execute(f"COPY (SELECT {', '.join(COLUMNS)} FROM people ORDER BY STATE, SERIALNO, SPORDER) TO '{plain}' (HEADER, DELIMITER ',')")
    # No time in the packed file, so the same rows give the same file.
    with plain.open("rb") as rows, gzip.GzipFile(out, "wb", mtime=0) as packed:
        shutil.copyfileobj(rows, packed)
    plain.unlink()
    return db.execute("SELECT count(*) FROM people").fetchone()[0]


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    CACHE.mkdir(parents=True, exist_ok=True)
    made = CACHE / SOURCES["people"]["file"]
    print(f"{extract(Path(sys.argv[1]), made):,} people in {made}\nsha256 of its rows: {checksum(made, packed=True)}")
