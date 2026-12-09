"""Metro areas: their names, and which one holds a point."""
import json

import pytest

from pipeline.areas import first_city, locate, read


def test_an_area_is_called_by_the_first_city_of_its_name():
    assert first_city("La Crosse-Onalaska") == "La Crosse"
    assert first_city("Nashville-Davidson--Murfreesboro--Franklin") == "Nashville"
    assert first_city("Louisville/Jefferson County") == "Louisville"
    assert first_city("Scranton--Wilkes-Barre") == "Scranton"
    assert first_city("Winston-Salem") == "Winston-Salem"
    assert first_city("Urban Honolulu") == "Honolulu"
    assert first_city("Salt Lake City-Murray") == "Salt Lake City"


def test_the_price_file_gives_metro_areas_only(tmp_path):
    table = tmp_path / "prices.csv"
    table.write_text(
        'GeoFIPS,GeoName,Region,TableName,LineCode,IndustryClassification,Description,Unit,2023,2024\n'
        ' "00000","United States", ,MARPP,1,"...","RPPs: All items ","Index",100.000,100.000\n'
        ' "00999","United States (Nonmetropolitan Portion) *", ,MARPP,1,"...","RPPs: All items ","Index",88.3,88.7\n'
        ' "29100","La Crosse-Onalaska, WI-MN (Metropolitan Statistical Area)", ,MARPP,1,"...","RPPs: All items ","Index",91.5,91.769\n'
        ' "29100","La Crosse-Onalaska, WI-MN (Metropolitan Statistical Area)", ,MARPP,2,"...","RPPs: Goods ","Index",95.0,95.1\n'
        ' "14860","Bridgeport-Stamford-Danbury, CT Metropolitan Statistical Area *", ,MARPP,1,"...","RPPs: All items ","Index",105.0,105.5\n',
        encoding="latin-1")
    assert read(table) == ("2024", {
        29100: {"name": "La Crosse", "states": ["WI", "MN"], "prices": 91.769},
        14860: {"name": "Bridgeport", "states": ["CT"], "prices": 105.5},
    })


def square(code: str, west: float, south: float) -> dict:
    ring = [[west, south], [west + 1, south], [west + 1, south + 1], [west, south + 1], [west, south]]
    return {"type": "Feature", "properties": {"CBSAFP": code}, "geometry": {"type": "Polygon", "coordinates": [ring]}}


def test_a_point_is_in_the_area_whose_outline_holds_it(tmp_path):
    outlines = tmp_path / "outlines.geojson"
    outlines.write_text(json.dumps({"type": "FeatureCollection", "features": [square("10000", -91, 43), square("20000", -89, 43), square("30000", -80, 30)]}))
    # Latitude first, as in the towns' file. The third area is not one with a price level.
    points = [(43.5, -90.5), (43.5, -88.5), (30.5, -79.5), (50.0, -100.0)]
    assert locate(points, outlines, {10000, 20000}) == [10000, 20000, 0, 0]
    with pytest.raises(SystemExit, match="no outline for 1 of the areas"):
        locate(points, outlines, {10000, 40000})
