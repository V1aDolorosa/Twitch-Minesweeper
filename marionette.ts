import { Spring, clamp, grip, rad } from "./kinematics.ts";
import { asset, figure, label } from "./art.ts";
import type { Player } from "./game.ts";

const cursor = document.getElementById("cursor")!;
const px = (v: number) => v.toFixed(2) + "px";
const move = (x: number, y: number) =>
  "translate3d(" + px(x) + "," + px(y) + ",0)";
const spin = (a: number) => "rotate(" + a.toFixed(2) + "deg)";
const smooth = (p: number) => p * p * (3 - 2 * p);
const x = new Spring(),
  y = new Spring(),
  torso = new Spring(),
  neck = new Spring(),
  pendulum = new Spring(),
  anchor = new Spring(),
  freeFoot = new Spring(),
  ticket = new Spring();
let weight = 1;
let targetX = 0,
  targetY = 0,
  side = 1,
  lastFrame = 0,
  request = 0,
  player: Player | undefined;
let pose = "",
  wood = false,
  pin = false;
let hit: { at: number; remove: boolean } | undefined;
let parts: ReturnType<typeof mount>;
const thread = `<svg class="string" width="1" height="1" aria-hidden="true">
 <path stroke="#390707" stroke-width="7"/><path stroke="currentColor" stroke-width="5"/><path stroke="#ffb08a" stroke-width="2" stroke-dasharray="2 7"/></svg>`;

function mount(p: Player, photo: string) {
  cursor.innerHTML =
    thread +
    '<div class="sling">' +
    figure(p.toy!, "carry", photo) +
    asset(pin ? "pin" : "rip", "tool") +
    label(p.name) +
    "</div>";
  const get = (css: string) => cursor.querySelector<HTMLElement>(css)!;
  return {
    doll: get(".doll"),
    head: get(".head"),
    arm: get(".leftArm"),
    other: get(".rightArm"),
    leg: get(".leftLeg"),
    foot: get(".rightLeg"),
    tool: get(".tool"),
    tag: get(".tag"),
    lines: cursor.querySelectorAll("path"),
  };
}

function shelfPose() {
  if (!player) return;
  const seat = document.querySelector<HTMLElement>(
    '.person[data-id="' + player.id + '"]',
  );
  if (!seat) return;
  return [seat.offsetLeft + seat.offsetWidth / 2, seat.offsetTop + 94];
}
function wake() {
  if (request) return;
  lastFrame = performance.now();
  request = requestAnimationFrame(frame);
}
export function carry(
  p: Player,
  photo: string,
  usePin: boolean,
  tx: number,
  ty: number,
  left: boolean,
) {
  const pickup = cursor.hidden || player !== p;
  player = p;
  targetX = tx;
  targetY = ty;
  side = left ? -1 : 1;
  const signature = [p.id, p.toy!.kind, p.damage, photo].join("/");
  const changed = pin !== usePin;
  pin = usePin;
  if (pose !== signature) {
    pose = signature;
    wood = p.toy!.wood;
    // A bell, pocket watch or brass mask has more inertia than a bat wing.
    weight =
      [1, 0.92, 0.86, 0.89, 1.18, 0.95, 1.11, 1.13, 1, 0.8, 1.16, 0.91][
        p.toy!.kind
      ] ?? (wood ? 1.23 : 1);
    parts = mount(p, photo);
  } else if (changed) {
    parts.tool.setAttribute("src", "/art/" + (pin ? "pin" : "rip") + ".webp");
    parts.tool.animate(
      [
        { opacity: 0.35, scale: ".8" },
        { opacity: 1, scale: "1" },
      ],
      110,
    );
  }
  if (pickup) {
    document
      .querySelector(".picked .doll")
      ?.getAnimations()
      .forEach((a) => {
        if (a.id === "put-back") a.cancel();
      });
    const src = shelfPose();
    x.reset(src?.[0] ?? tx + side * 65);
    y.reset(src?.[1] ?? ty - 70);
    anchor.reset(x.value);
    neck.reset();
    pendulum.reset();
    freeFoot.reset();
    ticket.reset();
    torso.reset(-7);
    cursor.hidden = false;
    cursor.style.transform = move(tx, ty);
    draw(0, performance.now());
  }
  wake();
}
export function release(putBack = true) {
  if (cursor.hidden) return;
  const seat = putBack && shelfPose();
  if (seat) {
    const home = document.querySelector<HTMLElement>(".picked .doll");
    home?.animate(
      [
        {
          transform:
            move(x.value - seat[0], y.value - seat[1]) + spin(torso.value),
          opacity: 0.94,
        },
        { transform: move(0, -14) + spin(-9), offset: 0.6 },
        { transform: move(0, 6) + spin(4), offset: 0.79 },
        { transform: "none", opacity: 1 },
      ],
      { id: "put-back", duration: 365, easing: "cubic-bezier(.22,.65,.34,1)" },
    );
  }
  cursor.hidden = true;
  player = undefined;
  hit = undefined;
  cancelAnimationFrame(request);
  request = 0;
}
export function strike(remove: boolean) {
  hit = { at: performance.now(), remove };
  wake();
}
export function followThrough(blast: boolean) {
  hit = undefined;
  if (cursor.hidden) return;
  y.speed -= blast ? 930 : 350;
  torso.speed += side * (blast ? 530 : 145);
  pendulum.speed -= side * (blast ? 690 : 270);
  neck.speed -= side * (blast ? 410 : 145);
  wake();
}
export function location() {
  const factor = cursor.classList.contains("compact") ? 0.71 : 1;
  return {
    x: targetX + (x.value - targetX) * factor,
    y: targetY + (y.value - targetY) * factor,
    angle: torso.value,
  };
}

