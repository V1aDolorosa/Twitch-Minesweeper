import { Bubbles } from "./speech.ts";
import "@fontsource/pixelify-sans/cyrillic-700.css";
import "@fontsource/pixelify-sans/latin-700.css";
import "@fontsource/press-start-2p/latin-400.css";
import "@fontsource/press-start-2p/cyrillic-400.css";
import "./style.css";
import "./scenes.css";
import {
  Game,
  Player,
  defaults,
  dimensions,
  coord,
  type Config,
} from "./game.ts";
import {
  stick,
  icon,
  hand,
  relic,
  splash,
  computer,
  digits,
  escapeHTML as esc,
} from "./art.ts";
import { sound } from "./audio.ts";
import { Twitch, channelName } from "./twitch.ts";
const $ = (id: string) => document.getElementById(id)!;
const html = (id: string, value: string) => ($(id).innerHTML = value);
const click = (id: string, f: () => void) => ($(id).onclick = f);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const names = [
  "Котик228",
  "Пиксель",
  "Дедуля",
  "Чилим",
  "Аналитик",
  "Курилка",
  "Шапочник",
  "Удивляка",
  "Хаос",
  "Вопросик",
  "Командир",
  "Зритель",
  "Пельмень",
  "Зефирка",
  "Валера",
  "Бублик",
  "Сырок",
  "Комета",
  "Лимон",
  "Панда",
  "Бобёр",
  "Лопата",
  "Котик",
  "Пончик",
  "Каска",
];
let g = new Game(),
  selected: Player | undefined,
  page = 0,
  flag = false,
  busy = false,
  speed = 1,
  serial = 12,
  show = false;
let hotkeys = localStorage.getItem("hotkeys") !== "0",
  avatar = "",
  scale = 1,
  seenSolo = false,
  menu = "",
  sceneId = 0;
function client() {
  return new Twitch(updateChannel, receive, (key, id) => speech.clear(key, id));
}
let twitch = client();
const stage = $("stage");
const speech = new Bubbles();
setInterval(() => {
  if (!menu && !g.ended) speech.draw(selected, stage, scale);
}, 45);
function fit() {
  scale = Math.min(innerWidth / 1536, innerHeight / 864);
  stage.style.transform = "scale(" + scale + ")";
}
window.onresize = fit;
fit();
let toastTimer = 0;
function toast(s: string, ms = 1800) {
  $("toast").textContent = s;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ($("toast").textContent = ""), ms);
}
const icons = [
  "sound",
  "full",
  "gear",
  "chat",
  "restart",
  "dice",
  "end",
  "help",
  "twitch",
];
for (const id of icons) {
  html(id, icon(id));
  $(id).setAttribute("aria-label", $(id).title);
}
html("brand", icon("bomb") + "Чат, разминируй!");
function updateSound() {
  sound.volume();
  $("sound").classList.toggle("muted", sound.muted);
  $("sound").title = sound.muted ? "Включить звук" : "Выключить звук";
}
updateSound();
window.addEventListener("pointerdown", () => sound.unlock());
click("sound", () => {
  sound.muted = !sound.muted;
  updateSound();
  sound.tone(470, 350, 0.1);
});
click("full", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("Для полного экрана нажми F11");
  }
});
function updateChannel() {
  $("channel").textContent = twitch.profile
    ? twitch.connected
      ? "● " + twitch.profile.login
      : "Переподключение…"
    : "";
  $("twitch").classList.toggle("online", twitch.connected);

  if (twitch.profile) g.host.name = twitch.profile.login;
  else g.host.name = "Стример";
  portrait();
}
function portrait() {
  if (g.phase === "won" && !g.solo) return html("avatar", hand(true));
  const url = avatar || twitch.profile?.profile_image_url;
  if (!url) return html("avatar", icon("avatar"));
  const img = new Image();
  img.onerror = () => {
    if (img.isConnected) html("avatar", icon("avatar"));
  };
  img.referrerPolicy = "no-referrer";
  img.src = url;
  img.alt = g.host.name;
  $("avatar").replaceChildren(img);
}
function counter() {
  const seconds = Math.ceil(g.time),
    alarm = g.phase === "alarm";
  html("mines", digits(Math.max(0, g.flagsLeft)));
  html("crew", digits(alarm ? seconds : g.solo ? 0 : g.available.length));
  $("crew").title = alarm ? "До конца набора, сек." : "В резерве";
  $("crew").classList.toggle("timer", alarm);
}
function board() {
  $("grid").style.setProperty("--n", String(g.n));
  html(
    "grid",
    g.cells
      .map((c, i) => {
        const visible = c.mine && (show || g.phase === "lost");
        const content = c.open
          ? c.mine
            ? icon("mine")
            : c.black
              ? ""
              : c.adj || ""
          : c.flag
            ? icon("flag")
            : visible
              ? icon("mine")
              : "";
        const label = coord(i, g.n);
        const bodies = c.fallen
          .map(
            (p, j) =>
              `<span data-body="${p.id}" style="--j:${j};--turn:${i % 2 ? 1 : -1}" class="body">${stick(p, "fallen")}<small>${esc(p.name)}</small></span>`,
          )
          .join("");
        const remain = c.debris
          ? `<span class="trace" style="--rot:${i * 73}deg"></span>`
          : "";
        return `<button aria-label="${label}" data-i="${i}" ${c.fallen.length ? 'title="' + c.fallen.map((p) => esc(p.name)).join(", ") + '"' : ""} class="cell ${c.open ? (c.mine ? "crater" : c.black ? "black" : "n" + c.adj) : "closed"} ${c.flag ? "marked" : ""} ${c.fallen.length ? "occupied" : ""}">${remain}${c.souvenir ? relic(c.souvenir) : ""}${bodies}<span class="value">${content}</span></button>`;
      })
      .join(""),
  );
}
let newcomer: Player | undefined,
  arrivalTime = 0,
  nextArrival = 0;
