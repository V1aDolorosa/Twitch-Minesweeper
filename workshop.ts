import { perform, settle, idleCast } from "./mannerisms.ts";
import { lightScene, follow } from "./light.ts";
import { placement, type Clue } from "./kinematics.ts";
import { point, peel, soulFlight } from "./effects.ts";
import { carry, release } from "./marionette.ts";
import { Game, Player, coord, ruleIds, rules, toyNames } from "./game.ts";
import { asset, label, figure, escapeHTML as esc, icon } from "./art.ts";
export const el = (id: string) => document.getElementById(id)!;
export const stage = el("stage");
let rotated = false;
export const scale = () =>
  rotated
    ? Math.min((innerHeight - 88) / 1672, innerWidth / 941)
    : Math.min(innerWidth / 1672, innerHeight / 941);
function resize() {
  const narrow = innerWidth <= 600 && innerHeight > innerWidth * 1.26;
  if (!narrow) rotated = false;
  el("turnScreen").hidden = !narrow;
  el("turnScreen").textContent = rotated
    ? "↺ Вернуть вид"
    : "↻ Развернуть игру";
  stage.classList.toggle("turned", rotated);
  stage.style.transform =
    "translate(-50%, -50%) rotate(" +
    (rotated ? 90 : 0) +
    "deg) scale(" +
    scale() +
    ")";
  release(false);
}
el("turnScreen").onclick = () => {
  rotated = !rotated;
  resize();
};
window.addEventListener("resize", resize);
resize();
const many = (n: number, render: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => render(i)).join("");
const dice = (n: number) => Math.floor(Math.random() * n);
export function streamSouls(n = 7) {
  return many(
    n,
    (i) =>
      `<div class="fly" style="left:${5 + dice(90)}%;animation-delay:${i * 0.095}s">${asset("soul")}</div>`,
  );
}
export function atmosphere(g: Game) {
  const d = g.darkness;
  stage.dataset.mood = String(g.mood);
  for (const [k, v] of Object.entries({
    dark: d,
    brightness: 1 - 0.51 * d,
    saturation: 1 - 0.63 * d,
    cloth: 1.26 - 0.37 * d,
    night: Math.max(0, d - 0.25) * 1.25,
  }))
    stage.style.setProperty("--" + k, String(v));
}
lightScene();
window.setInterval(idleCast, 3260);
el("lurkers").innerHTML = many(
  5,
  (i) =>
    `<div style="left:${[65, 94, 83, 56, 36][i]}%;top:${[22, 51, 13, 81, 4][i]}%;animation-delay:-${i * 1.6}s">${figure({ kind: i, damage: 4 })}</div>`,
);
for (const b of document.querySelectorAll("nav button")) {
  b.innerHTML = icon(b.id);
  b.setAttribute("aria-label", b.getAttribute("title")!);
}
for (const k of ["rip", "pin"]) el(k).innerHTML = asset(k);
function counter(id: string, num: number, picture: string, title: string) {
  const root = el(id);
  if (!root.childElementCount)
    root.innerHTML = picture + "<b></b><b></b><b></b>";
  root.querySelectorAll("b").forEach((digit, i) => {
    const value = String(num).padStart(3, "0")[i];
    if (value === digit.textContent) return;
    if (digit.textContent)
      digit.animate(
        [
          {
            transform: "perspective(80px) rotateX(-68deg) translateY(-7px)",
            opacity: 0.15,
          },
          {
            transform: "perspective(80px) rotateX(11deg)",
            opacity: 1,
            offset: 0.75,
          },
          { transform: "none" },
        ],
        180,
      );
    digit.textContent = value;
  });
  root.title = title;
}
const clueColors = [
  "",
  "#0b3978",
  "#104521",
  "#871611",
  "#3c2a75",
  "#712521",
  "#006060",
  "#231621",
  "#674642",
];
const clues: Clue[] = [];
export function field(g: Game, origin = -1) {
  clues.length = 0;
  const n = g.n,
    grid = el("grid");
  grid.style.setProperty("--n", String(n));
  grid.style.setProperty("--unit", 690 / n + "px");
  const fresh = grid.childElementCount !== g.cells.length;
  if (fresh)
    grid.innerHTML = many(
      n * n,
      (i) =>
        `<button class="cell" data-cell="${i}" aria-label="${coord(i, n)}"></button>`,
    );
  g.cells.forEach((c, i) => {
    const b = grid.children[i] as HTMLElement;
    const pit = c.open && c.mine;
    if (c.flag || c.known || (c.open && !pit && (c.adj || c.black))) {
      const [x, y] = point(i, n);
      clues.push({ x, y, radius: 225 / n });
    }
    let content = "";
    if (c.open) {
      if (!pit && !c.black && c.adj)
        content = `<strong style="color:${clueColors[c.adj]}">${c.adj}</strong>`;
      if (c.black) content = "<em>?</em>";
    } else if (c.flag) content = asset("pin", "marker");
    if (c.known && !c.flag && !pit) content += icon("bomb");
    if (c.patch && !c.open && g.first !== -1)
      content += asset("cards8", "patch");
    if (c.debris && !pit) content += asset("kit3", "debris");
    const cls =
      "cell " +
      (pit ? "crater" : c.open ? (c.black ? "black" : "n" + c.adj) : "closed") +
      (c.flag ? " marked" : "") +
      (g.path.has(i) ? " path" : "");
    const tags = c.tags.slice(-2);
    if (tags.length === 2 && tags[0].p === tags[1].p) tags.shift();
    for (const tag of tags) {
      const name = tag.p.name;
      if (tag.body)
        content += `<span class="body" data-body="${tag.p.id}">${figure(tag.toy, "fallen")}</span>`;
      content += `<span data-tag="${tag.p.id}" class="old ${tag.body ? "withbody" : ""} ${i % n === 0 ? "start" : i % n === n - 1 ? "last" : ""}">${label(name)}</span>`;
    }
    if (c.tags.length > tags.length)
      content += `<small class="stack">+${c.tags.length - tags.length}</small>`;
    if (g.moth === i) content += asset("moth");
    if (b.dataset.content !== content) {
      b.innerHTML = content;
      b.dataset.content = content;
    }
    if (
      !fresh &&
      c.open &&
      !pit &&
      b.classList.contains("closed") &&
      origin >= 0
    ) {
      const dx = (i % n) - (origin % n),
        dy = Math.floor(i / n) - Math.floor(origin / n);
      peel(
        b,
        Math.min(184, Math.round(Math.hypot(dx, dy) * 29)),
        dx < 0 ? -1 : 1,
      );
    }
    b.className = cls;
    b.title = c.tags.map((t) => t.p.name).join(" · ");
  });
  el("patterns").innerHTML =
    g.has("pattern") && g.first >= 0
      ? many(n, (k) => {
          let x = 0,
            y = 0;
          g.cells.forEach((c, i) => {
            if (c.mine) {
              if (i % n === k) x++;
              if (Math.floor(i / n) === k) y++;
            }
          });
          return `<b style="left:${116 + ((k + 0.5) * 754) / n}px;top:872px">${x}</b><b style="top:${163 + ((k + 0.5) * 690) / n}px;left:894px">${y}</b>`;
        })
      : "";
  el("route").innerHTML = g.has("path") ? "<i>➜</i><i>➜</i>" : "";
  counter("mines", g.flagsLeft, icon("bomb"), "Свободные булавки");
}
export function shelf(g: Game, selected?: Player) {
  const toys = g.crew.filter((t) => !t.dead && t.down < 0 && !g.closed);
  const count = g.hero ? 1 : g.available.length;
  counter("crew", count, asset("heads0"), "Игрушек в резерве");
  el("sign").innerText = g.solo
    ? "Пусто"
    : g.mode === "chat"
      ? "Чат"
      : g.mode === "wood"
        ? "Брак"
        : "Резерв";
  el("invite").hidden = g.closed;
  const cards = el("cards");
  // Keep each doll's joints and clock alive when another viewer talks or moves.
  const previous = new Set(cards.querySelectorAll<HTMLElement>(".person"));
  for (const t of toys) {
    const p = t.owner,
      i = t.slot,
      row = Math.floor(i / 4),
      col = i % 4;
    const width = row === 2 ? 128 : 166,
      x = (row === 2 ? 936 : 942) + col * width,
      y = 295 + 211 * row;
    let node = cards.querySelector<HTMLButtonElement>(
      '[data-toy="' + t.id + '"]',
    );
    if (!node) {
      node = document.createElement("button");
      node.className = "person";
      node.dataset.toy = String(t.id);
      cards.append(node);
    }
    previous.delete(node);
    if (selected === p || (p && p.hand > Date.now())) settle(node);
    if (node.dataset.slot !== String(i)) {
      node.dataset.slot = String(i);
      node.dataset.row = String(row);
      node.style.cssText = `left:${x}px;top:${y - 180}px;width:${width}px;--delay:-${(t.kind * 0.69 + i * 0.43).toFixed(2)}s;--breath:${(3.3 + ((t.kind * 7) % 13) * 0.134).toFixed(2)}s`;
    }
    node.classList.toggle("picked", !!p && selected === p);
    node.classList.toggle("vacant", !p);
    node.disabled = !p;
    if (p) node.dataset.id = String(p.id);
    else delete node.dataset.id;
    node.title =
      toyNames[t.kind] +
      " · " +
      (p?.name ?? "Свободно") +
      " · прочность " +
      (5 - t.damage) +
      "/5";
    const key = t.kind + "/" + t.damage + "/" + (p?.key ?? "");
    if (node.dataset.cache !== key) {
      settle(node);
      node.dataset.kind = String(t.kind);
      node.onpointerenter = () => perform(node!, t.kind);
      node.innerHTML = figure(t) + label(p?.name ?? "Свободно");
      node.dataset.cache = key;
    }
    node
      .querySelector(".doll")!
      .classList.toggle("wave", !!p && p.hand > Date.now());
  }
  for (const old of previous) {
    settle(old);
    old.remove();
  }
  const stand = cards.querySelector(".lastStand");
  if (g.hero?.toy) {
    const html =
      figure(
        g.hero.toy,
        "idle",
        g.hero === g.host ? (el("avatar").querySelector("img")?.src ?? "") : "",
      ) +
      label(g.hero.name) +
      "<small>" +
      (g.solo ? "Осталась одна попытка." : "Теперь вы одно целое.") +
      "</small>";
    if (cards.dataset.hero !== html) {
      stand?.remove();
      cards.insertAdjacentHTML(
        "beforeend",
        '<div class="lastStand">' + html + "</div>",
      );
      cards.dataset.hero = html;
    }
  } else {
    stand?.remove();
    delete cards.dataset.hero;
  }
  const jar = el("jar"),
    q = g.queue.length;
  jar.hidden = g.closed;
  const html = !g.jarSeen
    ? `<button title="До первой очереди" id="queue">${asset("machine")}</button>`
    : `<button title="Запасные души" id="queue">${asset("jar", "glass")}${many(Math.min(9, q), (i) => `<span style="left:${15 + (i % 3) * 25}%;bottom:${7 + Math.floor(i / 3) * 16}%;animation-delay:-${0.42 * i}s">${asset("soul")}</span>`)}${label("Души · " + q)}</button>`;
  if (
    jar.dataset.cache &&
    !jar.classList.contains("jam") &&
    jar.querySelector(".machine") &&
    g.jarSeen
  ) {
    jar.classList.add("jam");
    const machine = jar
      .querySelector(".machine")!
      .cloneNode(true) as HTMLElement;
    el("effect").append(machine);
    setTimeout(() => {
      machine.remove();
      jar.classList.remove("jam");
    }, 1100);
  }
  if (jar.dataset.cache !== html) {
    if (g.jarSeen && q > Number(jar.dataset.count ?? 0) && !jar.hidden)
      soulFlight([1672, 360], [1540, 693], true);
    jar.dataset.count = String(q);
    jar.innerHTML = html;
    jar.dataset.cache = html;
  }
  const card = g.active
    .map(
      (k) =>
        `<button data-rule="${k}" title="${rules[k][0]}">${asset("cards" + ruleIds.indexOf(k))}${label(rules[k][0])}</button>`,
    )
    .join("");
  el("event").innerHTML = card;
}
let px = 0,
  py = 0,
  lastLook = 0;
