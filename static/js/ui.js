import icons from "../vendor/icons.js";
import { roads, sum, counts, cycle, phase } from "./model.js";
export const $ = (s) => document.querySelector(s);
export const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
export const btn = (action, label, img = "", cls = "", title = "") =>
  `<button data-do="${action}" class="${cls}" ${title ? 'title="' + title + '" aria-label="' + title + '"' : ""}>${img ? icon(img) : ""}${label}</button>`;
export const fmt = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
export const axes = ["North–South", "East–West"];
export const palette = ["#5395ff", "#29d3b4", "#af88ff", "#ffb856"];
export const pages = {
  overview: ["Overview", "LayoutDashboard", "Traffic overview"],
  simulation: ["Traffic Simulation", "TrafficCone", "Traffic simulation"],
  analysis: ["Traffic Analysis", "ChartNoAxesCombined", "Traffic analysis"],
  optimization: [
    "Signal Optimization",
    "SlidersHorizontal",
    "Signal optimization",
  ],
  comparison: ["Performance Comparison", "Scale", "Performance comparison"],
  numerical: ["Numerical Analysis", "Calculator", "Numerical analysis"],
  reports: ["Reports & Analytics", "FileChartColumn", "Reports & analytics"],
  history: ["Simulation History", "History", "Simulation history"],
  settings: ["Settings", "Settings", "Settings"],
};
export const pill = (text, color = "mint") =>
  `<span class="pill ${color}"><i></i>${text}</span>`;
export const chart = (title, key, sub = "") =>
  `<article><h3>${title}</h3><p>${sub}</p><div class="chart"><canvas id="${key}" aria-label="${title}"></canvas></div></article>`;
export const grid = (...cards) =>
  '<section class="pair">' + cards.join("") + "</section>";
export const table = (cols, rows) =>
  `<div class="scroll"><table><thead><tr>${cols.map((v) => "<th>" + v + "</th>").join("")}</tr></thead><tbody>${rows.map((row) => "<tr>" + row.map((v) => "<td>" + v + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
export const level = (n) =>
  n < 15
    ? ["Low", "mint"]
    : n < 40
      ? ["Moderate", "gold"]
      : n < 70
        ? ["High", "orange"]
        : ["Critical", "red"];
export function stats(sample) {
  const { total, avg, peak, served } = sample;
  return [
    ["Total vehicles", sum(total), "", "CarFront"],
    ["Avg. waiting time", avg.toFixed(1), "s", "Timer"],
    ["Max queue", peak, "veh", "ListOrdered"],
    ["Throughput", served, "veh", "Activity"],
  ]
    .map(
      ([label, n, unit, img], i) =>
        `<article class="kpi" style="--accent:${palette[i]}"><div><span class="tile">${icon(img, 19)}</span>${label}</div><strong id="k${i}">${n}</strong> <small>${unit}</small><canvas id="spark${i}" aria-label="Projected ${label}"></canvas></article>`,
    )
    .join("");
}
export const distribution = () =>
  `<article class="distribution"><h3>Traffic distribution <a href="#analysis" title="Open traffic analysis">${icon("ArrowUpRight")}</a></h3><div class="distbody"><div class="ring"><canvas id="density"></canvas><div><b id="total"></b><small>Vehicles</small></div></div><div class="legend">${roads.map((r, i) => `<div><i style="background:${palette[i]}"></i>${r}<b id="road${i}"></b><small id="share${i}"></small></div>`).join("")}</div></div></article>`;
export const signals = () =>
  `<article class="signals"><h3>Signal status <small id="cycle"></small></h3><div class="signalbody"><div id="countdown"><b id="remaining"></b><small>seconds</small></div><div><small>Current phase</small><h4 id="active"></h4><span id="lamp"></span></div></div><div class="next">Next phase <strong id="next"></strong></div></article>`;
export const stage =
  () => `<article class="stage"><h3><span class="liveicon">${icon("Radio", 21)}</span>Live intersection <span id="status"></span>${btn("expand", "Present", "Maximize", "bare", "Presentation mode")}</h3><div id="presentation"></div><div class="map"><canvas id="scene" aria-label="Animated four-way intersection"></canvas></div>
