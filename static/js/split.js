import { axes, btn, icon, pill } from "./ui.js";
import { counts, sum, roads, cycle } from "./model.js";

export function splitComparison({ run, mode, split, comparison }) {
  const { c } = run,
    initial = counts(c),
    total = sum(initial),
    budget = 2 * c.fixed;
  const active = mode === "optimized";
  const demand = [initial[0] + initial[2], initial[1] + initial[3]];
  const rich = split.g[0] > c.fixed ? 0 : 1,
    other = 1 - rich;
  const gain = Math.abs(split.g[0] - c.fixed);
  const row = (label, seconds, kind) =>
    `<div class="split-row ${kind}"><span>${label}</span><div><i style="width:${(100 * seconds) / budget}%"></i></div><b>${seconds} s</b></div>`;
  const cards = axes
    .map((name, i) => {
      const diff = split.g[i] - c.fixed;
      const delta =
        diff === 0
          ? "No change"
          : (diff > 0 ? "+" : "−") + Math.abs(diff) + " s";
      const percent = total
        ? ((100 * demand[i]) / total).toFixed(1) + "% of initial traffic"
        : "No initial traffic";
      return `<section class="split-axis"><h4>${icon(i ? "ArrowLeftRight" : "ArrowUpDown")}${name}${pill(delta, diff > 0 ? "mint" : diff < 0 ? "gold" : "blue")}</h4>
   <p>${roads[i]} ${initial[i]} + ${roads[i + 2]} ${initial[i + 2]} = <b>${demand[i]} vehicles</b></p>
   <small>${percent}</small>
   ${row("Before", c.fixed, "before")}${row("After", split.g[i], "after")}</section>`;
    })
    .join("");
  const reason = !gain
    ? "The search kept both phases at " +
      c.fixed +
      " seconds. It found no better whole-second split within the allowed limits."
    : `<b>${axes[rich]} ${active ? "gets" : "would get"} ${gain} more seconds per cycle.</b> ${demand[rich] > demand[other] ? "It starts with more vehicles" : demand[rich] === demand[other] ? "Both phases start with equal demand" : "It starts with fewer vehicles"} (${demand[rich]} vs ${demand[other]}). The model tests how queues build up and clear over ${c.duration} seconds. This split reduces estimated total waiting time by ${(((split.before - split.after) * 100) / split.before).toFixed(2)}% compared with fixed timing.`;
  const measured = comparison.improvement[0];
  const observed =
    active && measured !== null && gain
      ? ` In the full simulation, individual vehicles move one at a time per lane, so total waiting time ${Math.abs(measured) < 0.005 ? "changes by less than 0.01%" : (measured > 0 ? "falls" : "rises") + " by " + Math.abs(measured).toFixed(2) + "%"}.`
      : "";
  return `<article class="split"><div class="split-top"><h3>Before &amp; after optimization</h3>${pill(active ? "Optimized timing active" : "Fixed timing active", active ? "mint" : "blue")}${active ? btn("fixed", "Use fixed timing", "RotateCcw") : btn("optimize", "Apply optimized timing", "Zap", "primary")}</div>
 <p>Opposite roads share a green light. Each ${cycle(c, split.g)}-second cycle has ${budget} seconds of green time. ${active ? "The simulation is using the After times." : "After shows the proposed times until you apply them."}</p>
 <div class="split-grid">${cards}</div>
 <div class="split-why">${icon("Info")}<div>${reason}${observed} <a href="#${active ? "comparison" : "optimization"}">${active ? "Compare simulated results" : "Review timing plan"} →</a></div></div></article>`;
}
