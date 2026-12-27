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
const stunned =
  '<circle cx="40" cy="25" r="2" fill="#111"/><circle cx="58" cy="25" r="2" fill="#111"/><path d="M45 37h9"/>';
const weary = [
  '<path d="M33 21l11 1m10 0 11-2M39 24v2m20-2v2m-16 9h12"/>',
  '<path d="M33 20l10-3m13 0 10 3M41 25v2m16-2v2M42 37q7-6 14 0"/>',
  '<path d="M33 23h12m9 0h12M41 24v2m19-2v2M44 35h9"/><path d="M36 29h7m14 0h6" stroke-width="1.5"/>',
  '<path d="M36 23l7 3-7 1m27-4-7 3 7 1M45 36q5-4 9 0"/>',
];
const exhausted = [
  "M49 52l-19 9 1-27m19 18 19 9-1-26",
  "M49 53L32 75m19-22 13 24",
  "M49 53l-11 13 18 2m-6-15 13 10-17 1",
  "M49 52l-19 8 6-24m15 17 10 19",
];
const greeting = '<path d="M36 25q4-7 8-1m11 0q4-7 8 1M42 32h15q-6 14-15 0Z"/>';
const features: Record<number, string> = {
  1: '<path fill="black" d="M27 21h45l-4 5q-5 12-15 2l-3-4-4 5q-10 9-15-3Z"/><path d="M32 24h6m16 0h5" stroke="white" stroke-width="1.5"/>',
  2: faces[2],
  4: '<circle cx="39" cy="25" r="8"/><circle cx="60" cy="25" r="8"/><path d="M47 25h5"/>',
  5: '<path d="M56 35l19 8" stroke-width="5"/><path stroke="white" d="M57 35l17 7" stroke-width="2"/>',
  7: '<path d="M73 19q8 6 6 10-5 4-6-10Z" fill="white" stroke-width="2"/>',
  9: '<path d="M76 14q5-10 13-4t-4 12v4m0 6v.1"/>',
};
const notice = '<path d="M73 8l7-10m1 18 10-3m-12 9 10 4"/>';
const card =
  '<path fill="white" d="M53 36l15-3 15-1 5 26-30 4Z"/><path d="M78 52l-2-14q-18 2-1 8l-6 7"/>';
