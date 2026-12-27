import "@fontsource/pixelify-sans/cyrillic-700.css";
import "@fontsource/pixelify-sans/latin-700.css";
import "@fontsource/press-start-2p/latin-400.css";
import "@fontsource/press-start-2p/cyrillic-400.css";
import "./style.css";
import {
  Game,
  Player,
  defaults,
  dimensions,
  coord,
  type Config,
} from "./game.ts";
import { stick, icon, hand, digits, escapeHTML as esc } from "./art.ts";
import { sound } from "./audio.ts";
import { Twitch } from "./twitch.ts";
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
let g = new Game(names.slice(0, 12)),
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
const twitch = new Twitch(updateChannel, receive);
const stage = $("stage");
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
  if (
    twitch.connected &&
    g.first < 0 &&
    g.wins === 0 &&
    !g.ended &&
    g.people.every((p) => p.key.startsWith("local:") && !p.moves)
  ) {
    g.people = [];
    selected = undefined;
    sync();
  }
  $("channel").textContent = twitch.profile
    ? twitch.connected
      ? "● " + twitch.profile.login
      : "Переподключение…"
    : "";
  $("twitch").classList.toggle("online", twitch.connected);
  if ($("status")) $("status").textContent = twitch.status;
  if (twitch.profile) g.host.name = twitch.profile.login;
  else g.host.name = "Стример";
  portrait();
}
function portrait() {
  if (g.phase === "won" && !g.solo) return html("avatar", hand(true));
  const url = twitch.profile?.profile_image_url || avatar;
  if (!url) return html("avatar", icon("avatar"));
  const img = new Image();
  img.onerror = () => {
    if (img.isConnected) html("avatar", icon("avatar"));
  };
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
        return `<button aria-label="${label}" data-i="${i}" ${c.fallen.length ? 'title="' + c.fallen.map((p) => esc(p.name)).join(", ") + '"' : ""} class="cell ${c.open ? (c.mine ? "crater" : c.black ? "black" : "n" + c.adj) : "closed"} ${c.flag ? "marked" : ""} ${c.fallen.length ? "occupied" : ""}">${remain}${bodies}<span class="value">${content}</span></button>`;
      })
      .join(""),
  );
}
function spectators() {
  const list = g.available;
  page = Math.min(page, Math.max(0, Math.ceil(list.length / 12) - 1));
  html(
    "cards",
    list
      .slice(page * 12, page * 12 + 12)
      .map(
        (p) =>
          `<button data-id="${p.id}" class="person ${selected === p ? "picked" : ""}" title="${esc(p.name)} · Открыто ${p.opened} · Взрывов ${p.blasts}" style="--delay:-${p.id * 0.57}s"><span>${esc(p.name)}</span>${stick(p)}${p.hand > Date.now() ? "<b>Я!</b>" : ""}</button>`,
      )
      .join("") ||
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
      ? `<span>${esc(selected.name)}</span>${stick(selected, flag ? "flag" : "dig", g.config.danger && !g.solo)}`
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
function aim(e: PointerEvent | MouseEvent) {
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
    if (!g.ended) aim(e);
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
  cell.classList.add("target");
  cursor.classList.add("hit");
  if (flag && g.config.danger && !g.solo && !g.cells[i].flag)
    sound.noise(0.28, 0.2, 6000);
  await sleep(175);
  const result = g.act(i, p, flag);
  if (result === "boom" || result === "blast") {
    burst(cell, result === "boom");
    sound.pop(result === "boom");
    stage.classList.add("shake");
    cursor.classList.add("gone");
    await sleep(435);
    stage.classList.remove("shake");
  } else {
    sound.metal();
  }
  cursor.classList.remove("hit", "gone");
  if (!p.ready) selected = undefined;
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
  if (g.solo && !g.ended) selected = g.host;
  else if (selected && !g.available.includes(selected)) selected = undefined;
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
    if (g.phase === "alarm") {
      const before = Math.ceil(g.time);
      const elapsed = ((now - last) / 1000) * speed;
      // A click already in flight resolves before the timeout transition.
      if (!busy || g.time > elapsed) g.tick(elapsed);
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
  menu = "";
  html("modal", "");
}
function modal(id: string, title: string, body: string) {
  menu = id;
  html(
    "modal",
    `<section class="raised popup"><div class="title">${title}<button id="x" aria-label="Закрыть">×</button></div><div class="inside">${body}</div></section>`,
  );
  click("x", hide);
}
function newField(config: Config, reset = false, clear = false) {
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
 <label><input type="checkbox" name="danger" ${c.danger ? "checked" : ""}> Опасные флажки</label>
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
      danger: data.has("danger"),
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
function receive(n: string, cmd: string, key: string) {
  if (
    g.phase === "credits" ||
    g.phase === "lost" ||
    (g.solo && !g.ended && cmd !== "!leave")
  )
    return;
  if (busy) {
    pending.push([n, cmd, key]);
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
  const body = p?.out
    ? document.querySelector('[data-body="' + p.id + '"]')
    : null;
  const wasReady = p?.ready,
    oldHand = p?.hand;
  const result = g.command(n, cmd, Date.now(), key);
  if ($("log") && !key) $("log").textContent = result;
  if (body && p?.ready) {
    const [x, y] = center(body);
    const crawl = document.createElement("div");
    crawl.className = "returning";
    crawl.innerHTML = stick(p);
    $("effect").append(crawl);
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
  if (p?.hand && p.hand > Date.now() && cmd.trim().toLowerCase() === "!me") {
    page = Math.max(0, Math.floor(g.available.indexOf(p) / 12));
    if (!key) hide();
  }
  if (refresh && (!key || !p || wasReady !== p.ready || oldHand !== p.hand))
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
 <form id="message"><input required name="nick" placeholder="Ник" maxlength="25"><input required name="cmd" value="!play" list="commands"><datalist id="commands"><option>!play</option><option>!me</option><option>!leave</option></datalist><button>Отправить</button></form>
 <div id="log">!play — войти · !me — поднять руку · !leave — выйти</div>
 <div id="roster" class="inset"></div><div class="row"><button id="reveal">${show ? "Скрыть" : "Показать"} мины</button><button id="done">К игре</button></div>`,
  );
  click("one", () => add(1));
  click("five", () => add(5));
  click("many", () => add(20));
  click("empty", () => {
    for (const p of g.people.filter(
      (p) => p.present && p.key.startsWith("local:"),
    ))
      g.command(p.name, "!leave");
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
    send(String(f.get("nick")), String(f.get("cmd")));
  };
  roster();
}
function twitchMenu() {
  if (busy) return;
  modal(
    "twitch",
    "Twitch · чтение чата",
    `<p id="status">${esc(twitch.status)}</p>
 <p>Войди от имени стримера до первого хода, чтобы убрать тестовых зрителей. Зрителям достаточно написать !play, !me или !leave в чате твоего канала.</p>
 <p>В <a href="https://dev.twitch.tv/console/apps" target="_blank" rel="noopener">консоли Twitch</a> зарегистрируй приложение типа Public. Адрес возврата</p>
 <input readonly id="redirect" value="${location.origin}/auth.html">
 <form id="connect"><label>Client ID<input name="client" required pattern="[A-Za-z0-9]+" maxlength="100" value="${esc(localStorage.getItem("client") || "")}"></label>
 <small>Только публичный идентификатор. Токен действует в этой вкладке.</small>
 <div class="row"><button>Войти через Twitch</button><button type="button" id="disconnect">Отключить</button></div></form>`,
  );
  click("disconnect", () => twitch.disconnect());
  $("connect").onsubmit = (e) => {
    e.preventDefault();
    const client = String(
      new FormData(e.target as HTMLFormElement).get("client"),
    );
    localStorage.setItem("client", client);
    void twitch.connect(client);
  };
}
function help() {
  if (busy) return;
  modal(
    "help",
    "Как играть",
    `<p>Выбери зрителя. Повторный выбор отпускает его. ЛКМ применяет инструмент к клетке, ПКМ меняет лопату на флаг и обратно. Повторный флаг снимает метку.</p>
 <p>Открой все безопасные клетки. Чёрные скрывают числа. Опасный флаг отнимает конечность даже на пустой клетке. Мины под флагом остаются активными.</p>
 <p>Новички пишут !play. Выбывшие могут вернуться между полями или во время сирены. После последней попытки с инструментом в зубах возвращения нет.</p>
 <p>!me — вызваться · !leave — уйти</p>
 <p>Пробел — случайный зритель · Esc — отпустить<br>F1 — справка · F2 — новое поле · F3 — чат · F4 — настройки</p>
 <small>Горячие клавиши ${hotkeys ? "включены" : "отключены"}. Изменить это можно в настройках.</small>`,
  );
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
  document.querySelectorAll<HTMLElement>(".body,.trace").forEach((el, i) => {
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
