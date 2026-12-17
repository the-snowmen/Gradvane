"""Generate the local inset paths using the pipeline's DuckDB spatial extension.

Pass the downloaded Census cartographic boundary ZIP as the only argument.
https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_5m.zip
"""

import hashlib
import json
import math
import sys
from pathlib import Path

import duckdb

SHA256 = "c9db0e395c11a1f94a8017fde4f4c7cbee1dca6eb37ba8f1ccaab927df70885f"


def inset(polygons):
    # A local equirectangular projection. Keep the Aleutian chain west of Alaska.
    rings = [[(lon - 360 if lon > 0 else lon, lat) for lon, lat in polygon[0]]
             for polygon in polygons]
    x, y = zip(*(point for ring in rings for point in ring))
    lon, lat = (min(x) + max(x)) / 2, (min(y) + max(y)) / 2
    aspect = math.cos(math.radians(lat))
    scale = min(82 / ((max(x) - min(x)) * aspect), 38 / (max(y) - min(y)))
    dx, dy = scale * aspect, scale

    def project(point):
        a, b = point
        return f"{44 + (a - lon) * dx:.1f},{22 - (b - lat) * dy:.1f}"

    path = "".join("M" + " ".join(map(project, ring[:-1])) + "Z" for ring in rings)
    return dict(lon=lon, lat=lat, dx=dx, dy=dy, path=path)


def main(archive):
    source = Path(archive).resolve()
    if hashlib.sha256(source.read_bytes()).hexdigest() != SHA256:
        raise ValueError("Expected the 2024 Census 1:5 million state boundary ZIP")
    duckdb.sql("LOAD spatial")
    states = f"/vsizip/{source}/cb_2024_us_state_5m.shp"
    rows = duckdb.execute("""
        SELECT STUSPS, ST_AsGeoJSON(ST_Simplify(geom, CASE STUSPS
            WHEN 'AK' THEN 0.12 WHEN 'HI' THEN 0.02 ELSE 0.008 END))
        FROM ST_Read(?) WHERE STUSPS IN ('AK', 'HI', 'PR') ORDER BY STUSPS
    """, [states]).fetchall()
    paths = {code: inset(json.loads(geo)["coordinates"]) for code, geo in rows}
    dest = Path(__file__).resolve().parents[1] / "src/map/insets.json"
    dest.write_text(json.dumps(paths, indent=2) + "\n")


if __name__ == "__main__":
    main(sys.argv[1])
