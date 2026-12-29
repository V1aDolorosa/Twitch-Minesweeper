export const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x));
export const rad = Math.PI / 180;

// Exact solution of a damped spring. A missed frame must not change the strength
// of the rebound. Frequencies are in radians per second, damping in (0,1).
export class Spring {
  value = 0;
  speed = 0;
  reset(value = 0) {
    this.value = value;
    this.speed = 0;
  }
  step(goal: number, dt: number, w: number, z = 0.69) {
    const x = this.value - goal,
      d = w * z,
      k = w * Math.sqrt(1 - z * z);
    const c = Math.cos(k * dt),
      s = Math.sin(k * dt) / k,
      decay = Math.exp(-d * dt);
    const next = decay * (x * c + (this.speed + d * x) * s);
    this.speed = decay * (this.speed * c - (x * w * w + d * this.speed) * s);
    this.value = goal + next;
    return this.value;
  }
}

// Local coordinates are relative to the tool point, with y down the screen.
// The hand lies at the intersection of two circles, centred on shoulder and tip.
// Choose the outside grip and allow the rag arm to stretch near full extension.
export function grip(x: number, y: number, side: number) {
  const distance = Math.max(1, Math.hypot(x, y));
  const radius = clamp(distance - 43, 48, 66);
  const angle =
    Math.atan2(x, -y) -
    side *
      Math.acos(
        clamp(
          (distance * distance + radius * radius - 42 * 42) /
            (2 * radius * distance),
          -0.999,
          0.999,
        ),
      );
  const dx = radius * Math.sin(angle) - x,
    dy = -radius * Math.cos(angle) - y;
  return {
    tool: angle / rad,
    arm: Math.atan2(-dx, dy) / rad,
    length: Math.hypot(dx, dy),
  };
}

// Score the full silhouette in stage coordinates, including the swinging tag.
// Only switch sides if the alternative is unambiguously clearer.
export type Clue = { x: number; y: number; radius: number };
export function placement(
  px: number,
  py: number,
  clues: Clue[],
  wasLeft = false,
) {
  function cost(side: number, zoom: number) {
    const cx = px + side * 78 * zoom;
    let value = cx < 80 * zoom ? 80 : 0;
    for (const c of clues) {
      const x = Math.abs(c.x - cx) - c.radius;
      const y = c.y - py;
      if (
        x < 58 * zoom &&
        y > -159 * zoom - c.radius &&
        y < -43 * zoom + c.radius
      )
        value += 3;
      else if (
        x < 78 * zoom &&
        y > -48 * zoom - c.radius &&
        y < 51 * zoom + c.radius
      )
        value += 2;
      else if (
        Math.abs(px - c.x) < c.radius + 18 * zoom &&
        y < -6 &&
        y > -94 * zoom
      )
        value++;
    }
    return value;
  }
  const current = wasLeft ? -1 : 1;
  const left = cost(-1, 1),
    right = cost(1, 1);
  let side = left === right ? current : left < right ? -1 : 1;
  if (!Math.min(left, right))
    return { left: side < 0, small: false, overlap: false };
  const l = cost(-1, 0.71),
    r = cost(1, 0.71);
  if (Math.min(l, r) < Math.min(left, right) && l !== r) side = l < r ? -1 : 1;
  return { left: side < 0, small: true, overlap: (side === 1 ? r : l) > 0 };
}