export function stick(
  p: Player,
  pose: Pose = "idle",
  danger = false,
  mood = 0,
  look?: { x: number; y: number },
  newcomer = false,
) {
  const id = p.id < 0 ? 3 : p.id % 12,
    d = pose === "portrait" ? 0 : p.damage;
  const active = pose === "dig" || pose === "flag",
    fallen = pose === "fallen",
    sad = pose === "sad" || fallen;
  const glum =
    (active || pose === "idle") &&
    !newcomer &&
    (d > 0 || mood >= 2 || (mood === 1 && id % 3 === 0));
  const seated =
    pose === "idle" &&
    glum &&
    !look &&
    d === 0 &&
    id % 4 === 1 &&
    p.hand <= Date.now();
  const tilted = seated || d >= 3;
  const wave = p.hand > Date.now() && pose === "idle";
  const x = d >= 4 ? 55 : 74,
    y = d >= 4 ? 34 : 64;
  const stripes = d
    ? '<path fill="white" d="M30 16L66 8l5 8-42 8Z"/><path d="M37 15l4 6m5-9 4 7" stroke-width="1.5"/><path stroke="#b10b0b" d="M60 14l3 2m-1-4-1 6M34 36l2-1"/>'
    : "";
  const face = look
    ? `<g transform="translate(${look.x} ${look.y})">${stunned}</g>`
    : newcomer
      ? '<g class="hello">' +
        greeting +
        '</g><g class="realise">' +
        stunned +
        notice +
        "</g>"
      : fallen && !p.dead && p.id >= 0
        ? weary[id % 4]
        : glum
          ? weary[id % 4]
          : pose === "sad"
            ? '<path d="M37 24l6-3m12 0 6 3M41 26v2m17-2v2m-13 9q5-6 10 0"/>'
            : sad
              ? '<path d="M36 22l8 6m-8 0 8-6m12 0 8 6m-8 0 8-6M44 37q6-7 12 0"/>'
              : (id !== 1 && id !== 0 && id !== 8
                  ? '<path d="M39 25v2m20-2v2" stroke-width="4.6"/>'
                  : "") + faces[id];
  const tool = active
    ? `<g class="tool" transform="translate(${x} ${y}) rotate(${d >= 4 ? -53 : 0})">${pose === "flag" ? `<path d="M0 29v-68" stroke-width="4"/><path fill="#e00" d="M0-38L31-25 0-13Z"/>${danger ? '<path d="M-6 13v16H6V13Z" fill="#e11"/><path d="M-5 19H5M6 17q11 0 6-10"/><path stroke="#f60" d="M12 1v9M7 6l10-2m-8-3 7 8"/>' : ""}` : '<path d="M4-10L-7 22" stroke-width="5"/><path fill="white" d="M4-10q-13-15 8-8Z"/><path fill="#aaa" d="M-14 15L1 20Q-11 47-14 15Z"/>'}</g>`
    : "";
  const right =
    wave && mood >= 2
      ? "M50 53l17 15 6-18m0 1-3-4m3 4 2-7"
      : wave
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
          : newcomer
            ? '<g class="hello"><path d="' +
              arms[0] +
              '"/></g><g class="realise"><path d="' +
              exhausted[1] +
              '"/></g>'
            : '<path d="' +
              (look
                ? id === 10
                  ? arms[10]
                  : exhausted[1]
                : glum
                  ? id === 4 || id === 10
                    ? arms[id]
                    : exhausted[id % 4]
                  : arms[id]) +
              '"/>';
  return svg(
    `<g stroke-width="3.6">
 ${fallen ? "" : '<ellipse cx="49" cy="99" rx="29" ry="4" fill="#000" opacity=".17" stroke="none"/>'}
 <g class="pose"><g class="figure" transform="${fallen ? "translate(15 -5) rotate(-72 50 60)" : tilted ? "translate(0 24) rotate(-16 50 72)" : ""}">
 <path d="M49 43l1 29"/>
 ${d >= 4 ? '<path d="M51 53l5 4-5 2" stroke="#a00"/>' : ""}
 ${seated ? '<path d="M49 71L30 59 19 73h-4m34-2 17 1 11-3"/>' : ""}
 ${!seated && d < 3 ? '<path class="leg" d="M50 72l-12 24h-6"/>' : ""}
 ${!seated && d < 2 ? '<path class="leg alt" d="M50 72l13 24h6"/>' : ""}
 ${d === 2 ? '<path d="M56 52l16 44m-23-42 12-5m1 20 9-4"/>' : ""}
 ${d ? '<path d="M49 52l-6 4m6-1-3 5" stroke="#aa1010"/>' : ""}
 ${d >= 2 ? '<path d="M50 72l6 7m-5-6 8 2" stroke="#b40a0a"/>' : ""}
 ${d >= 3 ? '<path d="M47 74l-3 6" stroke="#b40a0a"/>' : ""}
 ${limbs}
 ${id === 4 && !active && !d && !wave ? '<path fill="white" d="M61 49l18 4-5 21-19-4Z"/><path d="M65 56l7 2m-9 3 7 2" stroke-width="1.8"/>' : ""}
 <g class="head" transform="rotate(${d >= 4 ? 0 : [-8, -4, 6, -9, -3, 4, -10, 5, 7, -8, 6, 2][id]} 49 30)">
 <path d="M28 27C27 3 68 0 70 26C72 51 29 54 28 27Z" fill="white"/>
 <g class="expression">${face}${(glum || look || (fallen && !p.dead)) && d < 4 ? features[id] || "" : ""}</g>
 ${active ? '<g class="dread">' + stunned + notice + "</g>" : ""}
 ${p.id < 0 ? "" : hats[id] || ""}${stripes}</g>
 ${tool}
 ${fallen && p.dead ? '<g class="wreath" transform="translate(57 82)"><ellipse rx="14" ry="17" stroke-width="6"/><path d="M-11-8l20 19" stroke-width="5"/><path d="M-12 10l-11 10 3-7-8-3z" fill="#111"/><circle cy="-17" r="4" fill="#be1212"/></g>' : ""}
 ${wave && d >= 4 ? card : wave && mood < 2 ? '<path d="M84 9l2 9m5-6 4-6M92 21l6-3"/>' : ""}
 </g></g></g>`,
    "stick injury-" +
      d +
      " " +
      pose +
      (d >= 3 ? " crawl" : "") +
      (p.dead ? " dead" : ""),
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

// Ink drawing in the connection window. The fuse and the runaway flag animate independently.
export const splash = svg(
  `
<g stroke-width="4">
<path stroke-dasharray="9 10 3 6 22 8" stroke-width="3" d="M12 216H706"/>
<path fill="#aaa" d="M116 215l9-7 12 3 6-5 12 9m132-1 13-9 7 3 9-9 17 15m136 2 15-12 9 2 11-7 14 15"/>
<g transform="translate(0 3)">
<path stroke-width="6" d="M106 113Q70 118 51 149l18 25-29 24 11 11m0-60 44 14-9 44h16M100 121l-22 20 39-5 8 8m-19-11 20-5 14 8"/>
<path d="M22 182l8-12m-19 10 5-10M70 53l-5-13m-4 22-12-9m4 18-11-3"/>
<path fill="#fff" d="M89 99C69 56 141 35 154 80 165 122 105 130 89 99Z"/>
<path fill="black" d="M93 78h67l-5 14q-15 13-24-9h-5q-10 21-24 6Z"/>
<path d="M118 103q12 6 21-3"/>
</g>
<path stroke-width="6" d="M255 118l-37 34 8 24-25 34h17m0-58 34 18-7 40h17m-11-88-22 16 31 16m-3-31 13 32"/>
<path fill="#fff" d="M232 99C220 48 298 42 300 88 303 131 244 140 232 99Z"/>
<path d="M255 78l8-7m16 0 11 6M261 90v3m22-3v3" stroke-width="6"/>
<path d="M262 113q10-21 17-2Z" fill="#111"/>
<path fill="white" d="M221 58q-20-26-26-11-3 9 26 11m-2 10q-31-8-27 4 2 9 27-4"/>
<path d="M210 130l-5 12m-5-15-6 10"/>
<path stroke="#804500" stroke-width="7" d="M251 132l36 60"/>
<path fill="#888" d="M271 186l25-13q16 27 8 46-22-5-33-33Z"/>
<circle cx="266" cy="155" r="7" fill="white"/>
<circle fill="#080808" cx="401" cy="132" r="84"/>
<path fill="#080808" d="M408 56l5-17 28 7-5 19"/>
<path stroke="#fff" stroke-width="9" d="M337 116l1-2m9-14q9-15 28-23M417 48l-2 6"/>
<path stroke-width="7" d="M427 42q6-23 32-13"/>
<g class="spark" stroke-width="5"><path stroke="#ef1100" d="M464 16l-2-9m15 13 9-9m-6 20h15m-20 11 8 11m-21-9-3 7m-6-34-10-10"/><path stroke="#ffb400" d="M458 24l12 11m-1-11-10 11"/></g>
<g class="runner">
<path stroke-width="6" d="M585 118l-14 48-31 36 10 6m21-42 38-9 12 27 12-10m-51-53-31 1-24 24m55-25 36 6 9-35m-12 31 25-89"/>
<path fill="#f40000" d="M638 39q19-7 35 2t24 1l-9 31q-17 4-30-3t-28-1Z"/>
<circle fill="white" cx="526" cy="146" r="6"/><circle fill="white" cx="627" cy="92" r="6"/>
<path fill="#fff" d="M550 94C544 53 610 42 615 85 621 126 561 133 550 94Z"/>
<path d="M567 84q3-13 12-2m12-2q3-12 11-1M580 95l22-3q-7 24-22 3ZM547 61l-11-10m21 0-5-13m17 10 1-10"/>
</g>
<path d="M526 180l-6 13m-4-16-6 9m138-22 5 10m5-15 5 8"/>
</g>`,
  "splash",
  "0 0 720 232",
);
export const computer = svg(
  '<path stroke-width="2" fill="#999" d="M5 2h22v20H5zM2 23h28v6H2z"/><path fill="#101010" d="M8 5h16v13H8z"/><path stroke="white" stroke-width="2" d="M10 15V7h11m-17 18h11"/><path d="M21 26h6" stroke-width="2"/>',
  "ico",
);

export function relic(kind: string) {
  const drawing: Record<string, string> = {
    arm: '<path d="M6 44l22-8 9-19 8-5m-8 5-5-9m5 9 6 1" stroke-width="4"/><circle fill="white" cx="32" cy="26" r="5"/><path d="M32 23v3h3" stroke-width="1.5"/>',
    leg: '<path stroke-width="5" d="M8 40L23 24 40 14l-2-6"/>',
    crutch: '<path d="M10 42l26-31m-7-6 15 13M20 20l13 9"/>',
    thumb:
      '<path fill="white" d="M10 44v-18l9-4q7-4 6-14 8-6 6 13h12l-4 19H27l-4 4Z"/><path d="M20 26v14m14-13h6m-7 6h6"/>',
    tape: '<path fill="#fff" d="M3 19H48v10H3z"/><path d="M8 19v4m9-4v7m9-7v4m9-4v7m9-7v4"/>',
    notes:
      '<path fill="white" d="M8 4H42v42H8Z"/><path d="M15 15v20m6-20v20m6-20v20m6-20v20M12 32l25-13"/>',
    bandage:
      '<path fill="white" d="M3 14h44v20H3Z"/><path stroke="#ae0d0d" stroke-width="6" d="M25 19v10m-5-5h10"/>',
    shovel:
      '<path d="M15 39L39 10l-3-6q15 0 9 9l-6-3"/><path d="M12 28l10 9q-7 10-18 9 1-12 8-18Z" fill="#999"/>',
  };
  return svg(
    '<g stroke-width="3">' + drawing[kind] + "</g>",
    "relic " + kind,
    "0 0 50 50",
  );
}
