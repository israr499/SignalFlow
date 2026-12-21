import { scenarios, preset } from "./presets.js";
import { roads, keys } from "./model.js";
import { btn, $, icon } from "./ui.js";
export function configure(c) {
  const input = (key, label, min, max) =>
    `<label>${label}<input name="${key}" type="number" required min="${min}" max="${max}" step="1" value="${c[key]}"></label>`;
  return `<form id="scenario"><label>Scenario preset<select name="preset">${Object.keys(
    scenarios,
  )
    .concat("Custom")
    .map(
      (n) =>
        "<option " + (n === c.name ? "selected" : "") + ">" + n + "</option>",
    )
    .join("")}</select></label>
 <h4>Initial vehicles</h4><div class="fields">${roads.map((r, i) => input(keys[i], r, 0, 500)).join("")}</div>
 <h4>Simulation parameters</h4><div class="fields two">${input("rate", "Arrivals / road (veh/min)", 0, 120)}${input("duration", "Duration (s)", 10, 900)}${input("min", "Minimum green (s)", 3, 120)}${input("max", "Maximum green (s)", 4, 180)}${input("yellow", "Yellow (s)", 1, 10)}${input("fixed", "Fixed green (s)", 3, 180)}</div><p id="error" role="alert"></p>
 <div class="actions"><button type="button" data-do="empty">Clear</button><button type="button" data-do="defaults">Reset</button><button class="primary ms-auto">${icon("Play")}Run scenario</button></div></form>`;
}
export function fill(name) {
  const form = $("#scenario");
  for (const [key, v] of Object.entries(preset(name)))
    if (key !== "name") form.elements[key].value = v;
  form.elements.preset.value = name;
  $("#error").textContent = "";
}
export function parse(form) {
  const c = Object.fromEntries(
    [...new FormData(form)].map(([k, v]) =>
      k === "preset" ? ["name", v] : [k, Number(v)],
    ),
  );
  if (c.min >= c.max || c.fixed < c.min || c.fixed > c.max) {
    $("#error").textContent =
      "Minimum green must be below maximum. Fixed green must be within that range.";
    return;
  }
  return c;
}
export function csv({ run, baseline, mode }) {
  const rows = [
    ["SignalFlow Flask simulation", mode],
    Object.keys(run.c),
    Object.values(run.c),
    ["NS green", "EW green"],
    run.g,
    [
      "Second",
      "North queue",
      "East queue",
      "South queue",
      "West queue",
      "Arrived including initial",
      "Cleared",
      "Peak queue",
      "Wait veh-s",
      "Avg wait s",
      "Fixed avg wait s",
    ],
  ];
  for (const s of run.samples)
    rows.push([
      s.t,
      ...s.q,
      s.total.reduce((a, b) => a + b, 0),
      s.served,
      s.peak,
      s.delay.reduce((a, b) => a + b, 0).toFixed(2),
      s.avg.toFixed(3),
      baseline.samples[s.t].avg.toFixed(3),
    ]);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([rows.map((r) => r.join(",")).join("\r\n")], { type: "text/csv" }),
  );
  a.download = "SignalFlow-" + Date.now() + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
