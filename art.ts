import type { Toy } from "./game.ts";
export const escapeHTML = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const svg = (body: string, cls = "", box = "0 0 32 32") =>
  `<svg aria-hidden="true" class="${cls}" viewBox="${box}" fill="none" stroke="#101010" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const pictograms: Record<string, string> = {
  bomb: '<circle cx="13" cy="19" r="10.6" stroke-width="2"/><path d="M6 17q1-4 5-5M14 7l1-2 5 1-1 3M18 5q6-6 7 3M25 5v8m-4-4h8m-7-3 6 6m-6 0 6-6" stroke-width="1.7"/>',
  sound:
    '<path fill="black" d="M2 12h6l9-8v24l-9-8H2z"/><path stroke-width="3" d="M21 11q5 5 0 10m4-15q9 10 0 20"/>',
  full: '<path stroke-width="4" d="M4 12V4h8m8 0h8v8m0 8v8h-8m-8 0H4v-8"/>',
  gear:
    '<circle cx="16" cy="16" r="10" stroke-width="7"/>' +
    Array.from(
      { length: 8 },
      (_, i) =>
        `<path d="M16 1v6" stroke-width="6" transform="rotate(${i * 45} 16 16)"/>`,
    ).join(""),
  chat: '<path d="M2 4h27v19H15l-7 6v-6H2z" stroke-width="2.6" fill="white"/><path d="M8 14h2m4 0h2m4 0h2" stroke-width="3"/>',
  restart:
    '<path d="M26 11A11 11 0 0 0 5 14m1 7a11 11 0 0 0 21-3" stroke-width="3"/><path d="M19 11h9V2zM13 21H4v9z" fill="black"/>',
  dice: '<path fill="white" stroke-width="2" d="M2 9l14-7 14 7v14l-14 7-14-7zM2 9l14 7 14-7M16 16v14"/><path stroke-width="3" d="M16 9h.1M7 15h.1m4 7h.1m10 1h.1m3-4h.1m3-5h.1"/>',
  end: '<path stroke-width="2.5" d="M8 7H2q0 11 10 11M24 7h6q0 11-10 11M16 18v7M9 29h14"/><path fill="white" stroke-width="2.5" d="M8 4h16q1 16-8 16T8 4ZM12 25h8v4h-8z"/>',
  help: '<path fill="black" d="M6 11V6h4V3h12v3h4v9h-4v3h-4v4h-6v-7h4v-3h4V8h-8v3zm6 14h6v5h-6z"/>',
  twitch:
    '<path fill="black" d="M6 2h24v19l-7 7h-6l-4 4H8v-5H2V9z"/><path fill="white" d="M8 5h19v14l-5 5h-6l-4 4v-4H8z"/><path stroke-width="3" d="M15 10v7m7-7v7"/>',
  flag: '<path fill="black" d="M15 4h2v19h5v3h5v3H5v-3h5v-3h5z"/><path fill="#f00000" stroke="none" d="M16 2v14L2 10V8z"/>',
  mine: '<path d="M16 0v32M0 16h32M5 5l22 22m0-22L5 27" stroke-width="2"/><circle fill="#111" cx="16" cy="16" r="10"/><path fill="white" d="M10 10h5v5h-5z"/>',
  avatar:
    '<path d="M5 8h3V5h6V3h9v3h4v4h2v12h-3v4h-4v3H10v-3H6v-5H3V10h2Z" fill="black"/><path d="M6 14h5v-4h6v2h7v3h2v6h-3v3h-3v2h-9v-3H8v-3H6z" fill="white"/><path d="M12 16v2m8-2v2m-6 3h4" stroke-width="2"/>',
};
export const icon = (name: string) => svg(pictograms[name], "ico " + name);
export const asset = (key: string, cls = key) =>
  `<img draggable="false" alt="" class="${cls}" src="/art/${key}.webp">`;
export const label = (s: string, cls = "") =>
  `<span class="tag ${cls}"><span>${escapeHTML(s)}</span></span>`;
// Sockets in the 362px atlas cells. Keep cloth buttons, glass lenses and
// lacquered eyes intact. Only the exposed whites follow the player.
const eyes: Record<number, number[][]> = {
  0: [
    [153, 220, 53],
    [269, 220, 44],
  ],
  1: [[265, 199, 52]],
  2: [[115, 211, 47]],
  3: [
    [129, 207, 46],
    [246, 201, 47],
  ],
  4: [
    [138, 161, 53],
    [262, 160, 51],
  ],
  5: [
    [149, 216, 43],
    [257, 223, 38],
  ],
  7: [
    [81, 112, 50],
    [288, 138, 47],
  ],
  8: [
    [127, 187, 46],
    [268, 187, 45],
  ],
  9: [
    [140, 214, 43],
    [255, 210, 43],
  ],
  11: [
    [112, 157, 45],
    [257, 155, 43],
  ],
};
function gaze(kind: number) {
  return (eyes[kind] || [])
    .map(
      ([x, y, w]) =>
        '<i class="eye" style="left:' +
        x / 3.62 +
        "%;top:" +
        y / 3.62 +
        "%;width:" +
        w / 3.62 +
        '%"></i>',
    )
    .join("");
}

export function material(kind: number) {
  if (kind >= 12 && kind < 18) return 8;
  return kind === 1 || kind === 7 ? 4 : 0;
}
export function figure(
  t: Pick<Toy, "kind" | "damage">,
  pose = "idle",
  portrait = "",
  wave = false,
) {
  const k = t.kind,
    d = t.damage,
    wood = k >= 12 && k < 18,
    cloth = k < 12;
  const head = wood
    ? "wood" + (k - 12)
    : cloth
      ? "heads" + k
      : k === 19
        ? "host"
        : "collective";
  const base = material(k);
  const limb = (cls: string, n: number) =>
    asset(
      "kit" + (k === 18 && cls === "leftLeg" ? 10 : base + n),
      cls + " part",
    );
  const active = pose === "pin" || pose === "rip";
  return `<div class="doll kind${k} injury${d} ${pose} ${wood ? "wooden" : cloth ? "cloth" : ""} ${wave ? "wave" : ""}">
 <div class="rig">
 ${d < 3 ? limb("leftLeg", 2) : ""}${d < 2 ? limb("rightLeg", 2) : ""}
 ${cloth ? asset("suit" + k, "trunk part") : limb("trunk", 0)}
 ${d >= 2 ? asset(wood ? "kit11" : "kit3", "fluff") : ""}
 ${d < 1 ? limb("rightArm", 1) : asset(wood ? "kit11" : "kit3", "loose")}
 ${d === 2 ? '<i class="crutch"></i>' : ""}
 <div class="head">${asset(head, "face")}${k < 12 && d < 5 && pose !== "fallen" ? gaze(k) : ""}${k === 19 ? `<div class="photoFace">${portrait ? '<img alt="" src="' + escapeHTML(portrait) + '">' : '<div class="localFace"></div>'}</div>` : ""}${d === 5 ? '<b class="crossEyes">× ×</b>' : ""}</div>
 ${d < 4 ? limb("leftArm", 1) : ""}
 ${active ? asset(pose, "tool") : ""}
 ${d >= 4 && pose === "idle" ? label("Я!", "plea") : ""}
 ${d === 4 && wood && pose === "idle" ? label("Исправен", "fine") : ""}
 </div></div>`;
}
