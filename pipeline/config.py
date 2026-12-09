"""Sources and rules. Every number the app's data depends on is here."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "pipeline" / ".cache"
OUT = ROOT / "public" / "data"

SCHEMA_VERSION = 2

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
    "schools": {
        "title": "College Scorecard, schools",
        "publisher": "US Department of Education",
        "release": "November 2026",
        "url": "https://ed-public-download.scorecard.network/downloads/Most-Recent-Cohorts-Institution_11022026.zip",
        "member": "Most-Recent-Cohorts-Institution.csv",
        "sha256": "4c31be45bb6defc17a972a8084a88d3d7ba4a4044884ea9529c03c7570a7305d",
    },
    "people_wi": {
        "title": "American Community Survey, public use sample, Wisconsin, 2020 to 2024",
        "publisher": "US Census Bureau",
        "release": "2024 5-year",
        "url": "https://www2.census.gov/programs-surveys/acs/data/pums/2024/5-Year/csv_pwi.zip",
        "member": "psam_p55.csv",
        "sha256": "570b9b56cb685a2313a31ac6916c0ec825460801559445262097fa1e36571c6a",
    },
    "prices": {
        "title": "Regional price parities by state",
        "publisher": "US Bureau of Economic Analysis",
        "release": "2024",
        "url": "https://apps.bea.gov/regional/zip/SARPP.zip",
        "member": "SARPP_STATE_2008_2024.csv",
        "sha256": "38713c6224c4c26ae020ffecd4549b82dca84f43d34f93dfdb43f4070cf011da",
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

# States with pay of young graduates who work there: source, and the Census code of the
# state as a place of work.
WORK_STATES = {"WI": ("people_wi", 55)}
AGES = (24, 28)
MIN_PEOPLE = 30
MAX_MARGIN = 0.15  # 90% margin of error of the median, as a share of it
MAX_RANGE_MARGIN = 0.20  # the same, for either end of the middle half
