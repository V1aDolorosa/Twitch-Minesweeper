import type { Player } from "./game.ts";
export const escapeHTML = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const svg = (body: string, cls = "", box = "0 0 32 32") =>
  `<svg aria-hidden="true" class="${cls}" viewBox="${box}" fill="none" stroke="#101010" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const pictograms: Record<string, string> = {
  bomb: '<path d="M17 14l5-6h5" stroke="white" stroke-width="2"/><path d="M3 16h3v-4h5v-2h10v3h3v4h2v8h-3v3h-4v2h-9v-2H6v-3H3z" fill="#171717"/><path d="M7 20v-4h3v-2h5v3h-4v3" fill="white" stroke="none"/><path d="M22 4l8 7m-8 0 8-8M26 1v12" stroke="red" stroke-width="2"/>',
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
export function digits(value: number) {
  const str = String(Math.min(value, 999)).padStart(3, "0");
  const segments = [
    "M3 1h16l-3 3H6Z",
    "M20 2v15l-3 2V5Z",
    "M20 21v15l-3-3V19Z",
    "M3 37h16l-3-3H6Z",
    "M2 21v15l3-3V19Z",
    "M2 2v15l3 2V5Z",
    "M3 19l3-2h10l3 2-3 2H6Z",
  ];
  return svg(
    str
      .split("")
      .map(
        (d, i) =>
          `<g transform="translate(${i * 23} 0)">${segments.map((path, j) => `<path d="${path}" fill="${["02356789", "01234789", "013456789", "0235689", "0268", "045689", "2345689"][j].includes(d) ? "#ff1010" : "#330000"}"/>`).join("")}</g>`,
      )
      .join(""),
    "segments",
    "0 0 68 39",
  );
}
const faces = [
  '<path d="M37 24l6 2-6 1m24-3-6 2 6 1"/><path fill="#111" d="M39 32q10 3 19-1-8 17-19 1"/>',
  '<path fill="black" d="M27 21h45l-4 5q-5 12-15 2l-3-4-4 5q-10 9-15-3Z"/><path d="M48 36q5 2 10-2"/>',
  '<path fill="black" d="M50 32q-5-7-10 1-3 4-7-1 1 11 17 4 15 7 17-4-5 6-9 0-5-6-8 0Z"/>',
  '<path d="M45 34q5 6 12 0"/>',
  '<circle cx="39" cy="25" r="8"/><circle cx="60" cy="25" r="8"/><path d="M47 25h5M44 37h11"/>',
  '<path d="M32 22h12m8 0h12M45 35h13"/><path d="M57 35l23-1" stroke-width="5"/><path stroke="white" d="M59 35l19-1" stroke-width="2"/><path d="M81 30q-6-6 1-9t0-10" stroke="#777" stroke-width="1.7"/>',
  '<path d="M38 31q9 15 23 0" />',
  '<ellipse cx="50" cy="35" rx="5" ry="6" fill="black"/><path d="M34 19l8-3m15 0 8 3M77 21l8-4M75 12l5-7"/>',
  '<path d="M36 21l8 4-8 2m25-6-7 4 7 2M42 34q8-10 15 0"/><path d="M45 33q4 18 10 0" fill="#fff"/>',
  '<path d="M35 21l8-3m4 20q4-6 10-1"/><path d="M76 10q5-10 13-4t-4 12v4m0 6v.1"/>',
  '<path d="M34 20l10 2m11 0 8-2M46 35h10"/>',
  '<path fill="black" d="M39 31h20q-8 18-20 0Z"/>',
];
const hats: Record<number, string> = {
  2: '<path d="M36 11l-3-6m9 3-1-6m7 5 1-6m5 7 2-6m5 8 4-5"/>',
  3: '<path fill="white" d="M27 24Q22 5 45 4q19-1 25 12l-9-1 22-4q5 5-12 8L29 27Z"/><path d="M47 5q-8 5-6 16m8-15q8 3 10 11"/>',
  6: '<path fill="white" d="M27 22Q29 5 48 4q15 0 22 17Z"/><circle fill="white" cx="48" cy="4" r="5"/><rect x="26" y="16" width="46" height="8" fill="white"/><path stroke-width="2" d="M34 17v6m6-6v6m6-6v6m6-6v6m6-6v6m6-6v6M41 6l-4 9m15-9 4 10"/>',
  8: '<path d="M30 19L19 10l12 2-4-11 13 8 4-11 6 9 10-9v10l13-6-6 13 14-2-10 10" fill="white"/>',
  10: '<path fill="white" d="M27 22L17 16Q18 7 48 2q20 0 29 10l-8 10-34-3Z"/><path fill="black" d="M31 19q22-7 42-1-17 10-42 1Z"/><path d="M49 8v5m-3-3h6"/>',
};
const arms = [
  "M48 53L25 61 10 42M50 53l22 3 16-18M8 38l4 4m80-9-4 5",
  "M48 52Q10 63 58 62M50 51Q88 62 37 66",
  "M49 51L32 62 44 69M50 51l20 12 9-2M75 97l3-36q4-6 7 1",
  "M49 52l-17 22M50 53l19 9 12-14m-1 2-5-9m6 9 6-8",
  "M48 52l-11 9 21 5M51 53l16 12",
  "M48 52L34 64l9 5M51 52l13 17",
  "M48 52L32 66l12 3M51 52l15 13-12 4",
  "M49 51L32 59l2-22M50 53l18 11-1-21",
  "M49 52L31 64l-16-15M50 52l20 3 10-14M14 51l-6-6m10 6-5-11m64 5 1-10m4 10 6-9",
  "M49 52L32 65l11 6M50 53l15 14-8-24",
  "M49 51L37 60l3 9M51 52l14 8 22-12 8-1",
  "M48 52L27 64l-10-2M50 54l17 4 14-24m6 1 6-4m-7 10 8 1",
];
export type Pose =
  | "idle"
  | "dig"
  | "flag"
  | "fallen"
  | "happy"
  | "sad"
  | "portrait";
export function stick(p: Player, pose: Pose = "idle", danger = false) {
  const id = p.id < 0 ? 3 : p.id % 12,
    d = pose === "portrait" ? 0 : p.damage;
  const active = pose === "dig" || pose === "flag",
    fallen = pose === "fallen",
    sad = pose === "sad" || fallen;
  const wave = p.hand > Date.now() && pose === "idle";
  const x = d >= 4 ? 55 : 74,
    y = d >= 4 ? 34 : 64;
  const stripes = d
    ? '<path fill="white" d="M30 16L66 8l5 8-42 8Z"/><path d="M37 15l4 6m5-9 4 7" stroke-width="1.5"/><path stroke="#b10b0b" d="M60 14l3 2m-1-4-1 6M34 36l2-1"/>'
    : "";
  const face =
    pose === "sad"
      ? '<path d="M37 24l6-3m12 0 6 3M41 26v2m17-2v2m-13 9q5-6 10 0"/>'
      : sad
        ? '<path d="M36 22l8 6m-8 0 8-6m12 0 8 6m-8 0 8-6M44 37q6-7 12 0"/>'
        : (id !== 1 && id !== 0 && id !== 8
            ? '<path d="M39 25v2m20-2v2" stroke-width="4.6"/>'
            : "") + faces[id];
  const tool = active
    ? `<g class="tool" transform="translate(${x} ${y}) rotate(${d >= 4 ? -40 : 0})">${pose === "flag" ? `<path d="M0 29v-68" stroke-width="4"/><path fill="#e00" d="M0-38L31-25 0-13Z"/>${danger ? '<path d="M-5 16v13H5V16Z" fill="#d22"/><path d="M4 20q10 0 6-8"/>' : ""}` : '<path d="M4-10L-7 22" stroke-width="5"/><path fill="white" d="M4-10q-13-15 8-8Z"/><path fill="#aaa" d="M-14 15L1 20Q-11 47-14 15Z"/>'}</g>`
    : "";
  const right = wave
    ? "M50 53l21 8 9-28m0 2-4-6m4 6 2-9m0 9 6-5"
    : d >= 2
      ? "M50 52l-24 19 14 4"
      : "M50 52l20 14";
  const limbs =
    d >= 4
      ? ""
      : active
        ? '<path d="M50 52l24 12' + (d === 0 ? "M48 53L32 62l-8-4" : "") + '"/>'
        : wave || d
          ? '<path d="' + right + '"/>'
          : '<path d="' + arms[id] + '"/>';
  return svg(
    `<g stroke-width="3.6">
 ${fallen ? "" : '<ellipse cx="49" cy="99" rx="29" ry="4" fill="#000" opacity=".17" stroke="none"/>'}
 <g class="figure" transform="${fallen ? "translate(15 -5) rotate(-72 50 60)" : d >= 3 ? "translate(0 24) rotate(-16 50 72)" : ""}">
 <path d="M49 43l1 29"/>
 ${d >= 4 ? '<path d="M51 53l5 4-5 2" stroke="#a00"/>' : ""}
 ${d < 3 ? '<path class="leg" d="M50 72l-12 24h-6"/>' : ""}
 ${d < 2 ? '<path class="leg alt" d="M50 72l13 24h6"/>' : ""}
 ${d === 2 ? '<path d="M56 52l16 44m-23-42 12-5m1 20 9-4"/>' : ""}
 ${d ? '<path d="M49 52l-6 4m6-1-3 5" stroke="#aa1010"/>' : ""}
 ${d >= 2 ? '<path d="M50 72l6 7m-5-6 8 2" stroke="#b40a0a"/>' : ""}
 ${d >= 3 ? '<path d="M47 74l-3 6" stroke="#b40a0a"/>' : ""}
 ${limbs}
 ${id === 4 && !active && !d && !wave ? '<path fill="white" d="M61 49l18 4-5 21-19-4Z"/><path d="M65 56l7 2m-9 3 7 2" stroke-width="1.8"/>' : ""}
 <g class="head" transform="rotate(${d >= 4 ? 0 : [-8, -4, 6, -9, -3, 4, -10, 5, 7, -8, 6, 2][id]} 49 30)">
 <path d="M28 27C27 3 68 0 70 26C72 51 29 54 28 27Z" fill="white"/>
 ${face}${p.id < 0 ? "" : hats[id] || ""}${stripes}</g>
 ${tool}
 ${wave ? '<path d="M84 9l2 9m5-6 4-6M92 21l6-3"/>' : ""}
 </g></g>`,
    "stick " + pose + (d >= 3 ? " crawl" : "") + (p.dead ? " dead" : ""),
    "0 -4 100 109",
  );
}
export function hand(up = false) {
  return svg(
    up
      ? '<path d="M18 45h18q19-14 18-34 11-7 12 9l-2 17h23q12 2 6 15 6 9-3 17 1 12-7 13-3 11-15 10H36L14 86Z" fill="#ffcf99" stroke-width="5"/><path d="M30 47v42m45-37h17M75 68h14M70 81h12" stroke-width="4"/>'
      : '<path d="M11-10h76l-6 80q-1 13 7 33l6 38q3 19-7 19l-3 11q-5 10-14 4l-3 9q-5 6-13-2l-3 18q-6 15-15 0l-2-38-11 36q-6 9-14-2l-4-35q-4-16 5-40l6-42Z" stroke-width="4" fill="#ffca99"/><path stroke-width="4" d="M34 162l4-34m16 54 4-53m12 46 2-45m15 30-3-28"/><path stroke="#c9784e" stroke-width="3" d="M21 103l15-3m5 6 17-2m-45 54 3 9m30 7v10"/>',
    "hand",
    up ? "0 0 100 100" : "0 0 100 211",
  );
}
