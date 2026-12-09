"""The majors a person can pick.

Schools report their degrees under federal codes (CIP, four digits). Some degrees are
filed under one code at one school and another code at the next. UW-Madison files its
computing degrees under 1101, "Computer and Information Sciences, General", so a search
for computer science that read only 1107 would miss it.

The rule for putting two codes into one major: the names mean the same degree, at most
one school in four uses both, and nothing else in this file says why not. The first code
is the one the major is named for. When a school has pay under it, that is the figure
shown; otherwise the next code's figure is shown, and the row keeps the code it came from.

Looked at and kept apart:
  mathematics and applied mathematics (2701, 2703): schools that show pay for both have
    figures about 41% apart
  architecture and architectural sciences (0402, 0409): the professional degrees are under the first
  health sciences and public health (5100, 5122): different degrees
  computer programming and software applications (1102, 1108): different degrees, and
    pay is far lower

`fields` are the Census Bureau's codes for the same degree (FOD1P), used for the pay of
young graduates who work in a state. Codes not listed here are majors of their own, with
the name the source gives and no Census figure.
"""
import re
from typing import NamedTuple


class Major(NamedTuple):
    id: str
    name: str
    codes: tuple[str, ...]
    fields: tuple[str, ...] = ()
    also: tuple[str, ...] = ()  # other words people search for


def m(name: str, codes: str, fields: str = "", also: str = "") -> Major:
    return Major(slug(name), name, tuple(codes.split()), tuple(fields.split()),
                 tuple(a.strip() for a in also.split(",") if a.strip()))


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


MAJORS = [
    # More than one code
    m("Computer science", "1107 1101", "2102 2100", "computing, software engineering, programming, CS, SWE"),
    m("Business administration", "5202 5201", "6203 6200", "management, commerce, BBA"),
    m("Psychology", "4201 4227", "5200"),
    m("Criminal justice and criminology", "4301 4504", "5301 5503", "law enforcement, police"),
    m("Information systems", "5212 1104", "6212 2105", "MIS, information science"),
    m("Electrical engineering", "1410 1447", "2408", "electronics"),
    m("Environmental science", "0301 0302", "1301 1303", "environmental studies, conservation"),
    m("International relations and global studies", "4509 3020", "5505 4001", "international studies"),
    m("Nutrition and dietetics", "3019 5131 1905", "4002", "food, dietitian"),
    m("Construction management", "5220 1510", "5601", "construction technology"),
    m("Data science and analytics", "3070 3071", "4009"),
    m("Interdisciplinary studies", "3099 3000", "4000", "general studies"),
    # One code
    m("Nursing", "5138", "6107", "RN, BSN"),
    m("Biology", "2601", "3600", "life science, pre-med"),
    m("Elementary and secondary education", "1312", "2304 2307 2309 2312", "teaching, teacher, early childhood"),
    m("Subject teaching", "1313", "2305 2306 2308 2311 2313 2314", "teacher, math education, music education, physical education"),
    m("Special education", "1310", "2310", "teaching, teacher"),
    m("Education, general", "1301", "2300", "teaching"),
    m("Kinesiology and exercise science", "3105", "4101", "sports, fitness, physical education"),
    m("Finance", "5208", "6207", "banking"),
    m("Marketing", "5214", "6206"),
    m("Accounting", "5203", "6201", "CPA"),
    m("Economics", "4506", "5501"),
    m("Business economics", "5206", "6205"),
    m("Human resources", "5210", "6209", "HR"),
    m("International business", "5211", "6210"),
    m("Hospitality management", "5209", "6211", "hotel, restaurant, tourism"),
    m("Business analytics and management science", "5213", "6212", "actuarial, quantitative"),
    m("Entrepreneurship", "5207"),
    m("Real estate", "5215"),
    m("Insurance", "5217"),
    m("Communication and media studies", "0901", "1901 1903", "communications"),
    m("Public relations and advertising", "0909", "1904", "PR"),
    m("Journalism", "0904", "1902", "news, reporting"),
    m("Radio, television and digital media", "0907", "1903", "broadcasting"),
    m("Political science", "4510", "5506", "government, pre-law"),
    m("Sociology", "4511", "5507"),
    m("Anthropology", "4502", "5502"),
    m("Geography", "4507", "5504", "GIS, maps, cartography"),
    m("Social sciences, general", "4501", "5500"),
    m("History", "5401", "6402 6403"),
    m("English", "2301", "3301", "literature"),
    m("Writing", "2313", "3302", "creative writing, rhetoric"),
    m("Philosophy", "3801", "4801"),
    m("Religious studies", "3802", "4801"),
    m("Liberal arts", "2401", "3401 3402", "humanities, general studies"),
    m("Spanish, French and other Romance languages", "1609", "2602"),
    m("Linguistics", "1601", "2601"),
    m("Art", "5007", "6000 6006 6007", "fine art, studio art, art history"),
    m("Graphic and applied design", "5004", "6004", "graphic design, interior design"),
    m("Music", "5009", "6002"),
    m("Theater", "5005", "6001", "drama, acting"),
    m("Film and photography", "5006", "6005", "video"),
    m("Dance", "5003"),
    m("Mechanical engineering", "1419", "2414"),
    m("Civil engineering", "1408", "2406"),
    m("Computer engineering", "1409", "2407", "hardware"),
    m("Chemical engineering", "1407", "2405"),
    m("Biomedical engineering", "1405", "2404"),
    m("Aerospace engineering", "1402", "2401", "aeronautical"),
    m("Industrial engineering", "1435", "2412", "manufacturing"),
    m("Environmental engineering", "1414", "2410"),
    m("Materials engineering", "1418", "2413"),
    m("Engineering, general", "1401", "2400"),
    m("Mechanical engineering technology", "1508", "2504"),
    m("Architecture", "0402", "1401"),
    m("Architectural sciences", "0409", "1401", "architecture"),
    m("Information technology", "1110", "2106 2107", "IT, networks, cybersecurity"),
    m("Mathematics", "2701", "3700", "math"),
    m("Applied mathematics", "2703", "3701", "math"),
    m("Statistics", "2705", "3702"),
    m("Chemistry", "4005", "5003"),
    m("Physics", "4008", "5007"),
    m("Geology and earth science", "4006", "5004 5005"),
    m("Biochemistry and molecular biology", "2602", "3601 3603"),
    m("Neuroscience", "2615", "3611"),
    m("Physiology", "2609", "3608"),
    m("Ecology and evolution", "2613", "3604"),
    m("Microbiology", "2605", "3606"),
    m("Zoology", "2607", "3609", "animal biology"),
    m("Animal science", "0109", "1103", "pre-vet, dairy"),
    m("Agricultural business", "0101", "1101 1102", "farming, farm management"),
    m("Plant science", "0111", "1105", "agronomy, horticulture"),
    m("Agriculture, general", "0100", "1100", "farming"),
    m("Forestry", "0305", "1302"),
    m("Wildlife management", "0306", "1303"),
    m("Public health", "5122", "6110"),
    m("Health sciences", "5100", "6100"),
    m("Health care administration", "5107", "6103", "hospital management"),
    m("Speech and hearing sciences", "5102", "6102", "communication disorders, speech pathology"),
    m("Medical imaging and therapy", "5109", "6105 6109", "radiology, sonography, athletic training"),
    m("Medical laboratory science", "5110", "6105"),
    m("Rehabilitation and therapy", "5123", "6109", "occupational therapy, physical therapy"),
    m("Pre-health programs", "5111", "6106", "pre-med"),
    m("Pharmacy sciences", "5120", "6108"),
    m("Dental hygiene", "5106"),
    m("Social work", "4407", "5404", "BSW"),
    m("Human services", "4400", "5403"),
    m("Public administration", "4404", "5401"),
    m("Public policy", "4405", "5402"),
    m("Human development and family studies", "1907", "2901"),
    m("Family and consumer sciences", "1901", "2901"),
    m("Legal studies", "2200", "3202", "law, paralegal, pre-law"),
    m("Ethnic and gender studies", "0502", "1501"),
    m("Area studies", "0501", "1501"),
    m("Aviation", "4901", "5901", "pilot, flight"),
    m("Fashion and textiles", "1909", "", "apparel"),
]