function frame(now: number) {
  request = 0;
  if (cursor.hidden) return;
  const dt = clamp((now - lastFrame) / 1000, 0, 0.08);
  lastFrame = now;
  draw(dt, now);
  if (
    hit ||
    [x, y, anchor, torso, neck, pendulum, freeFoot, ticket].some(
      (s) => Math.abs(s.speed) > 0.22,
    ) ||
    Math.abs(x.value - (targetX + side * 78)) > 0.1 ||
    Math.abs(y.value - (targetY - 61)) > 0.1
  )
    request = requestAnimationFrame(frame);
}

function draw(dt: number, now: number) {
  // The point stays on the mouse. The body changes sides in an arc and the
  // little weight at the free end of each limb catches up at a different rate.
  const phase = hit ? clamp((now - hit.at) / 175, 0, 1) : 0;
  // Cock the wrist slowly, then drive the tool down in the last third.
  const gather =
    phase < 0.61 ? smooth(phase / 0.61) : 1 - ((phase - 0.61) / 0.39) ** 2;
  const pull = hit?.remove ? smooth(phase) : 0;
  const wind = (pin ? 23 : 14) * gather + 34 * pull;
  const stiffness = hit ? 54 : 35;
  const bx = x.step(targetX + side * 78, dt, stiffness, 0.86);
  const across = clamp((bx - targetX) / 78, -1, 1);
  const by = y.step(
    targetY - 61 - (1 - across * across) * 29,
    dt,
    stiffness / Math.sqrt(weight),
    0.85,
  );
  const speed = clamp(x.speed * 0.007, -24, 24);
  const tilt =
    torso.step(speed, dt, wood ? 23 : 18 / weight, wood ? 0.76 : 0.54) +
    side * gather * (pin ? 11 : -9);
  const nod = neck.step(
    -tilt * 0.75 + clamp(y.speed * 0.006, -12, 12),
    dt,
    20 / weight,
    0.51,
  );
  const lag = pendulum.step(
    speed * 1.8 - tilt * 0.46,
    dt,
    wood ? 20 : 14,
    0.45,
  );
  const kick = freeFoot.step(
    lag * 0.68 + speed * 0.4 - y.speed * 0.004,
    dt,
    24 / weight,
    0.53,
  );
  const swing = ticket.step(lag * 0.23 - tilt * 0.16, dt, 19, 0.58);
  const dx = bx - targetX,
    dy = by - targetY - wind;
  const hx = clamp(dx / 68, -1, 1);
  const a = tilt * rad,
    cs = Math.cos(a),
    sn = Math.sin(a);
  const joint = -hx * 28;
  const ax = dx + joint * cs,
    ay = dy + joint * sn;
  // During pick-up and fast sweeps, keep hold of the tool until it can reach.
  const reach = Math.max(0, 1 - 106 / Math.max(1, Math.hypot(ax, ay + wind)));
  let tipX = ax * reach,
    tipY = (ay + wind) * reach - wind;
  const arm = parts.arm;
  let angle: number;
  if (arm) {
    const hand = grip(ax - tipX, ay - tipY, Math.sign(hx) || side);
    angle = hand.tool;
    arm.style.transform =
      move(joint, 0) +
      spin(hand.arm - tilt) +
      " scaleY(" +
      hand.length / 42 +
      ")";
  } else {
    const mx = dx + 21 * sn,
      my = dy - 21 * cs;
    angle = Math.atan2(mx - tipX, -(my - tipY)) / rad;
  }
  cursor.style.transform = move(targetX, targetY);
  parts.doll.style.transform = move(dx, dy) + spin(tilt);
  parts.head.style.translate =
    "0 " + px(gather * -3 + clamp(-y.speed * 0.002, -3, 4));
  parts.head.style.rotate =
    (nod - 7 * hx + gather * hx * 13).toFixed(2) + "deg";
  if (parts.other)
    parts.other.style.transform = move(-joint, 0) + spin(-19 * hx + lag * 0.9);
  if (parts.leg) parts.leg.style.transform = spin(lag * 0.75 + gather * 12);
  if (parts.foot) parts.foot.style.transform = spin(kick - gather * 17);
  parts.tool.style.transform = move(tipX, tipY) + spin(angle);
  parts.tag.style.transform = move(dx - swing * 0.42, dy + 69) + spin(swing);
  const sx = dx + 65 * sn,
    sy = dy - 65 * cs,
    tx = anchor.step(bx, dt, 11, 0.67) - targetX;
  const path =
    "M" +
    tx.toFixed(1) +
    " -1450 Q " +
    (tx - lag * 2).toFixed(1) +
    " " +
    (sy - 130).toFixed(1) +
    " " +
    sx.toFixed(1) +
    " " +
    sy.toFixed(1);
  for (const line of parts.lines) line.setAttribute("d", path);
}