let gagTime = 0,
  flightTime = 0;
function arrival(p: Player) {
  if (g.mood < 2 || g.ended || performance.now() < nextArrival) return;
  newcomer = p;
  page = Math.max(0, Math.floor(g.available.indexOf(p) / 12));
  arrivalTime = 0;
  nextArrival = performance.now() + 8000;
}
function watch(p: Player, index: number, focus: number, mood: number) {
  const entering = p === newcomer,
    watching = focus >= 0 && !entering;
  const x = Math.sign((focus % 4) - (index % 4)),
    y = Math.sign(Math.floor(focus / 4) - Math.floor(index / 4));
  const eye = watching ? { x: x * 6, y: y * 4 } : undefined;
  const wave = p.hand > Date.now();
  return `<button data-id="${p.id}" class="person ${selected === p ? "picked" : ""} ${entering ? "newcomer" : watching ? "watching" : ""}" title="${esc(p.name)} · Открыто ${p.opened} · Взрывов ${p.blasts}" style="--delay:-${p.id * 0.57}s;--turn:${x * 9}deg;--lean:${x * 7}px;--entered:${arrivalTime ? arrivalTime - performance.now() : 0}ms"><span>${esc(p.name)}</span>${stick(p, "idle", false, mood, eye, entering)}${wave && p.damage < 4 ? "<b>Я!</b>" : ""}</button>`;
}
function greeting() {
  if (!newcomer || menu || g.ended || busy || g.waiting) return;
  if (
    !newcomer.ready ||
    (performance.now() - arrivalTime > 2850 && arrivalTime)
  ) {
    newcomer = undefined;
    spectators();
    return;
  }
  if (!arrivalTime) {
    arrivalTime = performance.now();
    spectators();
    sound.tone(545, 710, 0.18, 0.11);
    sound.tone(720, 935, 0.26, 0.1, 0.11);
    sound.tone(375, 114, 0.45, 0.08, 1.3, "triangle");
  }
}
// Rare background business. No captions or sound bites are added to chat.
setInterval(() => {
  if (
    !g.mood ||
    busy ||
    menu ||
    g.ended ||
    g.solo ||
    g.waiting ||
    newcomer ||
    performance.now() < gagTime
  )
    return;
  const cast = [
    ...document.querySelectorAll<HTMLElement>(
      ".person:not(.picked):not(:has(b))",
    ),
  ];
  const actor = cast[Math.floor(Math.random() * cast.length)];
  if (!actor) return;
  gagTime = performance.now() + 9000 + Math.random() * 8000;
  const kind = ["tape", "notes", "bandage"][Math.floor(Math.random() * 3)];
  const prop = document.createElement("div");
  prop.className = "business " + kind;
  prop.innerHTML = relic(kind);
  actor.append(prop);
  setTimeout(() => prop.remove(), 2320);
}, 2500);
function fly(cell: Element, kind: string, intoReserve = false) {
  const [x, y] = center(cell);
  const piece = document.createElement("div");
  piece.className = "piece";
  piece.innerHTML = kind === "flag" ? icon("flag") : relic(kind);
  $("effect").append(piece);
  const tx = intoReserve ? 990 : x + (x < 345 ? 40 : -40),
    ty = intoReserve ? 380 : y + 15;
  piece.animate(
    [
      { left: x + "px", top: y + "px", rotate: "0deg" },
      {
        left: (x + tx) * 0.5 + "px",
        top: Math.max(58, Math.min(y, ty) - 165) + "px",
        rotate: "300deg",
        offset: 0.45,
      },
      { left: tx + "px", top: ty + "px", rotate: "640deg", offset: 0.83 },
      { left: tx - 8 + "px", top: ty - 6 + "px", rotate: "696deg" },
    ],
    { duration: intoReserve ? 920 : 740, easing: "ease-out", fill: "forwards" },
  ).onfinish = () => {
    piece.remove();
    sound.noise(0.095, 0.12, 650);
  };
}
function aftermath(cell: Element, p: Player, big: boolean) {
  if (g.solo) return;
  fly(
    cell,
    big
      ? "leg"
      : p.damage === 1 || p.damage === 4
        ? "arm"
        : p.damage === 3
          ? "crutch"
          : "leg",
  );
  if (g.mood >= 2 && performance.now() > flightTime) {
    flightTime = performance.now() + 13000;
    fly(cell, big ? "shovel" : "flag", true);
    setTimeout(() => {
      $("cards").classList.add("duck");
      setTimeout(() => $("cards").classList.remove("duck"), 540);
    }, 510);
  }
  if (big || p.damage === 3) sound.tone(1930, 1620, 1.18, 0.032, 0.12);
  else if (p.damage === 1) {
    // A watch still ticking on the discarded arm.
    sound.tone(1270, 1240, 0.055, 0.05, 0.79, "square");
    sound.tone(1270, 1240, 0.055, 0.05, 0.97, "square");
  }
}
function spectators() {
  const list = g.available;
  page = Math.min(page, Math.max(0, Math.ceil(list.length / 12) - 1));
  // Give an arrival at the start of a page some witnesses from the previous page.
  const first =
    newcomer && page === Math.floor(list.indexOf(newcomer) / 12)
      ? Math.max(0, Math.min(list.length - 12, page * 12))
      : page * 12;
  const visible = list.slice(first, first + 12);
  const focus = newcomer ? visible.indexOf(newcomer) : -1;
  const mood = g.mood;
  html(
    "cards",
    visible.map((p, i) => watch(p, i, focus, mood)).join("") ||
      `<div class="vacant">${g.solo || g.waiting ? "" : g.ended ? "До следующего поля!" : '<button id="recruit">Позвать добровольцев</button>'}</div>`,
  );
  if ($("recruit"))
    click("recruit", () => {
      g.checkReserve();
      sync();
    });
  html(
    "invite",
    g.solo
      ? "Набор окончен"
      : g.phase === "alarm"
        ? "!play · Идёт набор"
        : "!play",
  );
  html(
    "pages",
    list.length > 12
      ? `<button id="prev" title="Назад">◀</button>${page + 1} / ${Math.ceil(list.length / 12)}<button id="next" title="Вперёд">▶</button>`
      : "",
  );
  if ($("prev")) {
    click("prev", () => {
      page = Math.max(0, page - 1);
      spectators();
    });
    click("next", () => {
      page++;
      spectators();
    });
  }
}
const cursor = $("cursor");
let mx = -500,
  my = -500,
  walking = 0,
  stepTime = 0;
