"""Scenario contract, demand summary and synchronized phase clock."""
DIRECTIONS = "nesw"
CLEARANCE = 2
BOUNDS = {**dict.fromkeys(DIRECTIONS, (0, 500)), "rate": (0, 120),
          "duration": (10, 900), "min": (3, 120), "max": (4, 180),
          "yellow": (1, 10), "fixed": (3, 180)}
NAMES = ("Normal Traffic", "Low Traffic", "Heavy Traffic", "Rush Hour",
         "Unequal Traffic Distribution", "Custom")


def validate(data):
    if not isinstance(data, dict):
        raise ValueError("Provide a scenario object.")
    c = {"name": data.get("name", "Custom")}
    if c["name"] not in NAMES:
        raise ValueError("Unknown scenario name.")
    for key, (low, high) in BOUNDS.items():
        x = data.get(key)
        if type(x) is not int or not low <= x <= high:
            raise ValueError(f"{key} must be an integer from {low} to {high}.")
        c[key] = x
    if c["min"] >= c["max"] or not c["min"] <= c["fixed"] <= c["max"]:
        raise ValueError("Check green limits and fixed timing.")
    return c


def analyze(c):
    total = sum(c[d] for d in DIRECTIONS)
    levels = ["Low", "Moderate", "High", "Critical"]
    return {"total": total, "roads": [
        {"count": c[d], "share": 100*c[d]/total if total else 0,
         "capacityPercent": c[d], "level": levels[sum(c[d] >= n for n in (15, 40, 70))]}
        for d in DIRECTIONS]}


def period(c, greens):
    return sum(greens) + 2 * (c["yellow"] + CLEARANCE)


def active_axis(c, greens, seconds):
    t = seconds % period(c, greens)
    if t < greens[0]:
        return 0
    start = greens[0] + c["yellow"] + CLEARANCE
    return 1 if start <= t < start + greens[1] else None
