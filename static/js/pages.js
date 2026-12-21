import { splitComparison } from "./split.js";
import { roads, counts, sum, cycle } from "./model.js";

import {
  icon,
  btn,
  grid,
  chart,
  pill,
  table,
  stats,
  distribution,
  signals,
  stage,
  palette,
  axes,
  level,
} from "./ui.js";
const queues = () =>
  chart("Queue length", "queues", "Vehicles waiting by approach");
const waits = () =>
  chart(
    "Average waiting time",
    "delay",
    "Seconds per vehicle over the full run",
  );
const timing = () =>
  chart("Green time by phase", "timing", "Seconds per direction pair");
const volume = () =>
  chart("Vehicle count by road", "volume", "Starting demand");
const note = (text) => '<p class="note">' + icon("Info", 16) + text + "</p>";
const panel = (title, body) =>
  "<article><h3>" + title + "</h3>" + body + "</article>";
function summary(run, mode) {
  const { c, g } = run;
  return `<section class="pair">${panel(icon("Gauge") + " Congestion level", pill(...level(Math.max(...counts(c)))) + " <small>Peak initial demand</small>")}${panel(icon("SlidersHorizontal") + " Optimization status", pill(mode === "fixed" ? "Fixed timing" : "Search complete", mode === "fixed" ? "blue" : "mint") + " <small> " + (mode === "fixed" ? "Fixed split in use" : g.join(" / ") + " s green") + "</small>")}</section>`;
}
function laneTable() {
  return panel(
    "Approach queues",
    table(
      ["Road", "Signal", "Waiting"],
      roads.map((r, i) => [
        r + " Road",
        '<span id="light' + i + '"></span>',
        '<b id="q' + i + '"></b>',
      ]),
    ),
  );
}
function analysis(data) {
  const a = data.roads.map((r) => r.count),
    n = data.total;
  return (
    panel(
      "Traffic density",
      table(
        [
          "Approach",
          "Vehicles",
          "Demand share",
          "Queue capacity",
          "Congestion",
        ],
        roads.map((r, i) => [
          r + " Road",
          a[i],
          data.roads[i].share.toFixed(1) + "%",
          `<div class="meter"><div style="background:${palette[i]};width:${Math.min(100, a[i])}%"></div></div>${a[i]}%`,
          pill(...level(a[i])),
        ]),
      ),
    ) +
    note(
      "Initial demand · " +
        n +
        " vehicles. Reference capacity is 100 vehicles per approach. Moderate starts at 15, high at 40 and critical at 70.",
    ) +
    grid(volume(), queues())
  );
}
function optimize({ run, mode, result }) {
  const { c, g } = run,
    a = counts(c),
    total = sum(a);
  const items = [
    ["North–South", g[0]],
    ["Yellow", c.yellow],
    ["All red", 2],
    ["East–West", g[1]],
    ["Yellow", c.yellow],
    ["All red", 2],
  ];
  return (
    panel(
      "Signal cycle " +
        pill(mode === "fixed" ? "Fixed timing" : "Optimized timing", "blue"),
      `
 <div class="big">${cycle(c, g)} <small>seconds per cycle</small></div>
 <div class="strip">${items.map(([k, v]) => `<div title="${k} · ${v}s" style="flex:${v};background:${k === "Yellow" ? "#ffb856" : k === "All red" ? "#f55b68" : k === axes[0] ? palette[0] : palette[1]}"></div>`).join("")}</div>
 ${table(
   ["Phase", "Demand", "Green", "Yellow", "All red"],
   axes.map((v, i) => [
     v,
     total ? (((a[i] + a[i + 2]) * 100) / total).toFixed(1) + "%" : "—",
     g[i] + " s",
     c.yellow + " s",
     "2 s",
   ]),
 )}
 <div class="actions">${btn("optimize", "Optimize timing", "Zap", "primary")}${mode !== "fixed" ? btn("fixed", "Use fixed timing", "RotateCcw") : ""}<a href="#comparison">Compare plans →</a></div>`,
    ) +
    grid(
      panel(
        "Golden-section search",
        `<p>Search for a green split between ${Math.max(c.min, 2 * c.fixed - c.max)} and ${Math.min(c.max, 2 * c.fixed - c.min)} seconds while keeping the cycle length fixed.</p>
 ${result ? "<h4>" + result.g.join(" s / ") + " s</h4><p>" + result.rows.length + " iterations · " + result.score.toFixed(1) + " vehicle-seconds estimated</p>" : "<p>The current baseline gives both phases " + c.fixed + " seconds.</p>"}<a href="#numerical">Inspect calculations →</a>`,
      ),
      timing(),
    )
  );
}
const labels = [
  "Total wait (veh·s)",
  "Average wait (s)",
  "Maximum queue (veh)",
  "Throughput (veh)",
  "Cycle duration (s)",
];
function comparison({ comparison: scores, mode }) {
  const { fixed: a, chosen: b } = scores;
  return (
    panel(
      "Performance summary",
      `<div class="pair">${["Fixed timing", mode === "fixed" ? "Selected · fixed" : "Selected · optimized"].map((v, i) => `<div class="inset">${v}<h2>${(i ? b : a)[1].toFixed(1)} s</h2><small>Average waiting time</small></div>`).join("")}</div>
 ${table(
   ["Metric", "Fixed", "Selected", "Improvement"],
   labels.map((label, i) => {
     const d = scores.improvement[i];
     return [
       label,
       a[i].toFixed(i < 2 ? 1 : 0),
       b[i].toFixed(i < 2 ? 1 : 0),
       d === null
         ? "—"
         : pill(
             (d > 0 ? "+" : "") + d.toFixed(1) + "%",
             d > 0 ? "mint" : d < 0 ? "red" : "blue",
           ),
     ];
   }),
 )}${mode === "fixed" ? btn("optimize", "Run optimization", "Zap", "primary") : note("Both plans use identical arrivals. Discrete departures can produce different results from the continuous queue estimate.")}`,
    ) + grid(waits(), timing())
  );
}
function calculations({ run, result, estimate: est }) {
  const { c, g } = run;
  const detail = (title, content, open = false) =>
    `<article><details ${open ? "open" : ""}><summary>${title}</summary>${content}</details></article>`;
  return (
    panel(
      "Numerical model",
      `<p>Starting queues (N, E, S, W) · ${counts(c).join(", ")} vehicles<br>Arrivals · ${c.rate} veh/min per road &nbsp; / &nbsp; Discharge · 2 cars per 2.4 s of green<br>Selected green · ${g.join(" / ")} s &nbsp; / &nbsp; Horizon · ${c.duration} s</p>`,
    ) +
    detail(
      "01   Euler’s method",
      `<code>Qₙ₊₁ = max(0, Qₙ + h(λ − μₙ))</code><p>Each one-second step adds arrivals and subtracts the available service during green. The table retains fractional vehicles. Playback uses individual cars.</p>${table(
        ["Time (s)", ...roads],
        est.rows.map((row) => row.slice(0, 5)),
      )}`,
      true,
    ) +
    detail(
      "02   Trapezoidal rule",
      `<code>W ≈ Σ h(Qₙ + Qₙ₊₁) / 2</code><p>Average the total queue at both ends of each second and sum the areas. Estimated wait is ${est.area.toFixed(2)} vehicle-seconds.</p>${table(
        ["Time (s)", "Interval area", "Cumulative wait"],
        est.rows.map((r) => [r[0], ...r.slice(-2)]),
      )}`,
    ) +
    detail(
      "03   Golden-section search",
      `<code>r = (√5 − 1) / 2 · minimize W(g, ${2 * c.fixed} − g)</code><p>Compare two interior splits and narrow the interval to 0.1 s. Check the baseline, boundaries and adjacent whole seconds. The estimate may have multiple minima.</p>${result ? "<p>Selected split · " + result.g.join(" / ") + " s · " + result.score.toFixed(2) + " veh·s</p>" + table(["Step", "Low", "High", "x", "y", "W(x)", "W(y)"], result.rows) : btn("optimize", "Run search", "Zap", "primary")}`,
    )
  );
}
function historyPage(history) {
  return (
    panel(
      "Saved runs",
      history.length
        ? table(
            ["Saved", "Scenario", "Plan", "Avg. wait", "Actions"],
            history.map((h, i) => [
              new Date(h.date).toLocaleString(),
              h.c.name,
              h.g.join("/") + " s",
              h.avg.toFixed(1) + " s",
              `<div class="actions">${btn("open-" + i, "Report", "FileChartColumn")}${btn("load-" + i, "Replay", "Play")}${btn("delete-" + i, "", "Trash2", "", "Delete run")}</div>`,
            ]),
          ) + btn("clearHistory", "Clear history", "Trash2")
        : '<div class="empty">' +
            icon("History", 36) +
            '<h4>No saved runs yet</h4><p>Save a scenario from Reports or finish playback.</p><a href="#simulation">Open simulation →</a></div>',
    ) +
    note(
      "Saved runs and calculation steps are stored in the local SQLite database.",
    )
  );
}
export function content(page, state) {
  const { run, mode, history, time } = state,
    { c } = run;
  const live = () =>
    `<section class="monitor">${stage()}<div class="sidecards">${signals()}${distribution()}</div></section>`;
  switch (page) {
    case "overview":
      return (
        '<section class="metrics">' +
        stats(run.samples[Math.floor(time)]) +
        "</section>" +
        live() +
        splitComparison(state) +
        summary(run, mode) +
        grid(queues(), waits()) +
        grid(volume(), timing())
      );
    case "simulation":
      return live() + splitComparison(state) + laneTable() + summary(run, mode);
    case "analysis":
      return analysis(state.analysis);
    case "optimization":
      return optimize(state);
    case "comparison":
      return comparison(state);
    case "numerical":
      return calculations(state);
    case "reports":
      return (
        `<div class="actions">${btn("save", "Save run", "Save")}${btn("csv", "Download CSV", "Download")}${btn("print", "Print", "Printer")}</div>` +
        panel(
          "Full run · " + c.name,
          table(labels, [
            state.comparison.chosen.map((v, i) => v.toFixed(i < 2 ? 1 : 0)),
          ]),
        ) +
        grid(volume(), queues()) +
        grid(
          chart(
            "Waiting time by road",
            "roadwait",
            "Cumulative vehicle-seconds",
          ),
          timing(),
        ) +
        summary(run, mode) +
        (history.length
          ? chart(
              "Saved runs",
              "past",
              "Average waiting time by run, newest first",
            )
          : '<a href="#history">View simulation history →</a>')
      );
    case "history":
      return historyPage(history);
    case "settings":
      return (
        panel(
          "Appearance",
          '<div class="theme-choice"><button data-do="light">' +
            icon("Sun") +
            ' Light</button><button data-do="dark">' +
            icon("Moon") +
            " Dark</button></div>",
        ) +
        panel(
          "Playback preferences",
          `<form id="prefs"><label>Default speed<select name="speed">${[0.5, 1, 2, 4, 8].map((n) => "<option " + (state.prefs.speed == n ? "selected" : "") + ">" + n + "</option>").join("")}</select></label>${[
            ["play", "Start simulation on launch"],
            ["save", "Save completed runs automatically"],
            ["clock", "Use a 24-hour clock"],
          ]
            .map(
              ([k, v]) =>
                `<label class="check"><input type="checkbox" name="${k}" ${state.prefs[k] ? "checked" : ""}>${v}</label>`,
            )
            .join("")}<button class="primary">Save preferences</button></form>`,
        ) +
        panel(
          "About SignalFlow",
          '<p>Smart Traffic Signal Optimization System Using Numerical Methods</p><p>Python Flask · SQLite history · No live sensors</p><a href="#numerical">Explore the numerical model →</a><p>Press P to present the intersection. Press Escape to leave presentation mode.</p>',
        )
      );
  }
}