function updateCursor() {
  html(
    "cursor",
    selected
      ? `<span>${esc(selected.name)}</span>${stick(selected, flag ? "flag" : "dig", !g.solo, g.mood)}`
      : "",
  );
  stage.classList.toggle("has-player", !!selected && !g.ended);
  cursor.classList.toggle("host", selected === g.host);
}
function choose(p?: Player) {
  if (!p) flag = false;
  selected = p;
  if (p && p !== g.host)
    page = Math.max(0, Math.floor(g.available.indexOf(p) / 12));
  updateCursor();
  spectators();
}
function randomPlayer() {
  if (busy || g.ended || g.solo || menu) return;
  const list = g.available;
  if (!list.length) return toast("Нет доступных зрителей");
  choose(list[Math.floor(Math.random() * list.length)]);
  sound.tone(530, 780, 0.08);
}
let lastMotion: PointerEvent | undefined;
let hoverTimer = 0,
  hoverTile: Element | null = null;
function resetHover(tile: Element | null = null) {
  clearTimeout(hoverTimer);
  hoverTile = tile;
  cursor.classList.remove("afraid");
  if (tile && selected && !busy)
    hoverTimer = window.setTimeout(
      () => cursor.classList.add("afraid"),
      g.mood >= 2 ? 850 : 1750,
    );
}
function aim(e: PointerEvent | MouseEvent) {
  const tile = (e.target as Element).closest(".cell.closed:not(.marked)");
  if (hoverTile !== tile) resetHover(tile);
  const rect = stage.getBoundingClientRect();
  mx = (e.clientX - rect.left) / scale;
  my = (e.clientY - rect.top) / scale;
  cursor.style.left = mx + "px";
  cursor.style.top = my + "px";
  cursor.classList.toggle("low", my < 155);
  cursor.classList.toggle("onboard", !!(e.target as Element).closest("#grid"));
  // Move the tag to the title strip when it would cover a clue.
  cursor.classList.toggle("dock", mx < 610 && my > 200);
  cursor.style.setProperty(
    "--dx",
    (selected === g.host ? 525 : 510) - mx + "px",
  );
  cursor.style.setProperty(
    "--dy",
    (selected === g.host ? 121 : 104) - my + "px",
  );
  cursor.classList.toggle(
    "hidden",
    !!(e.target as Element).closest("header,nav,#pages,#scene,#modal,#alarm"),
  );
}
stage.onpointermove = (e) => {
  if (busy) {
    if (cursor.classList.contains("hit")) lastMotion = e;
    return;
  }
  aim(e);
  if (!selected || menu || g.ended) return;
  cursor.classList.add("walking");
  clearTimeout(walking);
  walking = window.setTimeout(() => cursor.classList.remove("walking"), 135);
  const now = performance.now();
  if (now - stepTime > 220) {
    sound.noise(0.045, 0.065, selected.damage >= 3 ? 1800 : 520);
    stepTime = now;
  }
};
stage.onpointerleave = () => cursor.classList.add("hidden");
stage.oncontextmenu = (e) => {
  if (menu) return;
  e.preventDefault();
  if (busy || g.ended || g.waiting) return;
  if (!selected) return toast("Сначала выбери зрителя");
  flag = !flag;
  updateCursor();
  aim(e);
  sound.tone(flag ? 500 : 375, 290, 0.09);
};
$("cards").onclick = (e) => {
  if (busy || g.ended || g.solo) return;
  const b = (e.target as Element).closest<HTMLElement>("[data-id]");
  if (!b) return;
  const p = g.people[Number(b.dataset.id)];
  p.hand = 0;
  choose(p === selected ? undefined : p);
  aim(e);
  sound.tone(690, 460, 0.1);
};
click("dice", randomPlayer);
$("grid").onclick = (e) => {
  const b = (e.target as Element).closest<HTMLElement>("[data-i]");
  if (!b || busy || g.ended) return;
  aim(e);
  void act(Number(b.dataset.i));
};
function center(el: Element) {
  const a = el.getBoundingClientRect(),
    b = stage.getBoundingClientRect();
  return [
    (a.left + a.width / 2 - b.left) / scale,
    (a.top + a.height / 2 - b.top) / scale,
  ];
}
function burst(el: Element, big = false) {
  const [x, y] = center(el);
  const d = document.createElement("div");
  d.className = "burst" + (big ? " big" : "");
  d.style.cssText = `left:${x}px;top:${y}px`;
  d.innerHTML =
    "<i></i>" +
    Array.from(
      { length: 9 },
      (_, i) => `<b style="--rot:${40 * i}deg"></b>`,
    ).join("");
  $("effect").append(d);
  setTimeout(() => d.remove(), 630);
}
async function act(i: number) {
  const err = g.validate(i, selected, flag);
  if (err) return toast(err);
  const p = selected!,
    cell = $("grid").children[i] as HTMLElement;
  busy = true;
  resetHover();
  cell.classList.add("target");
  cursor.classList.add("hit");
  if (flag && !g.solo && !g.cells[i].flag) sound.noise(0.28, 0.2, 6000);
  await sleep(175);
  if (!g.cells[i].flag && (flag ? !g.solo : g.cells[i].mine)) {
    cursor.classList.add("gulp");
    $("cards").classList.add("brace");
    await sleep(flag ? 140 : 260);
  }
  const result = g.act(i, p, flag);
  if (result === "boom" || result === "blast") {
    burst(cell, result === "boom");
    $("cards").classList.remove("brace");
    aftermath(cell, p, result === "boom");
    sound.pop(result === "boom");
    stage.classList.add("shake");
    cursor.classList.add("gone");
    await sleep(435);
    stage.classList.remove("shake");
  } else {
    sound.metal();
  }
  cursor.classList.remove("hit", "gone", "gulp");
  if (lastMotion) {
    aim(lastMotion);
    lastMotion = undefined;
  }
  if (result === "blast" && p.ready) {
    cursor.animate(
      [
        { scale: 1.26, rotate: "-9deg" },
        { scale: 1, rotate: "0deg" },
      ],
      { duration: 420, easing: "ease-out" },
    );
  }
  if (!p.ready) {
    selected = undefined;
    flag = false;
  }
  if (g.ended) {
    selected = undefined;
    sync();
    void ending();
    return;
  }
  busy = false;
  sync();
}
function sync() {
  stage.dataset.mood = String(g.mood);
  stage.classList.toggle("alarm", g.waiting);
  sound.atmosphere(g.ended || g.solo || g.waiting ? 0 : g.mood);
  if (g.solo && !g.ended) selected = g.host;
  else if (selected && !g.available.includes(selected)) {
    selected = undefined;
    flag = false;
  }
  board();
  counter();
  spectators();
  updateCursor();
  alarm();
  if ($("roster")) roster();
}
function clock() {
  const t = Math.ceil(g.time);
  if ($("clock"))
    $("clock").textContent =
      String(Math.floor(t / 60)).padStart(2, "0") +
      ":" +
      String(t % 60).padStart(2, "0");
  $("alarm").classList.toggle("urgent", t <= 10);
}
function alarm() {
  const root = $("alarm");
  sound.alert(g.waiting);
  if (g.waiting) {
    if (!$("clock")) {
      html(
        "alarm",
        `<h2>НУЖНЫ ДОБРОВОЛЬЦЫ!</h2><strong id="clock"></strong><p>Напиши !play в чат</p><div class="row"><button id="join">+ Доброволец</button><button id="talk">Чат</button><button id="close">Закрыть набор</button></div>`,
      );
      click("join", () => add(1));
      click("talk", chat);
      click("close", () => {
        g.close();
        sync();
      });
    }
    clock();
  } else {
    root.innerHTML = "";
    if (g.phase === "solo" && !seenSolo) void entrance();
  }
}
let last = performance.now();
setInterval(() => {
  const now = performance.now();
  if (!g.ended) {
    greeting();
    if (g.phase === "alarm") {
      const before = Math.ceil(g.time);
      const elapsed = ((now - last) / 1000) * speed;
      // A click already in flight resolves before the timeout transition.
      if ((!busy && pending.length === 0) || g.time > elapsed) g.tick(elapsed);
      if (!g.time && !busy) {
        if (g.solo) hide();
        sync();
      } else if (before !== Math.ceil(g.time)) {
        counter();
        clock();
      }
    }
    let changed = false;
    for (const p of g.available)
      if (p.hand && p.hand < Date.now()) {
        changed = true;
        p.hand = 0;
      }
    if (changed && !busy) spectators();
  }
  last = now;
}, 80);
function hide() {
  cancelConnection();
  if (!started) return twitchMenu();
  $("modal").classList.remove("start");
  for (const el of stage.children)
    if (el instanceof HTMLElement) el.inert = false;
  menu = "";
  html("modal", "");
}
function modal(id: string, title: string, body: string) {
  menu = id;
  for (const el of stage.children)
    if (el instanceof HTMLElement && el !== $("modal")) el.inert = true;
  html(
    "modal",
    `<section class="raised popup" role="dialog" aria-modal="true"><div class="title">${title}<button id="x" aria-label="Закрыть">×</button></div><div class="inside">${body}</div></section>`,
  );
  click("x", hide);
}
function newField(config: Config, reset = false, clear = false) {
  speech.clear();
  newcomer = undefined;
  if (clear) nextArrival = gagTime = flightTime = 0;
  const stillSolo = reset && g.solo;
  sceneId++;
  busy = false;
  sound.tune("none");
  if (clear) {
    g = new Game([], config);
    serial = 0;
    if (twitch.profile) g.host.name = twitch.profile.login;
  } else g.start(config, reset);
  if (stillSolo) {
    g.solo = true;
    g.phase = "solo";
    sound.tune("solo");
  }
  html("scene", "");
  html("effect", "");
  seenSolo = stillSolo;
  show = false;
  flag = false;
  page = 0;
  selected = undefined;
  hide();
  toast("");
  portrait();
  sync();
}
function restart(config = g.config) {
  if (busy) return;
  modal(
    "restart",
    "Новое поле",
    '<p>Вы уверены?</p><div class="row"><button id="yes">Да</button><button id="no">Отмена</button></div>',
  );
  click("no", hide);
  click("yes", async () => {
    hide();
    if (g.ended || (g.first < 0 && !g.solo)) return newField(config);
    busy = true;
    selected = undefined;
    updateCursor();
    html("scene", '<div class="block"></div>');
    $("reserve").classList.add("shock");
    await sleep(570);
    document.querySelectorAll(".person").forEach((el) => burst(el, true));
    sound.pop(true);
    $("cards").style.opacity = "0";
    await sleep(500);
    html(
      "scene",
      '<div class="blackout">Зря…<p>Чёрные клетки +5% · ' +
        Math.min(50, config.black + g.penalty + 5) +
        "%</p></div>",
    );
    await sleep(1900);
    $("reserve").classList.remove("shock");
    $("cards").style.opacity = "";
    newField(config, true);
  });
}
function settings() {
  if (busy) return;
  const c = g.config;
  const num = (key: keyof Config, label: string, min: number, max: number) =>
    `<label>${label}<input type="number" name="${key}" required min="${min}" max="${max}" value="${c[key]}"></label>`;
  const range = (key: string, label: string, max: number, v: number) =>
    `<label>${label}<input type="range" name="${key}" min="0" max="${max}" value="${v}"><output id="${key}">${v}%</output></label>`;
  modal(
    "settings",
    "Настройки",
    `<form id="options"><div class="pair">
 ${num("size", "Размер", 4, 16)}${num("mines", "Мин", 1, 247)}
 ${num("seconds", "Набор, сек.", 15, 120)}
 <label>Таймер<select name="speed">${[1, 5, 10, 30].map((v) => `<option value="${v}" ${speed === v ? "selected" : ""}>×${v}</option>`).join("")}</select></label>
 </div>
 ${range("black", "Чёрные клетки", 50, c.black)}
 <label>Код поля<input name="seed" placeholder="Случайный" maxlength="24" value="${esc(c.seed)}"></label>
 <small>Текущее поле · ${esc(g.seed)} · старт ${g.first < 0 ? "—" : coord(g.first, g.n)}</small>
 <label><input type="checkbox" name="bubbles" ${speech.enabled ? "checked" : ""}> Сообщения в облачках</label>
 <label><input type="checkbox" name="keys" ${hotkeys ? "checked" : ""}> Использовать горячие клавиши</label>
 ${range("fx", "Эффекты", 100, sound.effects)}
 ${range("music", "Музыка", 100, sound.music)}
 <label>Аватар<input type="file" id="file" accept="image/png,image/jpeg,image/webp"></label>
 <p id="preview"></p><div class="row"><button id="save">Сохранить</button><button type="button" id="cancel">Отмена</button></div></form>`,
  );
  const form = $("options") as HTMLFormElement;
  function read() {
    const data = new FormData(form);
    return {
      size: Number(data.get("size")),
      mines: Number(data.get("mines")),
      black: Number(data.get("black")),
      seconds: Number(data.get("seconds")),
      seed: String(data.get("seed")).trim(),
    };
  }
  const changes = (cfg: Config) =>
    cfg.seed !== c.seed ||
    cfg.mines !== c.mines ||
    cfg.size !== c.size ||
    cfg.black !== c.black;
  function preview() {
    const cfg = read(),
      { n, mines } = dimensions(cfg);
    const reset = changes(cfg) && (g.first >= 0 || g.solo) && !g.ended;
    $("preview").textContent =
      n +
      " × " +
      n +
      " · Мин " +
      mines +
      (cfg.mines > mines ? " (предел)" : "") +
      " · Чёрных " +
      Math.min(50, cfg.black + g.penalty) +
      "%";
    $("save").textContent = reset ? "Сохранить и перезапустить…" : "Сохранить";
    for (const key of ["black", "fx", "music"])
      $(key).textContent = new FormData(form).get(key) + "%";
  }
  click("cancel", hide);
  form.oninput = preview;
  preview();
  form.onsubmit = (e) => {
    e.preventDefault();
    const data = new FormData(form),
      cfg = read();
    const file = ($("file") as HTMLInputElement).files?.[0];
    if (file) {
      if (avatar) URL.revokeObjectURL(avatar);
      avatar = URL.createObjectURL(file);
      portrait();
    }
    speed = Number(data.get("speed"));
    hotkeys = data.has("keys");
    speech.toggle(data.has("bubbles"));
    localStorage.setItem("hotkeys", hotkeys ? "1" : "0");
    sound.effects = Number(data.get("fx"));
    sound.music = Number(data.get("music"));
    updateSound();
    if (changes(cfg)) {
      if ((g.first >= 0 || g.solo) && !g.ended) restart(cfg);
      else newField(cfg);
    } else {
      g.config = cfg;
      hide();
      sync();
    }
  };
}
const pending: Array<[string, string, string]> = [];
function receive(n: string, cmd: string, key: string, id: string) {
  if (!cmd.startsWith("!")) {
    if (!g.ended)
      speech.post(
        g.people.find((p) => p.key === key),
        cmd,
        selected,
        id,
      );
    return;
  }
  if (
    g.phase === "credits" ||
    g.phase === "lost" ||
    (g.solo && !g.ended && cmd !== "!leave")
  )
    return;
  if (busy || pending.length) {
    if (pending.length < 1000) pending.push([n, cmd, key]);
    return;
  }
  send(n, cmd, key);
}
setInterval(() => {
  if (!busy && pending.length) {
    const batch = pending.splice(0, 100);
    for (const [n, c, k] of batch) send(n, c, k, false);
    sync();
  }
}, 100);
function send(n: string, cmd: string, key?: string, refresh = true) {
  const p = g.people.find(
    (p) => p.key === (key || "local:" + n.trim().toLowerCase()),
  );
  if (!cmd.trim().startsWith("!")) {
    if (speech.post(p, cmd, selected)) hide();
    else if ($("log"))
      $("log").textContent =
        "Нужен участник игры и короткое сообщение без ссылок. Между репликами сделай паузу.";
    return;
  }
  const body = p?.out
    ? document.querySelector('[data-body="' + p.id + '"]')
    : null;
  const wasReady = p?.ready,
    oldHand = p?.hand;
  const count = g.people.length;
  const result = g.command(n, cmd, Date.now(), key);
  if (g.people.length > count) arrival(g.people.at(-1)!);
  if (p && !p.present) speech.clear(p.key);
  if ($("log") && !key) $("log").textContent = result;
  if (body && p?.ready) {
    const [x, y] = center(body);
    const crawl = document.createElement("div");
    crawl.className = "returning";
    crawl.innerHTML = stick(p);
    $("effect").append(crawl);
    const streak = document.createElement("div");
    streak.className = "streak";
    streak.style.cssText = `left:${x}px;top:${y}px;width:${Math.hypot(970 - x, 445 - y)}px;rotate:${Math.atan2(445 - y, 970 - x)}rad`;
    $("effect").append(streak);
    setTimeout(() => streak.remove(), 1800);
    crawl
      .animate(
        [
          { left: x + "px", top: y + "px" },
          { left: "970px", top: "445px" },
        ],
        { duration: 930, easing: "ease-in" },
      )
      .finished.then(() => crawl.remove());
  }
  if (
    p?.hand &&
    p.hand !== oldHand &&
    p.hand > Date.now() &&
    cmd.trim().toLowerCase() === "!me"
  ) {
    page = Math.max(0, Math.floor(g.available.indexOf(p) / 12));
    if (!key) hide();
  }
  if (
    refresh &&
    (!key ||
      count !== g.people.length ||
      (p && (wasReady !== p.ready || oldHand !== p.hand)))
  )
    sync();
}
function add(k: number) {
  for (let i = 0; i < k; i++) {
    let n: string;
    do {
      n = names[serial] || "Сапёр_" + (serial + 1);
      serial++;
    } while (g.people.some((p) => p.name.toLowerCase() === n.toLowerCase()));
    send(n, "!play", undefined, false);
  }
  sync();
}
function roster() {
  const people = g.people.filter((p) => p.key.startsWith("local:"));
  const r = $("roster"),
    scroll = r.scrollTop;
  r.innerHTML = people
    .map(
      (p) =>
        `<div>${esc(p.name)} · ${p.dead ? "погиб" : p.out ? "выбыл" : !p.present ? "ушёл" : "в строю"}${!p.dead ? `<button data-id="${p.id}">${p.ready ? "!me" : "!play"}</button>${p.ready ? `<button data-id="${p.id}">!leave</button>` : ""}` : ""}</div>`,
    )
    .join("");
  r.scrollTop = scroll;
  r.onclick = (e) => {
    const b = (e.target as Element).closest("button");
    if (b) send(g.people[Number(b.dataset.id)].name, b.textContent!);
  };
}
function chat() {
  if (busy) return;
  modal(
    "chat",
    "Симулятор чата",
    `<div class="row"><button id="one">+1</button><button id="five">+5</button><button id="many">+20</button><button id="empty">Убрать тестовых</button></div>
 <form id="message"><input required name="nick" placeholder="Ник" maxlength="25"><input required name="cmd" placeholder="Текст или !play" value="!play" maxlength="160" list="commands"><datalist id="commands"><option>!play</option><option>!me</option><option>!leave</option></datalist><button>Отправить</button></form>
 <div id="log">Введи команду или текст для облачка участника.</div>
 <div id="roster" class="inset"></div><div class="row"><button id="reveal">${show ? "Скрыть" : "Показать"} мины</button><button id="done">К игре</button></div>`,
  );
  click("one", () => add(1));
  click("five", () => add(5));
  click("many", () => add(20));
  click("empty", () => {
    for (const p of g.people.filter(
      (p) => p.present && p.key.startsWith("local:"),
    )) {
      g.command(p.name, "!leave");
      speech.clear(p.key);
    }
    sync();
  });
  click("done", hide);
  click("reveal", () => {
    show = !show;
    board();
    hide();
  });
  $("message").onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const text = String(f.get("cmd"));
    if (!text.trim().startsWith("!") && !speech.enabled) {
      $("log").textContent = "Облачка отключены в настройках.";
      return;
    }
    send(String(f.get("nick")), text);
  };
  roster();
}
let attempt: Twitch | undefined;
let started = false;
function twitchMenu() {
  if (busy) return;
  modal(
    "twitch",
    icon("bomb") + "Чат, разминируй!",
    `
    <form id="connect">
      ${splash}
      <label for="login">Канал Twitch</label>
      <input id="login" name="login" placeholder="Ник канала" autocomplete="off" spellcheck="false" maxlength="27" required>
      <div id="status" role="status"></div>
      <div class="row"><button id="go">${icon("twitch")}Подключиться</button><button type="button" id="local">${computer}Локальная игра</button></div>
    </form>`,
  );
  const input = $("login") as HTMLInputElement,
    go = $("go") as HTMLButtonElement;
  input.value = twitch.profile?.login || localStorage.getItem("login") || "";
  if (!started) {
    $("modal").classList.add("start");
    $("x").textContent = "?";
    $("x").setAttribute("aria-label", "Как играть?");
    click("x", () => {
      cancelConnection();
      help();
    });
  } else $("status").textContent = "Смена канала начнёт новую сессию.";
  input.focus();
  input.select();
  click("local", () => {
    if (started && !twitch.profile) return hide();
    launch();
  });
  $("connect").onsubmit = async (e) => {
    e.preventDefault();
    const login = channelName(input.value);
    if (!login) {
      $("status").textContent = "Укажи ник канала латиницей, без ссылки.";
      input.focus();
      return;
    }
    if (login === twitch.profile?.login) return hide();
    go.disabled = input.disabled = true;
    $("status").textContent = "Подключаемся к #" + login + "…";
    const next = (attempt = client());
    const ok = await next.connect(login).catch(() => false);
    if (next !== attempt) return;
    attempt = undefined;
    if (ok) {
      localStorage.setItem("login", login);
      launch(next);
    } else {
      next.disconnect();
      input.disabled = go.disabled = false;
      $("status").textContent =
        "Чат не ответил. Проверь ник и соединение или выбери локальную игру.";
      input.focus();
    }
  };
}
function cancelConnection() {
  attempt?.disconnect();
  attempt = undefined;
}
function launch(next?: Twitch) {
  twitch.disconnect();
  twitch = next ?? client();
  started = true;
  pending.length = 0;
  if (avatar) URL.revokeObjectURL(avatar);
  avatar = "";
  newField(g.config, false, true);
  if (!next) add(12);
  updateChannel();
  if (localStorage.getItem("skipHelp") !== "1") help();
}
function help() {
  if (busy) return;
  modal(
    "help",
    "Как играть?",
    `
    <div id="manual">
    <div class="rule">${icon("chat")}<p><b>Зрители — твои жизни.</b> В чате <b>!play</b> добавляет героя, <b>!me</b> поднимает руку, <b>!leave</b> выводит из игры. ${!twitch.profile ? "Кнопка с облачком открывает тестовый чат." : ""}</p></div>
    <div class="rule">${icon("avatar")}<p><b>Выбери человечка.</b> Он станет курсором. Левой кнопкой применяй инструмент, правой меняй лопату на флажок и обратно.</p></div>
    <div class="rule">${icon("mine")}<p><b>Открой все безопасные клетки.</b> Первый ход безопасен. Цифра показывает число мин вокруг. Чёрная клетка скрывает цифру.</p></div>
    <div class="rule">${icon("flag")}<p><b>У флажка есть запал.</b> Каждая установка отнимает у зрителя руку или ногу даже на пустой клетке. Мина остаётся. Снять флаг можно бесплатно.</p></div>
    <div class="rule">${icon("bomb")}<p><b>Копнул мину — выбыл.</b> Во время сирены или между полями выживший может вернуться через <b>!play</b>. Инструмент в зубах означает последнюю попытку. Если никто не придёт, дальше играешь сам.</p></div>
    <div class="keys">${hotkeys ? "Пробел — случайный зритель · Esc — отпустить · F1 — помощь<br>F2 — новое поле · F3 — чат · F4 — настройки" : "Горячие клавиши отключены в настройках."}</div>
    <div class="row"><label><input id="skipHelp" type="checkbox" ${localStorage.getItem("skipHelp") === "1" ? "checked" : ""}> Больше не показывать</label><button id="understood">${started ? "Всё понятно" : "Назад"}</button></div></div>`,
  );
  $("skipHelp").onchange = () =>
    localStorage.setItem(
      "skipHelp",
      ($("skipHelp") as HTMLInputElement).checked ? "1" : "0",
    );
  click("understood", hide);
  $("understood").focus();
}
function end() {
  if (busy) return;
  modal(
    "end",
    "Завершить сессию",
    '<p>Перейти к общей фотографии и титрам?</p><div class="row"><button id="yes">Завершить</button><button id="no">Отмена</button></div>',
  );
  click("yes", credits);
  click("no", hide);
}
click("gear", settings);
click("avatar", settings);
click("chat", chat);
click("twitch", twitchMenu);
click("restart", () => restart());
click("end", end);
click("help", help);
window.onkeydown = (e) => {
  if (!hotkeys || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.key === "Escape") {
    if (menu) hide();
    else if ($("skip")) $("skip").click();
    else if (!busy && !g.ended && !g.solo) choose();
    return;
  }
  if (menu || busy || g.ended) return;
  const f: Record<string, () => void> = {
    Space: randomPlayer,
    F1: help,
    F2: () => restart(),
    F3: chat,
    F4: settings,
  };
  if (f[e.code]) {
    e.preventDefault();
    if (!e.repeat) f[e.code]();
  }
};
async function entrance() {
  hide();
  busy = true;
  seenSolo = true;
  flag = false;
  stage.classList.add("cinema");
  sound.alert(false);
  html("scene", '<div class="blackout">Набор добровольцев окончен</div>');
  await sleep(1450);
  sound.tune("solo");
  html(
    "scene",
    `<div class="film"><div class="grab">${hand()}</div><div class="dropped">${stick(g.host, "sad")}</div><div class="shovel"><svg viewBox="0 0 70 100" fill="#aaa" stroke="black" stroke-width="5"><path d="M37 18v52M37 17Q9 1 43 4q12 1-6 13M23 63h28Q36 125 23 63Z"/></svg></div><h2>Дальше сам.</h2></div>`,
  );
  await sleep(1320);
  sound.noise(0.26, 0.65, 650);
  await sleep(720);
  sound.metal();
  await sleep(1450);
  stage.classList.remove("cinema");
  html("scene", "");
  busy = false;
  updateCursor();
}
function lineup(players: Player[], dance = false) {
  const rows = Math.max(1, Math.ceil(Math.sqrt(players.length / 3.5)));
  const size = Math.min(
    192,
    1340 / Math.max(1, Math.ceil(players.length / rows)),
    (dance ? 335 : 393) / rows,
  );
  return `<div class="lineup ${dance ? "dance" : ""}">${players.map((p, i) => `<div style="width:${size}px;animation-delay:-${i * 0.18}s">${stick(p, "happy")}<label style="font-size:${Math.min(26, size * 0.17)}px">${esc(p.name)}</label></div>`).join("")}</div>`;
}
async function ending() {
  sound.alert(false);
  sound.tune("none");
  portrait();
  const won = g.phase === "won";
  if (won) {
    if (g.solo) {
      html("scene", `<div class="film lonely">${stick(g.host, "sad")}</div>`);
      await sleep(900);
    }
    const players = g.solo
      ? [g.host]
      : g.people.filter((p) => !p.dead && (p.present || p.out));
    sound.tune(g.solo ? "alone" : "crew");
    html(
      "scene",
      `<div class="victory">${g.solo ? `<div class="sprinkle">${hand()}</div><div class="confetti">${Array.from({ length: 85 }, (_, i) => `<i style="--dx:${Math.sin(i * 79.345) * 630}px;background:${["#ca1515", "#1356c0", "white", "#eabe1d"][i % 4]};animation-delay:${i * 0.018 + 0.48}s"></i>`).join("")}</div>` : ""}
 <h2>${g.solo ? "Какой ценой…" : "Разминировали!"}</h2>
 ${lineup(players, true)}
 <div class="row"><button id="nextField">Следующее поле</button><button id="finish">Завершить сессию</button></div></div>`,
    );
    busy = false;
    click("nextField", () => newField(g.config));
    click("finish", credits);
    return;
  }
  const mines = g.cells
    .map((c, i) => (c.mine && !c.open ? i : -1))
    .filter((i) => i >= 0);
  html("scene", '<div class="block"></div>');
  const start = performance.now();
  let fired = 0;
  while (fired < mines.length) {
    const end = Math.ceil(
      ((performance.now() - start + 35) / 1250) * mines.length,
    );
    if (fired < end) sound.pop();
    while (fired < end && fired < mines.length)
      burst($("grid").children[mines[fired++]], true);
    await sleep(120);
  }
  document
    .querySelectorAll<HTMLElement>(".body,.trace,.cell>.relic")
    .forEach((el, i) => {
      if (el.dataset.body === "-1") return;
      el.animate(
        [
          { transform: "none" },
          {
            transform: `translate(${i % 2 ? "-" : ""}640px,-650px) rotate(690deg)`,
            opacity: 0,
          },
        ],
        { duration: 730, fill: "forwards" },
      );
    });
  const rem = document.querySelector<HTMLElement>('[data-body="-1"]')!;
  const [x, y] = center(rem);
  html(
    "scene",
    `<div class="take" style="left:${x - 42}px;top:${y - 433}px">${hand()}</div>`,
  );
  await sleep(1150);
  rem.style.visibility = "hidden";
  $("scene")
    .querySelector(".take")!
    .insertAdjacentHTML("beforeend", stick(g.host, "fallen"));
  await sleep(950);
  html("scene", '<div class="blackout">Не вышло.</div>');
  await sleep(1750);
  credits();
}
function credits() {
  hide();
  busy = true;
  selected = undefined;
  updateCursor();
  sound.alert(false);
  sound.atmosphere(0);
  sound.tune("credits");
  const v = ++sceneId;
  const lost = g.phase === "lost";
  g.phase = "credits";
  const all = g.people.filter(
    (p) => p.present || p.moves || p.out || p.key.startsWith("twitch:"),
  );
  const alive = all.filter((p) => !p.dead).sort((a, b) => a.damage - b.damage);
  if (!lost) alive.unshift(g.host);
  const dead = all.filter((p) => p.dead);
  const sum = (f: (p: Player) => number) => all.reduce((a, p) => a + f(p), 0);
  const awards = (
    [
      ["opened", "Золотая лопата"],
      ["saves", "Спаситель стримера"],
      ["returns", "Вернулся вопреки здравому смыслу"],
      ["blasts", "Несгораемый"],
    ] as const
  )
    .map(([field, name]) => {
      const p = all.slice().sort((a, b) => b[field] - a[field])[0];
      return p?.[field] ? `<p>${name}<br><b>${esc(p.name)}</b></p>` : "";
    })
    .join("");
  const memorial = dead.length
    ? `<h2>Памяти погибших</h2><div class="obits">${dead.map((p) => `<div>${stick(p, "portrait")}<label>${esc(p.name)}</label></div>`).join("")}</div><p>Их жертва была совершенно необязательной.</p>`
    : "";
  html(
    "scene",
    `<div class="credits">
 <div class="photo">${lineup(alive)}<h2>Чат, разминируй!</h2></div>
 <div id="roll"><h2>ЧАТ, РАЗМИНИРУЙ!</h2>
 <p>В главной роли<br>${esc(g.host.name)}</p><h2>Добровольцы</h2>
 ${all.map((p) => `<div class="credit"><b>${esc(p.name)}</b><span>Открыто клеток · ${p.opened}</span></div>`).join("")}
 <h2>За время операции</h2><p>Пройдено полей · ${g.wins}<br>Открыто клеток · ${sum((p) => p.opened) + g.host.opened}<br>Взорвано мин · ${g.detonated}<br>Потеряно рук · ${sum((p) => Number(p.damage > 0) + Number(p.damage >= 4))}<br>Потеряно ног · ${sum((p) => Number(p.damage >= 2) + Number(p.damage >= 3))}</p>
 ${awards ? "<h2>Номинации</h2>" + awards : ""}${memorial}</div>
 <button id="skip">Пропустить</button></div>`,
  );
  const done = () => {
    if (v !== sceneId) return;
    sceneId++;
    sound.tune("none");
    pending.length = 0;
    html(
      "scene",
      '<div class="blackout">Конец.<button id="again">Новая сессия</button></div>',
    );
    click("again", () => newField(g.config, false, true));
  };
  click("skip", done);
  setTimeout(() => {
    if (sceneId === v) sound.noise(0.24, 0.5, 4800);
  }, 1200);
  const roll = $("roll"),
    height = roll.offsetHeight + 870;
  roll.animate(
    [
      { transform: "translateY(0)" },
      { transform: "translateY(-" + height + "px)" },
    ],
    { delay: 3100, duration: height * 10, easing: "linear", fill: "forwards" },
  ).onfinish = done;
}
sync();
portrait();
twitchMenu();
