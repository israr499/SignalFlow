import { phase, roads } from "./model.js";
const tau = 2 * Math.PI,
  colors = [
    "#e5edf9",
    "#478ffc",
    "#f05258",
    "#b3c3d5",
    "#ffb637",
    "#62cacc",
    "#9b87ff",
    "#e9f3ff",
    "#6795be",
  ];
let ctx, base, seed;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function box(x, y, w, h, r, color, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
function disc(x, y, r, c) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fillStyle = c;
  ctx.fill();
}
function glow(x, y, r, c) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, c);
  g.addColorStop(1, c.slice(0, 7) + "00");
  disc(x, y, r, g);
}
function tree(x, y, r) {
  disc(x + 3, y + 4, r + 1, "#030e19aa");
  disc(x, y, r, "#0a262c");
  for (let j = 0; j < 32; j++) {
    const a = rand() * tau,
      d = rand() * r * 0.82;
    disc(
      x + d * Math.cos(a),
      y + d * Math.sin(a),
      r * (0.14 + rand() * 0.3),
      ["#103c39", "#16463e", "#1b574b", "#133835", "#236052"][j % 5],
    );
  }
  glow(x - 3, y - 4, r, "#54947755");
}
function roof(x, y, w, h) {
  box(x + 6, y + 9, w, h, 3, "#050d19aa");
  box(x, y, w, h, 2, "#25364c", "#41536a");
  box(x + 4, y + 4, w - 8, h - 8, 1, "#182738", "#0f1b2c");
  for (let i = 8; i < w - 6; i += 10) {
    box(x + i, y - 1, 6, 1.8, 0, rand() < 0.33 ? "#cfaf75" : "#3f5a75");
    if (rand() < 0.3) glow(x + i + 3, y, 11, "#ffc57733");
  }
  for (let i = 10; i < h - 19; i += 25) {
    box(x + 10, y + i, 22, 18, 1, "#293a4d", "#354659");
    for (let z = 0; z < 2; z++) disc(x + 16 + 10 * z, y + i + 9, 4, "#101e30");
  }
  box(x + w - 27, y + 12, 15, h * 0.4, 1, "#26374a");
}
function scenery(canvas, w, h) {
  seed = 127;
  base = document.createElement("canvas");
  base.width = canvas.width;
  base.height = canvas.height;
  ctx = base.getContext("2d");
  ctx.setTransform(
    canvas.width / w,
    0,
    0,
    canvas.height / h,
    canvas.width / 2,
    canvas.height / 2,
  );
  box(-w, -h, w * 2, h * 2, 0, "#293544");
  for (let i = 0; i < 25000; i++)
    box(
      (rand() - 0.5) * w,
      (rand() - 0.5) * h,
      1,
      1,
      0,
      i % 2 ? "#a3bac314" : "#09101722",
    );
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    box(80, 80, 700, 700, 35, "#586775", "#86909b");
    box(83, 83, 700, 700, 32, "#364555");
    for (let j = 115; j < 600; j += 18) {
      box(j, 83, 0.7, 19, 0, "#253344");
      box(83, j, 19, 0.7, 0, "#253344");
    }
    box(102, 102, 700, 700, 21, "#101f2d", "#556273");
    for (let j = 145; j < 550; j += 130) {
      roof(j, 145, 96 + rand() * 21, 67 + rand() * 27);
      roof(j, 255, 105, 130);
    }
    for (let j = 121; j < 560; j += 32) {
      tree(j + rand() * 6, 119 + rand() * 6, 11 + rand() * 6);
      if (j > 140) tree(120 + rand() * 5, j, 11 + rand() * 6);
    }
    for (let j = 174; j < 550; j += 117) {
      for (let m = 0; m < 2; m++) {
        const x = m ? 88 : j,
          y = m ? j : 88;
        glow(x, y, 48, "#ffd4912b");
        glow(x, y, 16, "#ffcf8b8c");
        disc(x, y, 2, "#ffdf9c");
      }
    }
    // Edge lines, double yellow center line, lane separators and crosswalk.
    for (let side of [-1, 1]) {
      box(side * 75, 111, 1.6, 600, 0, "#97a4b5");
      box(side * 2 - 0.8, 127, 1.6, 600, 0, "#efbb54");
      for (let j = 135; j < 600; j += 28)
        box(side * 39 - 1, j, 2, 14, 0, "#a1afbe");
      for (let j = 0; j < 2; j++) {
        ctx.save();
        ctx.translate(side * (21 + j * 36), 166);
        ctx.rotate(side < 0 ? Math.PI : 0);
        ctx.fillStyle = "#aab5c1";
        ctx.fill(new Path2D("M0 -12 L6 -2 H2 V11 H-2 V-2 H-6 Z"));
        ctx.restore();
      }
    }
    for (let j = -70; j < 72; j += 10) box(j, 90, 6, 19, 0.5, "#c8d2dcba");
    box(4, 117, 71, 3, 0, "#d6dfe9");
    for (let j = -65; j < 72; j += 15) box(j, 77, 7, 1, 0, "#bccbdb66");
    ctx.restore();
  }
}
function car(x, y, id) {
  const color = colors[id % colors.length],
    h = id % 5 ? 34 : 39;
  ctx.save();
  ctx.translate(x, y);
  box(-10, -h / 2 + 2, 21, h + 1, 6, "#070e19ae");
  box(-9, -h / 2, 18, h, 5, color, "#111d2e");
  box(-8, -11, 16, 22, 3, "#122134");
  box(-6, -10, 12, 3, 1, "#364b63");
  box(-6.5, -5, 13, 12, 2, color);
  box(-6, -5, 12, 1, 1, "#ffffff66");
  for (let s of [-1, 1]) {
    glow(6 * s, -h / 2 - 4, 14, "#cbecff44");
    box(6 * s - 2, -h / 2, 4, 2, 1, "#f2fdff");
    box(6 * s - 2, h / 2 - 2.5, 4, 2.5, 1, "#ff4039");
    glow(6 * s, h / 2, 7, "#ff362c88");
  }
  ctx.restore();
}
function signal(x, y, light) {
  box(x - 32, y - 13, 64, 26, 8, "#080e18", "#617184");
  ["red", "amber", "green"].forEach((name, j) => {
    let a = x - 19 + j * 19,
      c = ["#ff494f", "#ffbd37", "#2cff9c"][j];
    disc(a, y, 7.3, name === light ? c : "#283241");
    if (name === light) {
      glow(a, y, 24, c + "99");
      disc(a - 1, y - 1, 4, "#ffffff30");
    }
  });
}
export function draw(canvas, run, t) {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  const scale = Math.min(width / 445, height / 470),
    w = width / scale,
    h = height / scale,
    dpr = Math.min(2, devicePixelRatio);
  if (
    !base ||
    canvas.width !== Math.round(width * dpr) ||
    canvas.height !== Math.round(height * dpr)
  ) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    scenery(canvas, w, h);
  }
  ctx = canvas.getContext("2d");
  ctx.resetTransform();
  ctx.drawImage(base, 0, 0);
  ctx.setTransform(
    scale * dpr,
    0,
    0,
    scale * dpr,
    canvas.width / 2,
    canvas.height / 2,
  );
  const p = phase(run.c, run.g, t);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(Math.PI + (i * Math.PI) / 2);
    for (let l = 0; l < 2; l++) {
      const lane = run.lanes[i * 2 + l].cars;
      let ahead = -Infinity;
      for (const v of lane) {
        if (v.in > t) break;
        const age = t - (v.out ?? Infinity);
        if (age > 6) continue;
        // Accelerate away from the stop bar. Following cars maintain clearance.
        const y =
          age >= 0
            ? 139 - (age < 1 ? 90 * age * age : 180 * (age - 0.5))
            : Math.max(139, ahead + 46);
        const approach = v.in ? Math.max(0, 1 - (t - v.in) / 0.6) * 90 : 0;
        ahead = y + approach;
        if (ahead < Math.max(w, h) / 2 + 30)
          car(
            21 + 36 * l,
            ahead,
            Math.floor(Math.abs(Math.sin(v.id * 127 + i * 37 + 1)) * 1753),
          );
        else break;
      }
    }
    ctx.restore();
  }
  const lights = [
    [-126, -98],
    [126, -98],
    [126, 98],
    [-126, 98],
  ];
  lights.forEach(([x, y], i) =>
    signal(x, y, p.axis === i % 2 ? p.light : "red"),
  );
  const compact = width < 500;
  const positions = [
    [0, -h / 2 + 23],
    [w / 2 - (compact ? 25 : 49), 0],
    [0, h / 2 - 23],
    [-w / 2 + (compact ? 25 : 49), 0],
  ];
  positions.forEach(([x, y], i) => {
    const label = compact ? roads[i][0] : roads[i] + " Rd",
      bw = compact ? 32 : 78;
    box(x - bw / 2, y - 14, bw, 28, 7, "#0b1425ed", "#4f6179");
    ctx.fillStyle = "#f1f6ff";
    ctx.font = "600 14px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x, y + 5);
  });
}