export function track(e: PointerEvent) {
  const r = stage.getBoundingClientRect();
  px = (rotated ? e.clientY - r.top : e.clientX - r.left) / scale();
  py = (rotated ? r.right - e.clientX : e.clientY - r.top) / scale();
  follow(px, py);
  if (e.timeStamp - lastLook > 65) {
    lastLook = e.timeStamp;
    const people = Array.from(
      el("cards").querySelectorAll<HTMLElement>(".person:not(.vacant)"),
    );
    const eyes = people.map((n) => [
      px - n.offsetLeft - n.offsetWidth * 0.5,
      py - n.offsetTop - 55,
    ]);
    people.forEach((node, i) => {
      const [dx, dy] = eyes[i],
        range = Math.max(62, Math.hypot(dx, dy));
      node.style.setProperty("--gx", Math.round((dx / range) * 55) + "%");
      node.style.setProperty("--gy", Math.round((dy / range) * 47) + "%");
    });
  }
}
export function pointer(
  g: Game,
  p: Player | undefined,
  pin: boolean,
  portrait: string,
  visible: boolean,
) {
  const cur = el("cursor");
  const active =
    !!p?.toy && visible && px > 95 && px < 892 && py > 140 && py < 870;
  el("grid").classList.toggle("using", active);

  el("rip").classList.toggle("chosen", !pin);
  el("pin").classList.toggle("chosen", pin);
  if (!active) {
    release(!!p?.ready);
    return;
  }
  const { left, small, overlap } = placement(
    px,
    py,
    clues,
    cur.classList.contains("reverse") && !cur.hidden,
  );
  cur.classList.toggle("compact", small);
  cur.classList.toggle("reading", overlap);
  cur.classList.toggle("reverse", left);
  cur.classList.toggle("gold", g.shield);
  carry(p!, portrait, pin, px, py, left);
}
