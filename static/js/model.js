export const roads = ["North", "East", "South", "West"];
export const keys = ["n", "e", "s", "w"];
export const sum = (a) => a.reduce((s, v) => s + v, 0);
export const counts = (c) => keys.map((k) => c[k]);
export const clearance = 2;
export const cycle = (c, g) => sum(g) + 2 * (c.yellow + clearance);
export function phase(c, g, time) {
  const period = cycle(c, g),
    tick = Math.floor(time / period);
  let t = time - tick * period;
  for (let axis = 0; axis < 2; axis++) {
    for (const [light, len] of [
      ["green", g[axis]],
      ["amber", c.yellow],
      ["red", clearance],
    ]) {
      if (t < len)
        return { axis, light, left: Math.ceil(len - t), cycle: tick + 1 };
      t -= len;
    }
  }
}
