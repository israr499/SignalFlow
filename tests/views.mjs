// Run against a clean local Flask instance. No browser or npm packages required.
import assert from "node:assert/strict";
import { preset, scenarios } from "../static/js/presets.js";
import { content } from "../static/js/pages.js";
import { pages } from "../static/js/ui.js";
import { api } from "../static/js/api.js";
const get = globalThis.fetch;
globalThis.fetch = (path, opts) =>
  get(new URL(path, "http://127.0.0.1:5051"), opts);
const home = await (await fetch("/")).text();
for (const [, url] of home.matchAll(/(?:href|src)="([^"]+)"/g))
  assert.equal((await fetch(url)).status, 200);
let count = 0;
for (const name of Object.keys(scenarios)) {
  for (const mode of ["fixed", "optimized"]) {
    const data = await api.simulate(preset(name), mode);
    const state = {
      ...data,
      baseline: data.baseline ?? data.run,
      time: 0,
      history: [],
      prefs: {},
    };
    for (const page of Object.keys(pages)) {
      const html = content(page, state);
      assert.ok(
        html.length > 70 &&
          !html.includes("undefined") &&
          !html.includes("NaN"),
        page,
      );
      if (["overview", "simulation"].includes(page)) {
        assert.ok(html.indexOf('class="split"') > html.indexOf('id="scene"'));
        assert.ok(
          html.includes(
            mode === "fixed" ? "Apply optimized timing" : "Use fixed timing",
          ),
        );
        for (const time of state.split.g)
          assert.ok(html.includes("<b>" + time + " s</b>"));
      }
      if (page === "settings")
        assert.ok(
          html.includes('data-do="light"') && html.includes('data-do="dark"'),
        );
      count++;
    }
  }
}
const { id } = await api.save(preset(), "optimized");
const saved = await api.load(id);
assert.equal(saved.mode, "optimized");
assert.ok(
  content("history", { ...saved, history: await api.history() }).includes(
    "Replay",
  ),
);
await api.remove(id);
console.log(
  count,
  "view renders passed, plus history save, reload and deletion",
);
