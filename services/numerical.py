"""Fluid queue approximation and constrained signal optimization."""
from math import sqrt, floor, ceil
from functools import lru_cache
from .traffic import CLEARANCE, DIRECTIONS, period

SERVICE = 2 / 2.4  # two lanes per road, 2.4 seconds per vehicle in each lane


def euler(queue, arrival, departure, h=1):
    return max(0., queue + h * (arrival - departure))


def trapezoid(start, end, h=1):
    return h * (start + end) / 2


def estimate(c, g, trace=False):
    cycle = period(c, g)
    starts = (0, g[0] + c["yellow"] + CLEARANCE)
    queues = [c[d] for d in DIRECTIONS]
    rows = []
    area = 0.
    for t in range(c["duration"]):
        u = t % cycle
        # Overlap permits noninteger candidate splits during search.
        release = [SERVICE * max(0., min(u+1, start+green) - max(u, start))
                   for start, green in zip(starts, g)]
        before = sum(queues)
        queues = [euler(q, c["rate"]/60, release[i % 2])
                  for i, q in enumerate(queues)]
        step = trapezoid(before, sum(queues))
        area += step
        if trace:
            rows.append([f"{t}–{t+1}", *[f"{v:.2f}" for v in (*queues, step, area)]])
    return {"area": area, "rows": rows}


def search(c):
    budget = 2*c["fixed"]
    a, b = max(c["min"], budget-c["max"]), min(c["max"], budget-c["min"])
    ratio = (sqrt(5)-1)/2
    rows = []

    @lru_cache(None)
    def score(x):
        return estimate(c, [x, budget-x])["area"]

    candidates = [c["fixed"], a, b]
    while b-a > .1:
        x, y = b-ratio*(b-a), a+ratio*(b-a)
        fx, fy = score(x), score(y)
        rows.append([len(rows)+1, *[f"{v:.2f}" for v in (a,b,x,y,fx,fy)]])
        candidates.extend((x, y))
        if fx <= fy:
            b = y
        else:
            a = x
    best = min(candidates, key=score)
    chosen = min([c["fixed"], floor(best), ceil(best)], key=score)
    return {"g": [chosen, budget-chosen], "rows": rows, "score": score(chosen)}
