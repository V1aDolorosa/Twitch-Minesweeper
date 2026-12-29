import { random } from "./game.ts";
const fill = document.getElementById("followLight")!;
const ambient = document.getElementById("atmosphere")!;
const rand = random("atelier-lint");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

// Bake irradiance at half size once. A line of partially blocked light sources
// makes the penumbra widen with distance from the lamp / window muntins.
function rayMap(
  id: string,
  color: number[],
  width: number,
  windows: number[][],
) {
  const canvas = document.getElementById(id) as HTMLCanvasElement;
  canvas.width = 368;
  canvas.height = 355;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(canvas.width, canvas.height);
  const { data } = image;
  let p = 0;
  for (let y = 0; y < canvas.height; y++) {
    const h = y / canvas.height;
    const depth = 1 - h;
    const spread = 1 / (width + h * 0.84);
    for (let x = 0; x < canvas.width; x++) {
      const u = x / canvas.width;
      const angle = (u - 0.18 - h * 0.44) * spread;
      let power = 0;
      for (const [slit, radius, strength] of windows) {
        const d = (angle - slit) / (radius + 0.045 * h);
        power += strength * Math.exp(-d * d);
      }
      const haze =
        0.85 +
        0.1 * Math.sin(21 * u + 16 * h) +
        0.04 * Math.sin(32 * h - 47 * u);
      data[p++] = color[0];
      data[p++] = color[1];
      data[p++] = color[2];
      data[p++] = Math.min(
        218,
        power *
          depth *
          depth *
          255 *
          haze *
          Math.min(1, h * 12, u * 13, (1 - u) * 14),
      );
    }
  }
  ctx.putImageData(image, 0, 0);
}

export function lightScene() {
  rayMap("amber", [255, 161, 59], 0.22, [
    [0, 0.53, 0.16],
    [-0.32, 0.05, 0.19],
    [-0.21, 0.013, 0.24],
    [-0.04, 0.07, 0.3],
    [0.08, 0.022, 0.19],
    [0.31, 0.065, 0.24],
    [0.44, 0.014, 0.16],
  ]);
  rayMap("moon", [136, 202, 249], 0.2, [
    [0.29, 0.41, 0.11],
    [-0.06, 0.047, 0.19],
    [0.05, 0.025, 0.13],
    [0.18, 0.081, 0.27],
    [0.39, 0.015, 0.24],
    [0.53, 0.071, 0.14],
  ]);
  const dust = document.getElementById("dust")!;
  for (let i = 0; i < 27; i++) {
    const speck = document.createElement("i");
    const warm = i % 2 === 0;
    const u = rand() ** 1.7;
    const depth = rand();
    speck.style.cssText =
      "left:" +
      (warm ? 3 + u * 40 : 96 - u * 42) +
      "%;top:" +
      (rand() * 76 - 12) +
      "%;" +
      "--travel:" +
      (rand() * 145 - 87) +
      "px;--size:" +
      (1 + depth ** 4 * 5) +
      "px;" +
      "--tint:" +
      (warm ? "#ffe5ac" : "#c4efff") +
      ";animation-duration:" +
      (7 + rand() * 11 - depth * 4) +
      "s;animation-delay:-" +
      rand() * 22 +
      "s";
    dust.append(speck);
  }
  // Move the same beams between title and board without recreating them.
  const modal = document.getElementById("modal")!;
  const sync = () =>
    ambient.classList.toggle("front", modal.classList.contains("intro"));
  new MutationObserver(sync).observe(modal, {
    attributes: true,
    attributeFilter: ["class"],
  });
  sync();
}

export function follow(x: number, y: number) {
  if (reduced.matches) return;
  fill.style.transform =
    "translate3d(" + Math.round(x) + "px," + Math.round(y) + "px,0)";
}

// Limit the number of brief light sources. No per-tile writes or full-screen
// repaints during a chain reaction. The afterglow dies later than the flash.
export function flare(x: number, y: number, heavy: boolean) {
  if (reduced.matches) return;
  const host = document.getElementById("effect")!;
  const lights = host.getElementsByClassName("flare");
  if (lights.length >= 4) lights[0].remove();
  const node = document.createElement("div");
  node.className = "flare";
  node.style.left = x + "px";
  node.style.top = y + "px";
  node.style.scale = heavy ? "1" : ".58";
  host.prepend(node);
  const fire = node.animate(
    [
      { opacity: 0.3, transform: "scale(.16)" },
      { opacity: 1, transform: "scale(.87)", offset: 0.058 },
      { opacity: 0.53, transform: "scale(1)", offset: 0.16 },
      { opacity: 0.15, transform: "scale(.78)", offset: 0.54 },
      { opacity: 0, transform: "scale(.45)" },
    ],
    heavy ? 720 : 405,
  );
  fire.onfinish = fire.oncancel = () => node.remove();
}