<div class="player">${btn("toggle", "Pause", "Pause", "primary")}${btn("reset", "", "RotateCcw", "", "Reset run")}<div id="elapsed"></div><input id="seek" type="range" min="0" aria-label="Simulation time in seconds" class="track"><select aria-label="Playback speed" id="speed">${[0.5, 1, 2, 4, 8].map((n) => '<option value="' + n + '">' + n + "×</option>").join("")}</select></div></article>`;
export function updateLive(state) {
  const { run, time, playing } = state,
    { c, g, samples } = run,
    s = samples[Math.floor(time)],
    p = phase(c, g, time);
  const set = (id, v) => {
    const el = $("#" + id);
    if (el) el.innerHTML = v;
  };
  const done = time >= c.duration;
  set(
    "status",
    pill(
      done ? "Complete" : playing ? "Running" : time ? "Paused" : "Ready",
      playing ? "mint" : "gold",
    ),
  );

  const toggle = $("[data-do=toggle]");
  if (toggle)
    toggle.innerHTML = playing
      ? icon("Pause") + "Pause"
      : icon("Play") + (done ? "Replay" : time ? "Resume" : "Start");
  set("elapsed", fmt(time) + " <small>/ " + fmt(c.duration) + "</small>");
  if ($("#seek")) {
    const slider = $("#seek");
    slider.max = c.duration;
    slider.value = Math.floor(time);
    slider.style.setProperty("--progress", (time / c.duration) * 100 + "%");
  }
  set(
    "presentation",
    `<div><strong>SignalFlow</strong> · ${c.name}</div><div>${pill(p.light === "red" ? "All red" : axes[p.axis], p.light === "amber" ? "gold" : p.light === "red" ? "red" : "mint")} <b>${p.left}s</b></div><div>${state.mode === "fixed" ? "Fixed" : "Optimized"} · ${g.join(" / ")} s</div><div>Queued <b>${sum(s.q)}</b></div><div>Cleared <b>${s.served}</b></div><div>Avg. wait <b>${s.avg.toFixed(1)} s</b></div>`,
  );
  set("cycle", "Cycle " + String(p.cycle).padStart(2, "0"));
  set("remaining", p.left);
  set("active", p.light === "red" ? "All red" : axes[p.axis]);
  set(
    "lamp",
    pill(
      p.light === "green"
        ? "Green"
        : p.light === "amber"
          ? "Yellow"
          : "Clearance",
      p.light === "green" ? "mint" : p.light === "amber" ? "gold" : "red",
    ),
  );
  set(
    "next",
    axes[1 - p.axis] +
      " " +
      icon(p.axis ? "ArrowUpDown" : "ArrowLeftRight", 16),
  );
  const ring = $("#countdown");
  if (ring) {
    ring.style.setProperty(
      "--lit",
      p.light === "green"
        ? "#30dbac"
        : p.light === "amber"
          ? "#ffbf42"
          : "#ff5d68",
    );
    ring.style.setProperty(
      "--turn",
      (360 * p.left) /
        (p.light === "green" ? g[p.axis] : p.light === "amber" ? c.yellow : 2) +
        "deg",
    );
  }
  [sum(s.total), s.avg.toFixed(1), s.peak, s.served].forEach((v, i) =>
    set("k" + i, v),
  );
  set("total", sum(s.total));
  s.total.forEach((v, i) => {
    set("road" + i, v);
    set("share" + i, Math.round((v * 100) / (sum(s.total) || 1)) + "%");
    set("q" + i, s.q[i]);
    set(
      "light" + i,
      pill(
        i % 2 !== p.axis || p.light === "red"
          ? "Red"
          : p.light === "amber"
            ? "Yellow"
            : "Green",
        i % 2 !== p.axis || p.light === "red"
          ? "red"
          : p.light === "amber"
            ? "gold"
            : "mint",
      ),
    );
  });
}
