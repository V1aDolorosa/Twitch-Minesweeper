import { ignite } from "./embers.ts";
import { flare } from "./light.ts";
import { settle } from "./mannerisms.ts";
import { asset, material as kitFor } from "./art.ts";
import type { Toy } from "./game.ts";

const effects = document.getElementById("effect")!;
const rand = (a: number, b: number) => a + (b - a) * Math.random();
const xy = (x: number, y: number) => "translate(" + x + "px," + y + "px)";
const ease = "cubic-bezier(.22,.72,.26,1)";
export function point(i: number, n: number) {
  return [
    116 + (((i % n) + 0.5) * 754) / n,
    163 + ((Math.floor(i / n) + 0.5) * 690) / n,
  ];
}
function floatAt(cls: string, x: number, y: number, html = "") {
  const item = document.createElement("div");
  item.className = cls;
  item.style.left = x + "px";
  item.style.top = y + "px";
  item.innerHTML = html;
  effects.append(item);
  return item;
}
function fly(node: HTMLElement, keys: Keyframe[], duration: number, delay = 0) {
  const a = node.animate(keys, { duration, delay, fill: "both" });
  a.onfinish = a.oncancel = () => node.remove();
}
function scatter(
  x: number,
  y: number,
  src: string,
  angle: number,
  force: number,
  size: number,
  kind?: number,
) {
  const item = floatAt("fragment", x, y, src ? asset(src) : "");
  item.style.width = size + "px";
  if (kind !== undefined) {
    item.classList.add("kind" + kind);
    item.querySelector("img")?.classList.add("part");
  }
  if (!src) item.classList.add("fibre");
  const vx = Math.cos(angle) * force,
    vy = Math.sin(angle) * force - 260;
  const spin = rand(-520, 520),
    gravity = rand(1240, 1570),
    end = rand(66, 190);
  const hit = (Math.sqrt(vy * vy + 2 * gravity * end) - vy) / gravity,
    duration = hit + 0.26;
  // Free fall, then a small rebound off the table. Bake the arc once so
  // a dense chain reaction doesn't need a JavaScript loop on every frame.
  const keys = Array.from({ length: 17 }, (_, j) => {
    const t = (duration * j) / 16,
      dt = Math.max(0, t - hit);
    const dist = t - 0.5 * dt;
    const h =
      t < hit ? vy * t + (gravity * t * t) / 2 : end - 174 * dt + 680 * dt * dt;
    return {
      transform: xy(vx * dist, h) + " rotate(" + spin * t + "deg)",
      opacity: Math.min(1, (duration - t) * 4.6),
    };
  });
  fly(item, keys, duration * 1000, rand(0, 40));
}

export function burst(x: number, y: number, material = "kit3", count = 9) {
  const node = floatAt("impact", x, y, "<i></i><b></b>");
  const power = count > 9 ? 1 : 0.54;
  node.style.setProperty("--power", String(power));
  setTimeout(() => node.remove(), 510);
  for (let i = 0; i < count; i++) {
    const key = i % 4 === 0 ? "kit7" : i % 3 === 0 ? "" : material;
    scatter(
      x,
      y,
      key,
      ((i + Math.random()) * Math.PI * 2) / count,
      rand(115, 405) * power,
      rand(17, 37),
    );
  }
}

export function soulFlight(from: number[], to: number[], joining = false) {
  const item = floatAt("soulFlight", from[0], from[1], asset("soul"));
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    bend = Math.sign(dx || 1) * 61;
  fly(
    item,
    [
      { opacity: 0, transform: "scale(.2)" },
      {
        opacity: 1,
        transform: xy(-bend, -68) + " rotate(-20deg)",
        offset: 0.23,
        easing: "ease-in-out",
      },
      {
        opacity: 1,
        transform: xy(dx * 0.64 + bend, dy * 0.56 - 86) + " rotate(24deg)",
        offset: 0.67,
        easing: "ease-in",
      },
      {
        opacity: 0,
        transform:
          xy(dx, dy) + " rotate(-12deg) scale(" + (joining ? 0.16 : 0.68) + ")",
      },
    ],
    joining ? 650 : 1150,
  );
}

