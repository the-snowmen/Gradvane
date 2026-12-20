"""Sources and rules. Every number the app's data depends on is here."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "pipeline" / ".cache"
OUT = ROOT / "public" / "data"
DOWNLOADS = ROOT / "public" / "downloads"

SCHEMA_VERSION = 10
# The name of this release of the download tables: the day its figures were built. Change
# it when a source or a rule changes, so each release keeps its own address.
RELEASE = "2026-12-20-r2"

# The checksum is of the file the numbers in the tests were worked out from. When a
# source publishes a new release, change the address and the checksum together.
SOURCES = {
    "programs": {
        "title": "College Scorecard, earnings by field of study",
        "publisher": "US Department of Education",
        "release": "October 2026",
        "url": "https://ed-public-download.scorecard.network/downloads/Most-Recent-Cohorts-Field-of-Study_10152026.zip",
        "member": "Most-Recent-Cohorts-Field-of-Study.csv",
        "sha256": "d42cd9ec5ffb4868e0f87f988fdbe10dc6c78adf427f9f6e5026a706d715be06",
    },
    "work_location": {
        "title": "College Scorecard, four-year employment by state and field of study",
        "publisher": "US Department of Education",
        "release": "November 2026",
        "url": "https://ed-public-download.scorecard.network/downloads/College_Scorecard_Raw_Data_11022026.zip",
        "member": "FieldOfStudyData1819_1920_PP.csv",
        "sha256": "ec66842e4c788a77818b81f23f2262020127d0524cc7132cf96e3207da463ec7",
    },
    "schools": {
        "title": "College Scorecard, schools",
        "publisher": "US Department of Education",
        "release": "November 2026",
        "url": "https://ed-public-download.scorecard.network/downloads/Most-Recent-Cohorts-Institution_11022026.zip",
        "member": "Most-Recent-Cohorts-Institution.csv",
        "sha256": "4c31be45bb6defc17a972a8084a88d3d7ba4a4044884ea9529c03c7570a7305d",
    },
    # Too large to read on every build: 51 zips, 2.3 GB. pipeline/people.py makes one small
    # file of them, and the checksum is of the rows in it.
    "people": {
        "title": "American Community Survey, public use sample, 2020 to 2024",
        "publisher": "US Census Bureau",
        "release": "2024 5-year",
        "url": "https://www2.census.gov/programs-surveys/acs/data/pums/2024/5-Year/",
        "made_by": "python -m pipeline.people FOLDER",
        "file": "people_2024.csv.gz",
        "sha256": "f20ecf19a403093d076c249810b41d3ceeff8ffb22eb854ac74a035f5cb6a88d",
    },
    # BEA's rolling files now include revisions. Keep the February release used for these figures.
    "prices": {
        "title": "Regional price parities by state",
        "publisher": "US Bureau of Economic Analysis",
        "release": "2024",
        "url": "https://apps.bea.gov/regional/histdata/releases/0226rpi/SARPP.zip",
        "member": "SARPP_STATE_2008_2024.csv",
        "sha256": "38713c6224c4c26ae020ffecd4549b82dca84f43d34f93dfdb43f4070cf011da",
    },
    # The same release as the states' file, so a state and its areas are of one year.
    "area_prices": {
        "title": "Regional price parities by metropolitan area",
        "publisher": "US Bureau of Economic Analysis",
        "release": "2024",
        "url": "https://apps.bea.gov/regional/histdata/releases/0226rpi/MARPP.zip",
        "member": "MARPP_MSA_2008_2024.csv",
        "sha256": "5dbf2e6ac2af222cc9abc205586c9b480344d89392752eb689c3ec823a34c83e",
    },
    "area_outlines": {
        "title": "TIGER/Line, core based statistical areas",
        "publisher": "US Census Bureau",
        "release": "2024",
        "url": "https://www2.census.gov/geo/tiger/TIGER2024/CBSA/tl_2024_us_cbsa.zip",
        "member": None,  # read as it is
        "sha256": "ea2f40fcd9ecf46663da798e2e524766d37d6a802d760cd50c6629cfb861e54e",
    },
    "towns": {
        "title": "Gazetteer, places",
        "publisher": "US Census Bureau",
        "release": "2025",
        "url": "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_place_national.zip",
        "member": "2025_Gaz_place_national.txt",
        "sha256": "49644173a453469d9bd77fb7a493b027f87567e209edaf2078aac7543ac2ee29",
    },
    "zips": {
        "title": "Gazetteer, ZIP code areas",
        "publisher": "US Census Bureau",
        "release": "2025",
        "url": "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_zcta_national.zip",
        "member": "2025_Gaz_zcta_national.txt",
        "sha256": "51516a4283bab5cd2376eec75609ddc4b363a18297e8adeeaac7b03cf7c84dbe",
    },
    "zip_counties": {
        "title": "ZIP code areas and the counties they are in",
        "publisher": "US Census Bureau",
        "release": "2020",
        "url": "https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt",
        "member": None,  # not an archive
        "sha256": "3ed41278d637dc249e0323306f68be8a6c234e3090f4de88ef328dee71aeaaaf",
    },
}

# Dollars of every earnings figure in the output.
DOLLARS = 2024

# Places left out when colleges are compared by admission rate. Pay there is much lower
# for reasons that have nothing to do with admission.
TERRITORIES = ("PR", "GU", "VI", "AS", "MP", "FM", "MH", "PW")

# Colleges grouped by the share of applicants they admit. Four groups when each has
# enough colleges, else two, else none.
ADMIT_SPLITS = ((0.30, 0.50, 0.75), (0.50,))
MIN_COLLEGES = 10

# The range across schools leaves out this share of them at each end. A major needs enough
# schools that show pay.
ACROSS_ENDS = 0.1
MIN_ACROSS = 10

# Pay of young graduates who work in a state: the Census Bureau's code of each state, as
# a place to live and as a place of work.
STATE_CODES = {
    1: "AL", 2: "AK", 4: "AZ", 5: "AR", 6: "CA", 8: "CO", 9: "CT", 10: "DE", 11: "DC", 12: "FL", 13: "GA", 15: "HI", 16: "ID",
    17: "IL", 18: "IN", 19: "IA", 20: "KS", 21: "KY", 22: "LA", 23: "ME", 24: "MD", 25: "MA", 26: "MI", 27: "MN", 28: "MS",
    29: "MO", 30: "MT", 31: "NE", 32: "NV", 33: "NH", 34: "NJ", 35: "NM", 36: "NY", 37: "NC", 38: "ND", 39: "OH", 40: "OK",
    41: "OR", 42: "PA", 44: "RI", 45: "SC", 46: "SD", 47: "TN", 48: "TX", 49: "UT", 50: "VT", 51: "VA", 53: "WA", 54: "WV",
    55: "WI", 56: "WY",
}
AGES = (24, 28)
MIN_PEOPLE = 30
MAX_MARGIN = 0.15  # 90% margin of error of the median, as a share of it
MAX_RANGE_MARGIN = 0.20  # the same, for either end of the middle half
