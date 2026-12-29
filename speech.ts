import type { Player } from "./game.ts";
export function cleanMessage(source: string) {
  const line = source
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\u200b]/g, " ")
    .replace(/\s+/gu, " ")
    .trim();
  if (!line || /^[!/.]|https?:\/\/|www\.|(.)\1{10}/iu.test(line)) return "";
  const chars = Array.from(line);
  return chars.length > 64 ? chars.slice(0, 63).join("") + "…" : line;
}
type Entry = {
  p: Player;
  id: string;
  el: HTMLElement;
  anchor?: Element;
  at: number;
  text: string;
};
type Box = { x: number; y: number; w: number; h: number };
const overlaps = (a: Box, b: Box) =>
  a.x + a.w + 4 > b.x &&
  a.x < b.x + b.w + 4 &&
  a.y + a.h + 4 > b.y &&
  a.y < b.y + b.h + 4;
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(v, max));
export class Bubbles {
  enabled = localStorage.getItem("bubbles") !== "0";
  entries: Entry[] = [];
  toggle(on: boolean) {
    this.enabled = on;
    localStorage.setItem("bubbles", on ? "1" : "0");
    if (!on) this.clear();
  }
  clear(key?: string, id?: string) {
    this.entries = this.entries.filter((a) => {
      if ((key && key !== a.p.key) || (id && id !== a.id)) return true;
      a.anchor?.classList.remove("speaking");
      a.el.remove();
      return false;
    });
  }
  post(p: Player | undefined, source: string, current?: Player, id = "") {
    if (!this.enabled || !p?.present) return false;
    const text = cleanMessage(source),
      at = performance.now();
    const previous = this.entries.find((a) => a.p === p);
    if (
      !text ||
      (previous &&
        (previous.text === text ||
          at - previous.at < (p === current ? 1000 : 3500)))
    )
      return false;
    if (
      p !== current &&
      p.ready &&
      !document.querySelector('.person[data-id="' + p.id + '"]')
    )
      return false;
    this.clear(p.key);
    if (this.entries.length >= 3) {
      if (p !== current) return false;
      this.clear(this.entries[0].p.key);
    }
    const el = document.createElement("div");
    el.className = "thought typing";
    el.dir = "auto";
    el.textContent = "•••";
    el.hidden = true;
    document.getElementById("bubbles")!.append(el);
    this.entries.push({ p, el, text, at, id });
    return true;
  }
  draw(current: Player | undefined, stage: HTMLElement, scale: number) {
    if (!this.entries.length) return;
    const now = performance.now();
    for (const a of this.entries)
      if (now - a.at > 4900 || !a.p.present) this.clear(a.p.key);
    if (!this.entries.length) return;
    const board = stage.getBoundingClientRect();
    const turned = stage.classList.contains("turned");
    const local = (r: DOMRect) =>
      turned
        ? {
            x: (r.top - board.top) / scale,
            y: (board.right - r.right) / scale,
            w: r.height / scale,
            h: r.width / scale,
          }
        : {
            x: (r.left - board.left) / scale,
            y: (r.top - board.top) / scale,
            w: r.width / scale,
            h: r.height / scale,
          };
    const positions: Box[] = [];
    // Prefer free space near the speaker. Faces are a soft constraint, clues a hard one.
    const faces = [
      ...stage.querySelectorAll(
        ".person:not(.picked) .head, .person > .tag, .old",
      ),
    ].map((node) => local(node.getBoundingClientRect()));
    const clues: Box[] = [];
    const cursor = document.querySelector<HTMLElement>("#cursor:not([hidden])");
    if (cursor) {
      for (const part of cursor.querySelectorAll(".head,.tag,.tool")) {
        const r = local(part.getBoundingClientRect());
        positions.push({ x: r.x + 5, y: r.y + 5, w: r.w - 10, h: r.h - 10 });
      }
      const tip = local(cursor.getBoundingClientRect());
      positions.push({ x: tip.x - 20, y: tip.y - 20, w: 40, h: 40 });
    }
    const items = [...this.entries].sort(
      (a, b) => Number(b.p === current) - Number(a.p === current),
    );
    for (const a of items) {
      const { p, el } = a;
      const moving = p === current;
      let anchor = moving ? document.querySelector("#cursor") : null;
      if (!anchor?.clientWidth)
        anchor = document.querySelector(
          p.state === "out"
            ? '[data-body="' + p.id + '"]'
            : '.person[data-id="' + p.id + '"]',
        );
      if (!anchor)
        anchor =
          p.state === "queued"
            ? document.querySelector("#jar")
            : p.state === "inside"
              ? document.querySelector("#cursor")
              : document.querySelector(`[data-tag="${p.id}"]`);
      const head = anchor?.querySelector(".head") ?? anchor;
      if (a.anchor !== anchor) {
        a.anchor?.classList.remove("speaking");
        a.anchor = anchor ?? undefined;
        anchor?.classList.add("speaking");
      }
      if (!head?.clientWidth) {
        el.hidden = true;
        continue;
      }
      const rect = local(head.getBoundingClientRect());
      const cx = rect.x + rect.w / 2,
        cy = rect.y + rect.h / 2;
      if (now - a.at >= 380 && el.classList.contains("typing")) {
        el.classList.remove("typing");
        el.textContent =
          (p.state === "inside" || p.state === "queued" ? p.name + " · " : "") +
          a.text;
      }
      el.classList.toggle("ghost", p.state === "out");
      el.classList.toggle("chosen", moving);
      el.hidden = false;
      const w = el.offsetWidth,
        h = el.offsetHeight;
      if (cx < 900 && !clues.length) {
        for (const cell of document.querySelectorAll(
          ".cell:not(.closed,.n0,.crater),.cell.marked",
        )) {
          const r = local(cell.getBoundingClientRect()),
            size = r.w;
          clues.push({
            x: r.x + size * 0.16,
            y: r.y + size * 0.16,
            w: size * 0.68,
            h: size * 0.68,
          });
        }
      }

      const offsets =
        moving || p.state === "out"
          ? [
              [-w / 2, -h - 63],
              [78, -h / 2],
              [-w - 78, -h / 2],
              [45, -h / 2],
              [-w - 45, -h / 2],
              [-w / 2, 44],
              [45, 37],
              [-w - 45, 37],
              [-w / 2, 88],
              [-w / 2, -h - 88],
            ]
          : [
              [-w / 2, 52],
              [-w / 2, 162],
              [-w / 2, -h - 85],
              [-w / 2, -h - 44],
            ];
      const candidates = offsets.map(([dx, dy]) => ({
        x: clamp(cx + dx, 8, 1664 - w),
        y: clamp(cy + dy, cx < 900 ? 164 : 54, 933 - h),
        w,
        h,
      }));
      for (const dy of [0, -110, 110, 220, -220])
        candidates.push({
          x: 905,
          y: clamp(cy + dy - h / 2, 63, 766 - h),
          w,
          h,
        });
      const available = candidates.filter(
        (b) =>
          ![...positions, ...clues].some((other) => overlaps(b, other)) &&
          !(
            cx > b.x - 18 &&
            cx < b.x + w + 18 &&
            cy > b.y - 18 &&
            cy < b.y + h + 18
          ),
      );
      const box =
        available.find(
          (b) =>
            Math.abs(b.x + b.w / 2 - cx) < 125 &&
            !faces.some((r) => overlaps(r, b)),
        ) ??
        available.find((b) => Math.abs(b.x + b.w / 2 - cx) < 100) ??
        available.find((b) => !faces.some((r) => overlaps(r, b))) ??
        available[0];
      if (!box) {
        el.hidden = true;
        continue;
      }
      positions.push(box);
      el.style.left = box.x + "px";
      el.style.top = box.y + "px";
      const dx = clamp(cx - box.x, 14, w - 14),
        dy = clamp(cy - box.y, 9, h - 9);
      const angle = Math.atan2(cy - box.y - dy, cx - box.x - dx);
      el.style.setProperty("--tailX", dx + Math.cos(angle) * 16 + "px");
      el.style.setProperty("--tailY", dy + Math.sin(angle) * 16 + "px");
      el.style.setProperty("--dotX", dx + Math.cos(angle) * 30 + "px");
      el.style.setProperty("--dotY", dy + Math.sin(angle) * 30 + "px");
      if (
        Math.hypot(cx - box.x - dx, cy - box.y - dy) > 92 &&
        !["inside", "queued"].includes(p.state)
      )
        el.dataset.who = p.name;
      else delete el.dataset.who;
      el.style.opacity = String(Math.min(1, (4900 - now + a.at) / 330));
    }
  }
}