# When a major has too few people of its own, the figure is for its group: every Census
# field that starts with the same two digits. The name reads "All computing majors."
FIELD_GROUPS = {
    "11": "agriculture", "13": "environment and natural resources", "19": "communication",
    "21": "computing", "23": "education", "24": "engineering",
    "25": "engineering technology", "26": "language", "33": "English",
    "36": "biology", "37": "math and statistics", "40": "interdisciplinary",
    "50": "physical science", "52": "psychology", "54": "public service",
    "55": "social science", "60": "art and design", "61": "health", "62": "business",
}


PROPER = set("""American African Asian East Middle Near Eastern Germanic Romance Slavic Baltic Albanian
    Celtic Iranian Persian Turkic Hebrew Biblical Bible Christian Jewish Islamic South Southeast Semitic English
    Indian Native Pacific Hispanic Latin Greek""".split())


def tidy(title: str) -> str:
    """A source title as a name: no closing period, and capitals only where they belong."""
    title = re.sub(r"\s+", " ", title).strip().rstrip(".")
    return title[:1] + re.sub(r"[A-Za-z]+", lambda w: w[0] if w[0] in PROPER or w[0].isupper() and len(w[0]) > 1 and w[0][1].isupper()
                              else w[0].lower(), " " + title)[2:]


# The federal families of majors, by the two digits a code starts with, in everyday words.
# The federal titles are longer: 52 is "Business, management, marketing, and related support
# services", and 15 is "Engineering/engineering-related technologies/technicians".
FAMILIES = {
    "01": "Agriculture", "03": "Natural resources and conservation", "04": "Architecture",
    "05": "Area, ethnic and gender studies", "09": "Communication and journalism", "10": "Communications technology",
    "11": "Computer and information sciences", "12": "Culinary and personal services", "13": "Education",
    "14": "Engineering", "15": "Engineering technology", "16": "Languages and linguistics",
    "19": "Family and consumer sciences", "22": "Legal studies", "23": "English", "24": "Liberal arts and humanities",
    "25": "Library science", "26": "Biological sciences", "27": "Mathematics and statistics", "29": "Military technology",
    "30": "Interdisciplinary studies", "31": "Parks, recreation and fitness", "38": "Philosophy and religious studies",
    "39": "Theology", "40": "Physical sciences", "41": "Science technology", "42": "Psychology",
    "43": "Law enforcement and protective services", "44": "Public administration and social services",
    "45": "Social sciences", "46": "Construction trades", "47": "Mechanic and repair", "48": "Precision production",
    "49": "Transportation", "50": "Visual and performing arts", "51": "Health professions", "52": "Business",
    "54": "History",
}


def family_of(major: Major) -> str:
    """The family of the code the major is named for. Five majors join codes of two families."""
    return FAMILIES[major.codes[0][:2]]


def all_majors(titles: dict[str, str]) -> list[Major]:
    """The table above, and one major for every other code in `titles`."""
    used = {c for x in MAJORS for c in x.codes}
    rest = [Major(f"{slug(tidy(t))}-{c}", tidy(t), (c,)) for c, t in titles.items() if c not in used]
    return sorted(MAJORS + rest, key=lambda x: (x.name.lower(), x.id))
