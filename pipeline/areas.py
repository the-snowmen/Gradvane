"""Metro areas: the price level of each, and which one a town or a ZIP code is in."""
import csv
import re
from pathlib import Path

import duckdb

# The first city of an area's name, where it is not what stands before the first hyphen.
FIRST_CITY = {
    "Winston-Salem": "Winston-Salem", "Urban Honolulu": "Honolulu", "Barnstable Town": "Barnstable",
    "Amherst Town-Northampton": "Amherst",
}
KIND = re.compile(r"\(?Metropolitan Statistical Area\)?")


def first_city(name: str) -> str:
    """ "La Crosse-Onalaska" is the La Crosse area, and "Louisville/Jefferson County" the Louisville area."""
    for start, city in FIRST_CITY.items():
        if name.startswith(start):
            return city
    return re.split(r"--|-|/", name, maxsplit=1)[0]


def read(table: Path) -> tuple[str, dict[int, dict]]:
    """The newest year in the file, and each metro area by its code: the first city of its
    name, its states, and its price level of all items with the US average at 100."""
    with table.open(encoding="latin-1", newline="") as f:
        rows = list(csv.DictReader(f))
    year = max(k for k in rows[0] if k.isdigit())
    areas = {}
    for r in rows:
        title = (r.get("GeoName") or "").strip().rstrip("*").strip()
        if (r.get("Description") or "").strip() != "RPPs: All items" or not KIND.search(title):
            continue
        name, states = KIND.sub("", title).strip().rsplit(", ", 1)
        areas[int(r["GeoFIPS"].strip().strip('"'))] = {"name": first_city(name), "states": states.split("-"), "prices": float(r[year])}
    return year, areas


def locate(points: list[tuple[float, float]], outlines: Path, areas: set[int], code: str = "CBSAFP") -> list[int]:
    """The area that holds each point of latitude and longitude, or 0. `outlines` is a file
    of the areas' outlines, or a zip with a shapefile of the same name in it."""
    source = f"/vsizip/{outlines}/{outlines.stem}.shp" if outlines.suffix == ".zip" else str(outlines)
    con = duckdb.connect()
    con.execute("INSTALL spatial")
    con.execute("LOAD spatial")
    con.execute("CREATE TABLE points (i INT, lat DOUBLE, lon DOUBLE)")
    con.executemany("INSERT INTO points VALUES (?, ?, ?)", [(i, lat, lon) for i, (lat, lon) in enumerate(points)])
    con.execute(f"CREATE TABLE outlines AS SELECT {code}::INT AS code, geom FROM ST_Read(?)", [source])
    drawn = {c for (c,) in con.execute("SELECT code FROM outlines").fetchall()}
    if missing := areas - drawn:
        raise SystemExit(f"{outlines.name} has no outline for {len(missing)} of the areas, such as {min(missing)}")
    found = con.execute(
        "SELECT i, min(code) FROM points JOIN outlines ON ST_Contains(geom, ST_Point(lon, lat)) "
        "WHERE list_contains(?, code) GROUP BY i", [sorted(areas)]).fetchall()
    out = [0] * len(points)
    for i, area in found:
        out[i] = area
    return out