export function explode(
  x: number,
  y: number,
  kind?: number,
  before = 0,
  after = 0,
  heavy = true,
) {
  flare(x, y, kind !== undefined && heavy);
  if (kind !== undefined) ignite(x, y, heavy);
  const material = kitFor(kind ?? 0);
  burst(
    x,
    y,
    material === 8 ? "kit11" : "kit3",
    kind === undefined ? 5 : heavy ? 15 : 8,
  );
  if (kind !== undefined) {
    for (let i = before; i < Math.min(4, after); i++) {
      const dir = i === 0 || i === 1 ? 1 : -1;
      scatter(
        x,
        y,
        "kit" + (material + (i === 0 || i === 3 ? 1 : 2)),
        dir === 1 ? -0.49 : Math.PI + 0.47,
        rand(196, 294),
        49,
        kind,
      );
    }
  }
  if (heavy && kind !== undefined) {
    const grid = document.getElementById("grid")!;
    const n = Math.sqrt(grid.children.length),
      i =
        Math.floor(((x - 116) * n) / 754) +
        n * Math.floor(((y - 163) * n) / 690);
    for (const dir of [-n, n, -1, 1]) {
      const cell = grid.children[i + dir];
      if (
        cell &&
        (Math.abs(dir) > 1 || Math.floor((i + dir) / n) === Math.floor(i / n))
      ) {
        const force = Math.sign(dir) * 4,
          dx = Math.abs(dir) === 1 ? force : 0,
          dy = dx ? 0 : force;
        cell.animate(
          [
            xy(0, 0),
            xy(dx, dy),
            xy(-dx * 0.6, -dy * 0.6),
            xy(dx * 0.21, dy * 0.21),
            xy(0, 0),
          ].map((transform) => ({ transform })),
          { duration: 248, easing: "ease-out" },
        );
      }
    }
  }
}

