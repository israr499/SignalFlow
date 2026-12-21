"""Discrete schedule shared by the animation, dashboard and saved reports."""
from .traffic import DIRECTIONS, active_axis, analyze, period
from .numerical import estimate, search


def schedule(c, g):
    lanes = [{"cars": []} for _ in range(8)]
    heads = [0]*8
    total = [c[d] for d in DIRECTIONS]
    peak = max(total)
    waiting_ticks = [0]*4
    served = 0
    previous = None
    samples = []

    def add(i, j, tick):
        lanes[2*i+j%2]["cars"].append({"id": j, "in": tick/10, "out": None})

    for i, count in enumerate(total):
        for j in range(count):
            add(i, j, 0)
    for k in range(10*c["duration"]+1):
        axis = active_axis(c, g, k/10)
        if axis is not None and axis != previous:
            ready = [k+7, k+13]*4
        previous = axis
        if k and k*c["rate"]//600 > (k-1)*c["rate"]//600:
            for i in range(4):
                add(i, total[i], k)
                total[i] += 1
        q = [0]*4
        for j, lane in enumerate(lanes):
            cars, i = lane["cars"], j//2
            if heads[j] < len(cars) and i%2 == axis and k >= ready[j]:
                front = cars[heads[j]]
                if k-round(10*front["in"]) >= 6:
                    front["out"] = k/10
                    heads[j] += 1
                    ready[j] = k+24
                    served += 1
            q[i] += len(cars)-heads[j]
        peak = max(peak, *q)
        if k % 10 == 0:
            samples.append(dict(t=k//10, q=q, total=total.copy(), served=served,
                                peak=peak, delay=[x/10 for x in waiting_ticks],
                                avg=sum(waiting_ticks)/10/max(1, sum(total))))
        for i, count in enumerate(q):
            waiting_ticks[i] += count
    return dict(c=c, g=g, samples=samples, lanes=lanes)


def metrics(run):
    s = run["samples"][-1]
    return [sum(s["delay"]), s["avg"], s["peak"], s["served"], period(run["c"], run["g"])]


def timing_split(data):
    """Compare fluid waiting areas using the same demand and time horizon."""
    c = data["run"]["c"]
    proposed = data["result"] or search(c)
    fixed_area = (data["estimate"]["area"] if data["mode"] == "fixed"
                  else estimate(c, [c["fixed"]]*2)["area"])
    return dict(g=proposed["g"], before=fixed_area, after=proposed["score"])


def simulate(c, mode):
    if mode not in ("fixed", "optimized"):
        raise ValueError("Use fixed or optimized timing.")
    baseline = schedule(c, [c["fixed"]]*2)
    result = search(c) if mode == "optimized" else None
    run = schedule(c, result["g"]) if result else baseline
    fixed, chosen = metrics(baseline), metrics(run)
    improvement = [(a-b)*(-100 if i == 3 else 100)/a if a else None
                   for i, (a,b) in enumerate(zip(fixed, chosen))]
    data = dict(mode=mode, run=run, baseline=baseline if result else None,
                result=result, estimate=estimate(c, run["g"], True), analysis=analyze(c),
                comparison=dict(fixed=fixed, chosen=chosen, improvement=improvement))
    data["split"] = timing_split(data)
    return data
