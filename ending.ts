import { Game, Player, Toy, toyNames } from "./game.ts";
import { asset, label, figure, escapeHTML as esc } from "./art.ts";
import { el, streamSouls } from "./workshop.ts";
import { sound } from "./audio.ts";
const wall: { kind: number; image: string }[] = [];
const scene = el("scene");
const btn = (id: string, title: string) =>
  `<button id="${id}" class="action">${title}</button>`;
function backdrop(g: Game) {
  return `<div class="wall">${wall
    .slice(-12)
    .map(
      (w, i) =>
        `<div class="trophy" style="left:${70 + (i % 6) * 270}px;top:${30 + Math.floor(i / 6) * 157}px;rotate:${i % 2 ? 7 : -9}deg">${figure({ kind: w.kind, damage: 1 }, "idle", w.image)}${asset("pin")}</div>`,
    )
    .join("")}
 ${g.toys
   .filter((t) => t.dead)
   .map(
     (t, i) =>
       `<div class="junk" style="left:${i * 91}px;rotate:${i % 2 ? -58 : 83}deg;bottom:${(i % 3) * 12 - 25}px">${figure(t)}</div>`,
   )
   .join("")}</div>`;
}
export function trade(g: Game, photo: string, yes: () => void, no: () => void) {
  scene.className = "trade";
  scene.innerHTML =
    backdrop(g) +
    `<article>${figure(g.host.toy!, "idle", photo)}<h2>Давай меняться…</h2><p>Ты останешься. Я отпущу остальных.</p>${btn("exchange", "Согласиться")}${btn("refuse", "Продолжить смену")}</article>`;
  el("exchange").onclick = () => {
    g.outcome = "exchange";
    scene.classList.add("snatch");
    scene.insertAdjacentHTML("beforeend", asset("hand"));
    sound.noise(0.38, 0.66, 3700);
    setTimeout(yes, 655);
  };
  el("refuse").onclick = () => {
    g.declinedAt = g.wins;
    sound.pop();
    no();
  };
}
export function story(g: Game, photo: string, done: () => void) {
  const key = g.outcome!;
  const exchange = key === "exchange",
    collective = key === "collective",
    lost = key === "lost";
  const title = exchange
    ? "Смена окончена"
    : collective
      ? "Я думаю, с тебя хватит."
      : lost
        ? "Не вышло"
        : "Какой ценой…";
  const tag = lost
    ? "РАСХОДНЫЙ МАТЕРИАЛ"
    : collective
      ? "ЧАТ"
      : exchange
        ? "СТРИМЕР"
        : "СОТРУДНИК МЕСЯЦА";
  scene.className = "ending " + key;
  scene.innerHTML =
    backdrop(g) +
    `<article><h2>${title}</h2><div class="protagonist">${figure(collective ? g.chat.toy! : g.host.toy!, "idle", photo)}${collective ? asset("pin") : lost ? asset("scissors") : exchange ? asset("box") : asset("cup")}</div>
 ${label(tag)}<p>${collective ? "Давай сначала." : lost ? "Ремонт нецелесообразен." : exchange ? "Все свободны. Кроме тебя." : "Текучесть кадров — 100%"}</p>
 ${btn("album", "Общая фотография")}</article>${exchange ? streamSouls(Math.min(32, g.people.length + 4)) : key === "alone" ? asset("hand") + '<div class="confetti">' + Array.from({ length: 44 }, (_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${i * 0.06}s"></i>`).join("") + "</div>" : ""}`;
  if (exchange || collective)
    wall.push({ kind: exchange ? 19 : 18, image: photo });
  if (exchange) sound.box(true);
  else if (lost) {
    sound.tune("none");
    sound.noise(0.32, 0.54, 1750);
    sound.tone(470, 52, 1.52, 0.25);
  } else sound.tune(collective ? "alone" : "crew");
  el("album").onclick = done;
}
export function album(
  g: Game,
  photo: string,
  reset: () => void,
  exit: () => void,
) {
  sound.tune("credits");
  const live = g.toys.filter((t) => !t.dead && t.kind !== 18);
  if (g.mode === "chat" && g.chat.toy && !g.chat.toy.dead)
    live.push(g.chat.toy);
  if (g.outcome === "alone") live.push(g.host.toy!);
  const history = [...g.toys, g.host.toy!].filter((t) => t.history.size);
  const absent = g.people.filter((p) => !history.some((t) => t.history.has(p)));
  const pages: { toy?: Toy; lines: Player[] }[] = [];
  function add(lines: Player[], toy?: Toy) {
    for (let i = 0; i < lines.length; i += 7)
      pages.push({ toy, lines: lines.slice(i, i + 7) });
  }
  for (const t of history) add([...t.history.keys()], t);
  add(absent);
  const people = g.people.filter((p) => p.moves);
  const award = (k: "opened" | "blasts" | "saves" | "moves", title: string) => {
    const winner = people.slice().sort((a, b) => b[k] - a[k])[0];
    return winner?.[k]
      ? `<div>${title}<b>${esc(winner.name)} · ${winner[k]}</b></div>`
      : "";
  };
  let page = 0;
  function paint() {
    scene.className =
      "album " + (g.wins && g.outcome !== "lost" ? "dance" : "mourn");
    const current = pages[page - 1],
      t = current?.toy;
    scene.innerHTML =
      backdrop(g) +
      `<article class="paper"><h2>${current ? "Личные дела" : "Смена окончена"}</h2>
 ${
   current
     ? `<div class="record ${t?.dead ? "retired" : ""}"><div>${t ? figure(t, "idle", photo) : asset("soul")}${label(t ? toyNames[t.kind] : "Запасные души")}</div>
 <table><thead><tr><th>Зритель</th><th>Ходы</th><th>Клетки</th><th>Взрывы</th></tr></thead><tbody>${current.lines
   .map((p) => {
     const s = t?.stats(p) ?? p;
     return `<tr><td>${esc(p.name)}</td><td>${s.moves}</td><td>${s.opened}</td><td>${s.blasts}</td></tr>`;
   })
   .join("")}</tbody></table></div>`
     : `<p>Полей пройдено · ${g.wins}　 Участников · ${g.people.length}　 Списано · ${g.toys.filter((t) => t.dead).length}</p>
 <div class="photo ${live.length > 7 ? "crowd" : ""}">${live.map((toy, i) => `<div style="--delay:-${0.12 * i}s">${figure(toy, "idle", photo)}${label(toy.owner?.name ?? (toy === g.host.toy ? g.host.name : ([...toy.history.keys()].at(-1)?.name ?? toyNames[toy.kind])))}</div>`).join("") || asset("scissors")}</div>
 <div class="awards">${award("opened", "Больше всех открыл")}${award("blasts", "Громче всех ушёл")}${award("saves", "Спас смену") || award("moves", "Сверхурочные")}</div>`
 }
 <footer>${page ? btn("back", "←") : ""}${pages.length ? btn("nextPage", page ? page + " / " + pages.length + " →" : "Личные дела →") : ""}${btn("again", "Начать снова")}${btn("exit", "Уйти")}</footer></article>`;
    if (page)
      el("back").onclick = () => {
        page--;
        paint();
      };
    if (pages.length)
      el("nextPage").onclick = () => {
        page = (page + 1) % (pages.length + 1);
        paint();
      };
    el("again").onclick = () => {
      scene.classList.add("bow");
      sound.tone(240, 88, 0.43);
      setTimeout(reset, 665);
    };
    el("exit").onclick = exit;
  }
  paint();
}
