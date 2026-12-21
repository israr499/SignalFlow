// Sample inputs only. No recorded outcomes or historical results.
export const scenarios = {
  "Low Traffic": [8, 5, 6, 4, 5],
  "Normal Traffic": [42, 28, 36, 22, 18],
  "Heavy Traffic": [67, 54, 62, 49, 30],
  "Rush Hour": [92, 54, 87, 45, 42],
  "Unequal Traffic Distribution": [12, 84, 9, 68, 20],
};
export function preset(name = "Normal Traffic") {
  const [n, e, s, w, rate] = scenarios[name];
  return {
    name,
    n,
    e,
    s,
    w,
    rate,
    duration: 180,
    min: 10,
    max: 60,
    yellow: 3,
    fixed: 25,
  };
}
