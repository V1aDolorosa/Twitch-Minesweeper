// Local, short lived particles: integrate drag analytically so sparks stay on
// their own trajectory even when a frame is dropped during a large reveal.
const wind = (v: number, t: number) => (v * (1 - Math.exp(-2.25 * t))) / 2.25;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let smoke: HTMLCanvasElement | undefined;
function puff() {
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 92;
  const ctx = stamp.getContext("2d")!;
  const density = ctx.createRadialGradient(46, 46, 2, 46, 46, 46);
  density.addColorStop(0, "#93877788");
  density.addColorStop(0.51, "#796e6443");
  density.addColorStop(1, "#51494300");
  ctx.fillStyle = density;
  ctx.fillRect(0, 0, 92, 92);
  return stamp;
}
export function ignite(cx: number, cy: number, full: boolean) {
  if (reduced.matches) return;
  const host = document.getElementById("effect")!;
  // Chain reactions reuse the existing short flashes instead.
  const canvas = document.createElement("canvas");
  canvas.className = "embers";
  const size = full ? 480 : 286,
    half = size / 2;
  const ratio = 0.75;
  canvas.style.width = canvas.style.height = size + "px";
  canvas.width = canvas.height = Math.round(size * ratio);
  canvas.style.left = cx - half + "px";
  canvas.style.top = cy - half + "px";
  const context = canvas.getContext("2d");
  if (!context) return;
  const ctx = context;
  smoke ??= puff();
  const sprite = smoke;
  host.append(canvas);
  const sparks = Array.from({ length: full ? 38 : 17 }, (_, i) => {
    const a = Math.random() * 2 * Math.PI;
    const v = size * (0.39 + Math.random() * 1.12);
    return {
      x: Math.cos(a) * v,
      y: Math.sin(a) * v * 0.74 - size * 0.22,
      start: Math.random() * 0.059,
      duration: (0.25 + Math.random() * 0.5) * (full ? 1 : 0.69),
      tint: ["#fff6b6", "#ffac49", "#fb6b18", "#ffdc7a"][i % 4],
    };
  });
  const start = performance.now();
  const span = full ? 1.18 : 0.79;
  ctx.scale(ratio, ratio);
  ctx.translate(half, half);
  ctx.lineCap = "round";
  function step(now: number) {
    const t = Math.max(0, (now - start) * 0.001);
    if (t >= span || !canvas.isConnected) {
      canvas.remove();
      return;
    }
    ctx.clearRect(-half, -half, size, size);
    ctx.globalCompositeOperation = "source-over";
    const f = t / span;
    for (let i = 0; i < 10; i++) {
      const s = (0.125 + 0.21 * f) * size;
      ctx.globalAlpha = (1 - f) ** 2 * 0.65;
      ctx.drawImage(
        sprite,
        -s / 2 + wind(sparks[i].x * 0.27, t) + Math.sin(i + f * 7) * s * 0.09,
        -s / 2 + wind(sparks[i].y * 0.13, t) - f * size * 0.24,
        s,
        s,
      );
    }
    ctx.globalCompositeOperation = "lighter";
    for (const p of sparks) {
      const age = t - p.start;
      if (age < 0 || age >= p.duration) continue;
      const k = 1 - age / p.duration;
      const tail = Math.max(0, age - 0.022 * k);
      ctx.globalAlpha = Math.min(1, k * 2.2);
      ctx.strokeStyle = p.tint;
      ctx.lineWidth = 0.6 + 2.35 * k;
      ctx.beginPath();
      ctx.moveTo(wind(p.x, tail), wind(p.y, tail) + tail * tail * size * 0.85);
      ctx.lineTo(wind(p.x, age), wind(p.y, age) + age * age * size * 0.85);
      ctx.stroke();
    }
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
