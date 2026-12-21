import { palette, $ } from "./ui.js";
import { roads, sum, counts } from "./model.js";
Chart.defaults.font.family = "Inter, sans-serif";
Chart.defaults.color = "#9aaac2";
Chart.defaults.borderColor = "#ffffff10";
const charts = [];
export function clearCharts() {
  charts.splice(0).forEach((ch) => ch.destroy());
}
export function refreshDistribution(sample) {
  const ch = charts.find((ch) => ch.canvas.id === "density");
  if (ch) {
    ch.data.datasets[0].data = sample.total;
    ch.update("none");
  }
}
export function plot(run, baseline, sample, history) {
  const light = document.documentElement.dataset.bsTheme === "light";
  Chart.defaults.color = light ? "#435774" : "#9aaac2";
  Chart.defaults.borderColor = light ? "#dce5f1" : "#ffffff10";
  const { samples, c, g } = run,
    final = samples.at(-1),
    ticks = samples.map((s) => s.t + "s");
  function graph(id, type, labels, sets, opts = {}) {
    const target = $("#" + id);
    if (!target) return;
    const mini = id.startsWith("spark"),
      ring = type === "doughnut";
    const datasets = sets.map(([label, data, color = palette[0]], i) => ({
      label,
      data,
      borderColor: ring ? (light ? "#ffffff" : "#121d2e") : color,
      backgroundColor:
        type === "line"
          ? (context) => {
              const grad = context.chart.ctx.createLinearGradient(
                0,
                0,
                0,
                context.chart.height,
              );
              grad.addColorStop(0, color + "55");
              grad.addColorStop(1, color + "00");
              return grad;
            }
          : color,
      fill: type === "line",
      pointRadius: 0,
      pointHoverRadius: mini ? 0 : 4,
      tension: 0.28,
      borderRadius: type === "bar" ? 5 : 0,
      maxBarThickness: 38,
      borderWidth: type === "bar" ? 0 : 2,
    }));
    charts.push(
      new Chart(target, {
        type,
        data: { labels, datasets },
        options: {
          responsive: !mini,
          maintainAspectRatio: false,
          animation: false,
          interaction: { mode: ring ? "nearest" : "index", intersect: ring },
          plugins: {
            legend: {
              display: sets.length > 1,
              labels: {
                usePointStyle: true,
                boxHeight: 6,
                boxWidth: 6,
                padding: 16,
              },
            },
            tooltip: { enabled: !mini },
          },
          scales: ring
            ? {}
            : {
                x: {
                  display: !mini,
                  grid: { display: false },
                  ticks: { maxTicksLimit: 7, maxRotation: 0 },
                },
                y: {
                  display: !mini,
                  beginAtZero: !mini,
                  ticks: { maxTicksLimit: 6 },
                },
              },
          ...opts,
        },
      }),
    );
  }
  [
    (s) => sum(s.total),
    (s) => s.avg,
    (s) => Math.max(...s.q),
    (s) => s.served,
  ].forEach((f, i) => {
    const el = $("#spark" + i);
    if (!el) return;
    el.width = 90;
    el.height = 42;
    el.title =
      ["Vehicle arrivals", "Average wait", "Longest queue", "Throughput"][i] +
      " · full run projection";
    graph("spark" + i, "line", ticks, [
      ["Projection", samples.map(f), palette[i]],
    ]);
  });
  graph("density", "doughnut", roads, [["Vehicles", sample.total, palette]], {
    cutout: "76%",
  });
  graph("volume", "bar", roads, [["Initial vehicles", counts(c), palette]]);
  graph(
    "queues",
    "line",
    ticks,
    roads.map((r, i) => [r, samples.map((s) => s.q[i]), palette[i]]),
  );
  graph("delay", "line", ticks, [
    ["Fixed (s)", baseline.samples.map((s) => s.avg), palette[2]],
    ["Selected (s)", samples.map((s) => s.avg), palette[1]],
  ]);
  graph(
    "timing",
    "bar",
    ["North–South", "East–West"],
    [
      ["Fixed (s)", [c.fixed, c.fixed], palette[2]],
      ["Selected (s)", g, palette[1]],
    ],
  );
  graph("roadwait", "bar", roads, [["Vehicle-seconds", final.delay, palette]]);
  graph(
    "past",
    "bar",
    history.map((_, i) => "#" + (history.length - i)),
    [["Average wait (s)", history.map((h) => h.avg), palette[1]]],
  );
}