export function land(
  b: Element,
  start: { x: number; y: number; angle: number },
  center: number[],
  unit: number,
) {
  const body = Array.from(b.querySelectorAll<HTMLElement>(".body .doll")).at(
    -1,
  );
  if (!body) return;
  // Parent lies at 60 degrees. Convert the cursor's endpoint to that local frame.
  const theta = Math.PI / 3,
    cs = Math.cos(theta),
    sn = Math.sin(theta);
  const local = (x: number, y: number) => xy(cs * x + sn * y, -sn * x + cs * y);
  const dx = start.x - center[0],
    dy = start.y - center[1] + unit * 0.17;
  const scale = Math.min(2.4, 170 / (unit * 1.54));
  body.animate(
    [
      {
        transform:
          local(dx, dy) +
          " rotate(" +
          (start.angle - 60) +
          "deg) scale(" +
          scale +
          ")",
        easing: "cubic-bezier(.16,.8,.3,1)",
      },
      {
        transform:
          local(dx * 0.56, -119) + " rotate(-98deg) scale(" + scale * 1.1 + ")",
        offset: 0.32,
        easing: "cubic-bezier(.41,0,.9,.55)",
      },
      {
        transform: local(2, 7) + " rotate(11deg)",
        offset: 0.69,
        easing: "ease-out",
      },
      {
        transform: local(-4, -13) + " rotate(-7deg)",
        offset: 0.82,
        easing: "ease-in",
      },
      { transform: "none" },
    ],
    590,
  );
  b.querySelector(".old.withbody:last-of-type")?.animate(
    [
      { opacity: 0, transform: "translate(12px,-64px) rotate(-38deg)" },
      { opacity: 1, transform: "translate(0,4px) rotate(9deg)", offset: 0.72 },
      { transform: "none" },
    ],
    { duration: 365, delay: 215, fill: "backwards" },
  );
  soulFlight(center, [center[0] - 42, center[1] - 310]);
}
export function peel(b: HTMLElement, delay: number, dir: number) {
  const flap = document.createElement("i");
  flap.className = "flap";
  flap.style.setProperty("--hinge", dir < 0 ? "0%" : "100%");
  b.append(flap);
  fly(
    flap,
    [
      { transform: "perspective(270px) rotateY(0)", easing: "ease-in" },
      {
        transform:
          "perspective(270px) rotateY(" + -dir * 42 + "deg) rotateX(9deg)",
        offset: 0.43,
        opacity: 1,
      },
      {
        transform:
          "perspective(270px) rotateY(" + -dir * 104 + "deg) rotateX(17deg)",
        opacity: 0,
      },
    ],
    188,
    delay,
  );
  b.querySelector("strong,em")?.animate(
    [
      { transform: "translateY(6px) scale(.8)", opacity: 0 },
      { transform: "translateY(-2px) scale(1.09)", opacity: 1, offset: 0.68 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 178, delay: delay + 84, fill: "backwards" },
  );
}
export function threadCut(x: number, y: number) {
  const node = floatAt(
    "unravel",
    x,
    y,
    `<svg viewBox="0 0 150 90"><path d="M4 68 Q33 85 37 46 T70 41 Q77 76 47 58 T86 42 Q125 43 138 5" pathLength="1"/></svg>`,
  );
  setTimeout(() => node.remove(), 533);
  for (let i = 0; i < 5; i++) {
    const s = floatAt("lint", x, y);
    fly(
      s,
      [
        { transform: "scale(.6)" },
        {
          transform: xy(rand(-42, 40), rand(-44, -25)) + " rotate(180deg)",
          offset: 0.6,
        },
        { transform: xy(rand(-46, 46), 3) + " rotate(250deg)", opacity: 0 },
      ],
      rand(310, 510),
    );
  }
}
export function liftPin(cell: Element) {
  const mark = cell.querySelector<HTMLElement>(".marker");
  mark?.animate(
    [
      { transform: "translateY(0)" },
      { transform: "translateY(6%)", offset: 0.2 },
      { transform: "translateY(-76%) rotate(18deg)", opacity: 0 },
    ],
    { duration: 175, fill: "forwards", easing: "ease-in" },
  );
}
export function react(
  action: "shock" | "relief" | "win" | "look",
  who?: number,
) {
  const persons = document.querySelectorAll<HTMLElement>(
    ".person:not(.vacant)",
  );
  const target = Array.from(persons).find((b) => Number(b.dataset.id) === who);
  for (const node of persons) {
    if (node === target) continue;
    if (action !== "relief") settle(node);
    const distance = target
      ? Math.abs(node.offsetLeft - target.offsetLeft)
      : node.offsetLeft - 900;
    const delay = Math.max(0, distance * 0.21) + rand(0, 52);
    const animate = (key: string, poses: string[], duration: number) => {
      node.querySelector(key)?.animate(
        poses.map((transform) => ({ transform, easing: "ease-in-out" })),
        { delay, duration },
      );
    };
    if (action === "look" && target) {
      const dir = target.offsetLeft > node.offsetLeft ? 1 : -1;
      const pose =
        xy(9 * dir, (target.offsetTop - node.offsetTop) * 0.019) +
        " rotate(" +
        dir * 13 +
        "deg)";
      animate(".head", ["none", pose, pose, pose, "none"], 1120);
    } else if (action === "shock") {
      const angle = rand(8, 24);
      animate(
        ".rig",
        [
          "none",
          "translate(6px,10px) rotate(" + angle * 0.39 + "deg)",
          "translate(3px,5px)",
          "none",
        ],
        490,
      );
      animate(
        ".head",
        [
          "none",
          "rotate(" + angle + "deg) translateY(7px)",
          "rotate(-6deg)",
          "none",
        ],
        575,
      );
      animate(
        ".leftArm",
        ["none", "rotate(115deg)", "rotate(94deg)", "none"],
        560,
      );
      animate(
        ".rightArm",
        ["none", "rotate(-131deg)", "rotate(-106deg)", "none"],
        620,
      );
    } else if (action === "win") {
      animate(
        ".rig",
        [
          "none",
          xy(0, 7),
          xy(0, -28) + " rotate(-7deg)",
          xy(0, 3),
          xy(0, -14) + " rotate(9deg)",
          "none",
        ],
        850,
      );
      animate(
        ".leftArm",
        ["none", "rotate(124deg)", "rotate(98deg)", "rotate(116deg)", "none"],
        970,
      );
      animate(
        ".rightArm",
        [
          "none",
          "rotate(-116deg)",
          "rotate(-89deg)",
          "rotate(-128deg)",
          "none",
        ],
        970,
      );
    } else if (action === "relief" && Math.random() < 0.48) {
      animate(
        ".head",
        ["none", "rotate(-9deg) translateY(-3px)", "rotate(3deg)", "none"],
        480,
      );
    }
  }
}
export function welcome(node: HTMLElement, t: Toy) {
  const arm = t.damage >= 4 ? ".head" : ".leftArm";
  node
    .querySelector(arm)
    ?.animate(
      [
        { transform: "rotate(0deg)" },
        { transform: "rotate(" + (t.damage >= 4 ? 15 : 92) + "deg)" },
        { transform: "none" },
      ],
      { duration: 580, delay: 120, easing: ease },
    );
  node
    .querySelector(".doll")
    ?.animate(
      [
        { opacity: 0, transform: xy(-20, -85) + " rotate(-18deg)" },
        { opacity: 1, transform: xy(0, 7) + " rotate(7deg)", offset: 0.57 },
        { transform: xy(0, -11) + " rotate(-4deg)", offset: 0.79 },
        { transform: "none" },
      ],
      { duration: 530 },
    );
}
