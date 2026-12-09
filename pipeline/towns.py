"""Towns and ZIP codes a person can start from, so that nothing typed leaves the page."""
import csv
import re
from collections.abc import Callable
from pathlib import Path

# Finds the metro area of each point of latitude and longitude: its code, or 0.
Locate = Callable[[list[tuple[float, float]]], list[int]]

# The state of each county code's first two digits.
STATE_CODES = dict(zip(
    "01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 "
    "40 41 42 44 45 46 47 48 49 50 51 53 54 55 56 60 66 69 72 78".split(),
    "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH "
    "OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY AS GU MP PR VI".split(), strict=True))

# What the source adds to a name to say what kind of place it is.
KIND = re.compile(r"( \([a-z ]+\)| CDP| city and borough| urban county| zona urbana| comunidad| municipality| corporation"
                  r"|( unified| consolidated| metro| metropolitan) government| city| town| village| borough)$")
NAMES = {
    ("Urban Honolulu", "HI"): "Honolulu", ("Nashville-Davidson", "TN"): "Nashville",
    ("Louisville/Jefferson County", "KY"): "Louisville", ("Lexington-Fayette", "KY"): "Lexington",
    ("Athens-Clarke County", "GA"): "Athens", ("Augusta-Richmond County", "GA"): "Augusta",
    ("Macon-Bibb County", "GA"): "Macon", ("Butte-Silver Bow", "MT"): "Butte",
    ("San Buenaventura (Ventura)", "CA"): "Ventura",
}
# San Francisco takes in islands 27 miles out, which puts the source's point in the ocean.
POINTS = {("San Francisco", "CA"): (37.7749, -122.4194)}


def town_name(name: str, state: str) -> str:
    """The plain name: "Athens-Clarke County unified government (balance)" is Athens."""
    name = re.sub(r" \(balance\)$", "", name.strip())
    name = KIND.sub("", name, count=1)
    return NAMES.get((name, state), name)


def read_towns(table: Path, locate: Locate) -> list[list]:
    """Name, state, point and metro area of each town, the largest by land first. Two places
    with one name in one state are one entry: the larger."""
    with table.open(encoding="utf-8-sig", newline="") as f:
        rows = sorted(csv.DictReader(f, delimiter="|"), key=lambda r: (-int(r["ALAND"]), r["GEOID"]))
    towns: dict[tuple[str, str], list] = {}
    for r in rows:
        key = (town_name(r["NAME"], r["USPS"]), r["USPS"])
        lat, lon = POINTS.get(key, (float(r["INTPTLAT"]), float(r["INTPTLONG"])))
        towns.setdefault(key, [*key, lat, lon])
    found = list(towns.values())
    areas = locate([(lat, lon) for _, _, lat, lon in found])
    return [[name, state, round(lat, 3), round(lon, 3), area] for (name, state, lat, lon), area in zip(found, areas, strict=True)]


def read_zips(points: Path, counties: Path, locate: Locate) -> dict[str, dict[str, list]]:
    """Point, state and metro area of each ZIP code, by its first digit. The state is the one
    that holds most of its land."""
    share: dict[str, dict[str, int]] = {}
    with counties.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f, delimiter="|"):
            if r["GEOID_ZCTA5_20"]:
                states = share.setdefault(r["GEOID_ZCTA5_20"], {})
                state = STATE_CODES[r["GEOID_COUNTY_20"][:2]]
                states[state] = states.get(state, 0) + int(r["AREALAND_PART"])
    with points.open(encoding="utf-8-sig", newline="") as f:
        rows = [(r["GEOID"], float(r["INTPTLAT"]), float(r["INTPTLONG"].strip())) for r in csv.DictReader(f, delimiter="|") if r["GEOID"] in share]
    areas = locate([(lat, lon) for _, lat, lon in rows])
    out: dict[str, dict[str, list]] = {}
    for (zip_code, lat, lon), area in zip(rows, areas, strict=True):
        state = max(sorted(share[zip_code]), key=share[zip_code].__getitem__)
        out.setdefault(zip_code[0], {})[zip_code] = [round(lat, 3), round(lon, 3), state, area]
    return out
