"""Pay of young graduates who work in a state, from a Census Bureau sample."""
import math
from pathlib import Path

import duckdb

from .config import MAX_MARGIN, MAX_RANGE_MARGIN, MIN_PEOPLE, STATE_CODES
from .majors import FIELD_GROUPS, Major

REPLICATES = 80

Person = tuple[float, int, list[int]]  # pay, weight, the 80 replicate weights


def quantile(pay: list[float], weights: list[int], q: float) -> float:
    """The pay below which a share `q` of the people fall. `pay` is in order."""
    goal, total = q * sum(weights), 0
    for i, w in enumerate(weights):
        total += w
        if total > goal:
            return pay[i]
        if total == goal:
            after = next((pay[j] for j in range(i + 1, len(pay)) if weights[j] > 0), pay[i])
            return (pay[i] + after) / 2
    raise ValueError("no one has a weight")


def margin(errors: list[float]) -> float:
    return 1.645 * math.sqrt(4 / REPLICATES * sum(e * e for e in errors))


def difference_margin(state: list[float], national: list[float]) -> float:
    """The national estimate includes the state. Match the same replicate in each."""
    return margin([s - n for s, n in zip(state, national, strict=True)])


def estimate(people: list[Person], q: float, errors: list[float] | None = None) -> tuple[float, float]:
    """A quantile and its 90% margin of error, by the Census Bureau's replicate method."""
    people = sorted(people, key=lambda p: p[0])
    pay = [p[0] for p in people]
    value = quantile(pay, [p[1] for p in people], q)
    # ACS replicate weights may be negative. Only the full-sample weights must be positive.
    deviations = [quantile(pay, [p[2][k] for p in people], q) - value for k in range(REPLICATES)]
    if errors is not None:
        errors.extend(deviations)
    return value, margin(deviations)


def read_people(table: Path) -> dict[str, dict[str, list[Person]]]:
    """The workers that people.py chose, by the state their job is in and by field of
    degree. Some live in another state."""
    replicates = ",".join(f"PWGTP{i}::INT" for i in range(1, REPLICATES + 1))
    rows = duckdb.sql(f"""
        SELECT POWSP::INT, FOD1P, PERNP::DOUBLE * ADJINC::DOUBLE / 1e6, PWGTP::INT, [{replicates}]
        FROM read_csv('{table}', all_varchar = true)
    """).fetchall()
    people: dict[str, dict[str, list[Person]]] = {state: {} for state in STATE_CODES.values()}
    for state, field, pay, weight, reps in rows:
        people[STATE_CODES[state]].setdefault(field, []).append((pay, weight, reps))
    return people


def everywhere(people: dict[str, dict[str, list[Person]]]) -> dict[str, list[Person]]:
    """The workers of all states together, by field of degree."""
    us: dict[str, list[Person]] = {}
    for fields in people.values():
        for field, found in fields.items():
            us.setdefault(field, []).extend(found)
    return us


def of_group(group: str, people: dict[str, list[Person]]) -> dict | None:
    """The figure of every field in a group of majors."""
    return figure([p for f, ps in people.items() if f[:2] == group for p in ps])


def figure(people: list[Person]) -> dict | None:
    """The figures for these people, or None when they are too few or too uncertain."""
    if len(people) < MIN_PEOPLE:
        return None
    errors: list[float] = []
    middle, margin = estimate(people, 0.5, errors)
    # A margin of 0 means the replicates could not measure it (the people around the middle
    # report the same rounded pay), not that the figure is exact. The Census Bureau says a
    # median never has a margin of 0.
    if not 0 < margin <= MAX_MARGIN * middle:
        return None
    out = {"_errors": errors, "people": len(people), "median": round(middle), "margin": round(margin)}
    ends = [estimate(people, q) for q in (0.25, 0.75)]
    if all(0 < e <= MAX_RANGE_MARGIN * v for v, e in ends):
        out["half"] = [round(v) for v, _ in ends]
    return out


def enough_people(major: Major, people: dict[str, list[Person]]) -> bool:
    """Could either the selected field or its published fallback pass the size rule?"""
    group = major.fields[0][:2]
    return sum(len(people.get(f, [])) for f in major.fields) >= MIN_PEOPLE or (
        group in FIELD_GROUPS and sum(len(ps) for f, ps in people.items() if f.startswith(group)) >= MIN_PEOPLE
    )


def for_major(major: Major, people: dict[str, list[Person]], groups: dict[str, dict | None] | None = None) -> dict | None:
    """The major's own figure; else the one of its group of majors; else nothing. `groups`
    keeps the figures of the groups between the majors of one state."""
    if not major.fields:
        return None
    own = figure([p for f in major.fields for p in people.get(f, [])])
    if own:
        return own
    group = major.fields[0][:2]
    if group not in FIELD_GROUPS:
        return None
    groups = {} if groups is None else groups
    if group not in groups:
        groups[group] = of_group(group, people)
    return groups[group] and {"group": FIELD_GROUPS[group], **groups[group]}
