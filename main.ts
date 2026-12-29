import "@fontsource/alegreya/cyrillic-900.css";
import "@fontsource/alegreya/latin-900.css";
import "@fontsource/neucha/cyrillic-400.css";
import "@fontsource/neucha/latin-400.css";
import "@fontsource/caveat/cyrillic-700.css";
import "@fontsource/caveat/latin-700.css";
import "./style.css";
import "./scenes.css";
import "./acting.css";
import "./nocturne.css";
import { strike, followThrough, release, location } from "./marionette.ts";
import {
  Game,
  defaults,
  dimensions,
  ruleIds,
  rules,
  type Rule,
  type Player,
} from "./game.ts";
import { asset, label, figure, icon, escapeHTML as esc } from "./art.ts";
import { sound } from "./audio.ts";
import { Twitch, channelName } from "./twitch.ts";
import { Bubbles } from "./speech.ts";
import {
  el,
  stage,
  scale,
  track,
  field,
  shelf,
  pointer,
  atmosphere,
  streamSouls,
} from "./workshop.ts";
import {
  burst,
  explode,
  react,
  point,
  land,
  liftPin,
  soulFlight,
  threadCut,
  welcome,
} from "./effects.ts";
import { album, story, trade } from "./ending.ts";
const bubbles = new Bubbles(),
  scene = el("scene"),
  modal = el("modal");
const button = (id: string, title: string, cls = "") =>
  `<button id="${id}" class="action ${cls}">${title}</button>`;
let config = { ...defaults },
  g = new Game(),
  selected: Player | undefined,
  pin = false,
  lobby = true,
  busy = false;
let hot = localStorage.getItem("keys") !== "0",
  speed = 1,
  toastId = 0;
let twitch = new Twitch(status, receive, (key, id) => bubbles.clear(key, id));
const portrait = () => twitch.profile?.profile_image_url || "";
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
function toast(s: string, ms = 2000) {
  el("toast").innerText = s;
  clearTimeout(toastId);
  toastId = window.setTimeout(() => (el("toast").innerText = ""), ms);
}
window.addEventListener("pointerdown", () => sound.unlock());
function status() {
  const channel = twitch.profile?.login;
  el("channel").textContent = channel
    ? twitch.connected
      ? "● " + channel
      : "↻ " + channel
    : "Локально";
  el("twitch").classList.toggle("wait", !!channel && !twitch.connected);
  el("twitch").classList.toggle("online", twitch.connected);
  el("twitch").title = (channel ?? "Локальная игра") + " · Сменить канал";
  g.host.name = channel || "Стример";
  el("avatar").innerHTML =
    g.phase === "won"
      ? asset("up")
      : portrait()
        ? `<img alt="" src="${esc(portrait())}">`
        : "";
  el("sound").classList.toggle("off", sound.muted);
}
function aim() {
  pointer(
    g,
    selected,
    pin,
    portrait(),
    !lobby &&
      !modal.childElementCount &&
      !scene.childElementCount &&
      !g.waiting &&
      !g.ended,
  );
}
function redraw(full = true, origin = -1) {
  if (g.hero) selected = g.hero;
  else if (!selected?.ready || !g.available.includes(selected))
    selected = undefined;
  if (full) field(g, origin);
  if (g.jarSeen && el("jar").querySelector(".machine")) jam();
  atmosphere(g);
  shelf(g, selected);
  const queueBadge = el("jar").querySelector<HTMLElement>(".queueNotice");
  if (queueBadge) {
    const p = g.people[Number(queueBadge.dataset.id)];
    if (!p || p.state !== "queued") queueBadge.remove();
    else
      queueBadge.textContent =
        p.name + " · № " + (g.queue.indexOf(p) + 1) + " в очереди";
  }
  status();
  sound.atmosphere(g.mood);
  if (lobby)
    el("lever").innerHTML =
      `<button id="start">${asset("lever")}${label("Начать смену")}<small>${g.available.length ? "Поле " + g.n + " × " + g.n + " · Мин " + g.mines : "Ждём !play или начнём с набора"}</small></button>`;
  else el("lever").innerHTML = "";
  alarm();
  aim();
  for (const { cell, p } of g.revivals.splice(0)) {
    const node = el("grid").children[cell];
    if (node)
      node.animate([{ filter: "brightness(3)" }, { filter: "none" }], 700);
    const home = document.querySelector<HTMLElement>(
      '.person[data-id="' + p.id + '"]',
    );
    if (home)
      soulFlight(
        point(cell, g.n),
        [home.offsetLeft + home.offsetWidth / 2, home.offsetTop + 65],
        true,
      );
    watch(p);
  }
}
let waitingToGreet: Player | undefined;
function queueNotice(p: Player) {
  const position = g.queue.indexOf(p) + 1;
  if (!position) return;
  if (modal.childElementCount) {
    waitingToGreet = p;
    return;
  }
  const jar = el("jar");
  jar.querySelector(".queueNotice")?.remove();
  const chip = document.createElement("span");
  chip.className = "queueNotice";
  chip.textContent = p.name + " · № " + position + " в очереди";
  chip.dataset.id = String(p.id);
  jar.append(chip);
  jar
    .querySelector(".glass")
    ?.animate(
      [
        { transform: "none" },
        { transform: "rotate(-7deg)" },
        { transform: "rotate(5deg)" },
        { transform: "rotate(-2deg)" },
        { transform: "none" },
      ],
      470,
    );
  setTimeout(() => chip.remove(), 3350);
}
function watch(p: Player) {
  if (modal.childElementCount) {
    waitingToGreet = p;
    return;
  }
  const self = el("cards").querySelector<HTMLElement>(
    '[data-id="' + p.id + '"]',
  );
  if (!self) return;
  if (p.toy) welcome(self, p.toy);
  react("look", p.id);
  sound.tone(650, 970, 0.34);
}
let serial = 0;
function jam() {
  for (let i = 0; i < 6; i++)
    sound.tone(173, 85, 0.09, 0.16, i * 0.08, "triangle");
  sound.tone(580, 50, 0.4, 0.15, 0.49);
}
const sample = [
  "Лис",
  "Кекс",
  "Вася",
  "Мох",
  "Проф",
  "Уголёк",
  "Снег",
  "Луна",
  "Сёма",
  "Шов",
  "Бублик",
  "Ося",
  "Перец",
  "Рыжий",
  "Чай",
  "Сова",
];
function add(count: number) {
  if (g.closed) return toast("Набор окончен");
  let p;
  for (let i = 0; i < count; i++) {
    let name: string;
    do {
      name = sample[serial] ?? "Игрок" + (serial + 1);
      serial++;
    } while (g.people.some((p) => p.name === name));
    g.command(name, "!play");
    p = g.people.at(-1);
  }
  redraw();
  if (p?.ready && count === 1) watch(p);
  else if (p?.state === "queued") queueNotice(p);
}
function receive(
  name: string,
  text: string,
  key = "local:" + name.toLowerCase(),
  id = "",
) {
  const find = () => g.people.find((p) => p.key === key);
  if (g.phase === "credits") return "Смена завершена";
  if (!text.startsWith("!")) {
    const p = find();
    if (bubbles.post(p, text, selected, id)) {
      stage.querySelectorAll(`[data-tag="${p!.id}"]`).forEach((a) => {
        a.classList.add("shaking");
        setTimeout(() => a.classList.remove("shaking"), 1500);
      });
      return "Сообщение принято";
    }
    return "Нет реплики";
  }
  const prior = g.mode,
    who = find(),
    already = who?.ready,
    hand = who?.hand;
  const response = g.command(name, text, Date.now(), key);
  if ((text === "!play" && already) || (text === "!me" && hand === who?.hand))
    return response;
  if (!lobby && !g.ended) g.checkReserve();
  const p = find();
  redraw();
  if (p?.ready && !already) watch(p);
  if (p?.state === "queued" && (text === "!me" || text === "!play"))
    queueNotice(p);
  if (text === "!me" && p?.hand && p.hand !== hand)
    setTimeout(() => redraw(false), 6550);
  if (prior !== g.mode && !busy) transition();
  return response;
}
function hide() {
  modal.innerHTML = "";
  modal.className = "";
  if (waitingToGreet) {
    const p = waitingToGreet;
    waitingToGreet = undefined;
    if (g.people.includes(p)) {
      if (p.ready) watch(p);
      else if (p.state === "queued") queueNotice(p);
    }
  }
  aim();
}
function panel(html: string, cls = "", close = true) {
  modal.className = cls;
  modal.innerHTML = `<article class="paper">${close ? '<button id="close" aria-label="Закрыть">×</button>' : ""}${html}</article>`;
  if (close) el("close").onclick = hide;
  aim();
}
function login(first = false) {
  let pending: Twitch | undefined;
  panel(
    `<h2>Заявление</h2><h3>о приёме на работу</h3>
 <form id="apply">
 <label for="login">Канал Twitch</label>
 <input id="login" maxlength="26" placeholder="Ник стримера" spellcheck="false" autocomplete="off">
 <p id="error">${first ? "Читаем публичный чат без входа в аккаунт" : "Смена канала начнёт новую смену."}</p>
 ${button("connect", "Подписать", "red")}
 <button type="button" class="local" id="local">Локальная игра</button>
 </form><p class="fineprint">Работодатель не несёт ответственности за сохранность отдельных частей сотрудника.</p>`,
    first ? "intro" : "login",
    !first,
  );
  if (first)
    modal.insertAdjacentHTML(
      "afterbegin",
      '<div class="overture" aria-hidden="true"></div><div class="marque" role="img" aria-label="До последней нитки">' +
        asset("logo") +
        "</div>",
    );
  const input = el("login") as HTMLInputElement;
  input.value = twitch.profile?.login || localStorage.getItem("login") || "";
  const job = el("apply") as HTMLFormElement;
  async function accept(next?: Twitch) {
    if (!first && next?.profile?.id === twitch.profile?.id) {
      next?.disconnect();
      hide();
      return;
    }
    pending = undefined;
    twitch.disconnect();
    twitch =
      next ?? new Twitch(status, receive, (key, id) => bubbles.clear(key, id));
    reset();
    if (first) {
      busy = true;
      modal.classList.add("signed");
      job.insertAdjacentHTML("beforeend", '<b class="stamp">ПРИНЯТ</b>');
      sound.noise(0.21, 0.8, 650);
      sound.box(false);
      await sleep(595);
      busy = false;
    }
    hide();
    redraw();
    if (first && localStorage.getItem("instruct") !== "1") instructions(true);
  }
  if (!first)
    el("close").onclick = () => {
      pending?.disconnect();
      hide();
    };
  el("local").onclick = () => {
    if (busy) return;
    pending?.disconnect();
    void accept();
  };
  job.onsubmit = async (e) => {
    e.preventDefault();
    if (pending || busy) return;
    const name = channelName(input.value);
    if (!name) {
      el("error").innerText = "Введи ник канала латиницей";
      input.focus();
      return;
    }
    el("error").innerText = "Ищем канал…";
    input.disabled = true;
    const next = (pending = new Twitch(status, receive, (key, id) =>
      bubbles.clear(key, id),
    ));
    const ok = await next.connect(name);
    if (!job.isConnected || pending !== next) return;
    if (!ok) {
      next.disconnect();
      pending = undefined;
      input.disabled = false;
      el("error").innerText =
        "Нет связи с чатом. Проверь ник или играй локально.";
      return;
    }
    localStorage.setItem("login", name);
    void accept(next);
  };
}
function instructions(first = false) {
  panel(
    `<h2>Техника безопасности</h2>
 <div class="rule">${asset("heads0")}<p><b>Зрители — твой резерв.</b> В чате <b>!play</b> занимает игрушку или место в банке. <b>!me</b> поднимает руку, <b>!leave</b> освобождает место.</p></div>
 <div class="rule">${asset("rip")}<p>Выбери куклу и щёлкни по полю. <b>ЛКМ</b> распарывает ткань. Первая клетка безопасна. Цифра считает мины вокруг, «?» скрывает число. Открой все клетки без мин.</p></div>
 <div class="rule">${asset("pin")}<p><b>ПКМ</b> ставит булавку. Каждая установка отрывает одну деталь, даже на пустом месте. Мина остаётся. Снять можно бесплатно той же кнопкой.</p></div>
 <div class="rule">${asset("soul")}<p>Подрыв на мине отрывает две детали и выбивает душу. После пяти повреждений игрушку списывают. Вернуться можно через <b>!play</b>. Если на сирену никто не придёт, дальше играешь сам.</p></div>
 <div class="scribble">Булавки расходуют сотрудников. Проверено лично.</div>
 <footer>${first ? '<label><input id="skip" type="checkbox"> Не показывать снова</label>' : "Чат — кнопка с облачком"}${button("ok", "Ознакомлен", "red")}</footer>`,
    "instruction",
    !first,
  );
  el("ok").onclick = () => {
    if (first)
      localStorage.setItem(
        "instruct",
        (el("skip") as HTMLInputElement).checked ? "1" : "0",
      );
    hide();
  };
}
function settings() {
  const slider = (k: string, s: string, value: number, max = 100) =>
    `<label>${s}<span><input type="range" name="${k}" min="0" max="${max}" value="${value}"> <output>${value}%</output></span></label>`;
  const check = (id: string, s: string, v: boolean) =>
    `<label>${s}<input type="checkbox" name="${id}" ${v ? "checked" : ""}></label>`;
  panel(
    `<h2>Настройки смены</h2>
 <form id="options">
 <label>Сторона поля<input name="size" type="number" min="4" max="16" required value="${config.size}"></label>
 <label>Мины<input name="mines" type="number" min="1" max="247" required value="${config.mines}"></label>
 <label>Код поля<input name="seed" placeholder="Случайный" maxlength="30" value="${esc(config.seed)}"></label>
 ${slider("black", "Скрытые числа", config.black, 50)}
 <p>Сейчас ${esc(g.seed)} · ${g.n} × ${g.n} · мин ${g.mines} · скрыто ${g.black}%</p>
 <label>Сирена, сек.<input name="seconds" type="number" min="5" max="240" required value="${config.seconds}"></label>
 <label>Ход таймера<select name="speed">${[1, 2, 5, 10, 30].map((v) => `<option value="${v}" ${v === speed ? "selected" : ""}>× ${v}</option>`).join("")}</select></label>
 ${slider("music", "Музыка", sound.music)}${slider("effects", "Эффекты", sound.effects)}
 ${check("speech", "Реплики чата", bubbles.enabled)}${check("hot", "Горячие клавиши", hot)}
 <p>F1 — помощь · F2 — сброс · F3 — чат · F4 — настройки<br>Пробел — случайный зритель · Esc — отпустить</p>
 <footer>${lobby ? "" : "Поле изменится со следующего раунда."}${button("save", "Сохранить", "red")}</footer></form>`,
    "options",
  );
  const form = el("options") as HTMLFormElement;
  form.oninput = (e) => {
    const target = e.target as HTMLInputElement;
    if (target.type === "range")
      target.nextElementSibling!.textContent = target.value + "%";
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const data = new FormData(form),
      num = (s: string) => Number(data.get(s));
    config = {
      size: num("size"),
      mines: num("mines"),
      seconds: num("seconds"),
      black: num("black"),
      seed: String(data.get("seed")).trim(),
    };
    config.mines = dimensions(config).mines;
    speed = num("speed");
    sound.music = num("music");
    sound.effects = num("effects");
    sound.volume();
    bubbles.toggle(data.has("speech"));
    hot = data.has("hot");
    localStorage.setItem("keys", hot ? "1" : "0");
    if (lobby) g.start(config);
    else g.config.seconds = config.seconds;
    hide();
    redraw();
  };
}
function simulator() {
  const first = g.available.find((p) => p.key.startsWith("local:"));
  panel(
    `<h2>Тестовый чат</h2>
 <footer>${button("one", "+1")}${button("five", "+5")}${button("many", "+20")}${lobby && !twitch.profile ? button("empty", "Очистить") : ""}</footer>
 <form id="sim"><input id="nick" placeholder="Ник" value="${esc(first?.name ?? "Вася")}" maxlength="30" required><input id="text" value="!play" placeholder="Сообщение" maxlength="100"><button class="action red" id="send">Отправить</button></form>
 <footer>${["!play", "!me", "!leave"].map((k) => `<button class="action" data-cmd="${k}">${k}</button>`).join("")}</footer>
 <p id="response">Нажми на ник, чтобы написать от лица зрителя.</p>
 <div id="roster"></div>`,
    "sim",
  );
  const nickname = el("nick") as HTMLInputElement,
    input = el("text") as HTMLInputElement;
  const list = () => {
    el("roster").innerHTML = g.people
      .filter((p) => p.key.startsWith("local:"))
      .map(
        (p) =>
          `<button data-name="${esc(p.name)}">${esc(p.name)} · ${{ left: "ушёл", queued: "банка", active: "полка", out: "выбыл", inside: "ЧАТ" }[p.state]}</button>`,
      )
      .join("");
  };
  list();
  el("roster").onclick = (e) => {
    const name = (e.target as HTMLElement).dataset.name;
    if (name) nickname.value = name;
  };
  for (const [k, n] of [
    ["one", 1],
    ["five", 5],
    ["many", 20],
  ] as const)
    el(k).onclick = () => {
      add(n);
      list();
    };
  if (lobby && !twitch.profile)
    el("empty").onclick = () => {
      g = new Game([], config);
      serial = 0;
      selected = undefined;
      bubbles.clear();
      redraw();
      list();
    };
  const submit = () => {
    el("response").innerText = receive(
      nickname.value.trim(),
      input.value.trim(),
    );
    list();
    if (!input.value.startsWith("!") || input.value === "!me") hide();
  };
  el("sim").onsubmit = (e) => {
    e.preventDefault();
    submit();
  };
  modal.querySelectorAll<HTMLButtonElement>("[data-cmd]").forEach(
    (b) =>
      (b.onclick = () => {
        input.value = b.dataset.cmd!;
        submit();
      }),
  );
}
function queue() {
  panel(
    `<h2>Запасные души · ${g.queue.length}</h2><p>Освободится игрушка — первая душа займёт её место. Между полями до трёх поработавших зрителей уступают место очереди.</p>
 <div id="line">${g.queue.map((p, i) => "<span>" + (i + 1) + ". " + esc(p.name) + "</span>").join("") || "Пока пусто. Вступить — !play"}</div>${button("test", "Тестовый чат", "red")}`,
    "sim",
  );
  el("test").onclick = simulator;
}

function alarm() {
  const root = el("alarm"),
    active = g.phase === "alarm",
    waiting = g.waiting;
  sound.alert(waiting && !busy);
  if (!active) {
    root.innerHTML = "";
    return;
  }
  const cls = waiting ? "urgent" : "counting";
  if (!root.childElementCount || root.className !== cls) {
    root.className = cls;
    root.innerHTML = `<article>${waiting ? `<h2>НУЖНЫ<br>ДОБРОВОЛЬЦЫ!</h2><p>${g.finalRecruit ? "Пусть от вас останется хоть что-то." : "Игрушки закончились. Отзовись в чате!"}</p>` : ""}<div><b>!play</b> <time id="clock"></time></div>
 ${!twitch.profile ? button("rescue", waiting ? "+ Доброволец" : "+1") + (waiting ? button("talk", "Чат") : "") : ""}${button("finishRecruit", waiting ? "Закрыть набор" : "×")}</article>`;
    if (!twitch.profile) {
      el("rescue").onclick = () => add(1);
      if (waiting) el("talk").onclick = simulator;
    }
    el("finishRecruit").onclick = () => {
      if (busy) return;
      g.close();
      transition();
    };
  }
  if (waiting && g.finalRecruit)
    root.querySelector("p")!.textContent =
      "Последняя банка · " + g.queue.length + " душ";
  el("clock").textContent =
    String(Math.floor(Math.ceil(g.time) / 60)).padStart(2, "0") +
    ":" +
    String(Math.ceil(g.time) % 60).padStart(2, "0");
}
let lastMode = g.mode;
function transition(origin = -1) {
  redraw(true, origin);
  if (lastMode === g.mode) return;
  lastMode = g.mode;
  if (g.ended) return;
  const mode = g.mode;
  const text =
    mode === "wood" ? "Брак" : mode === "chat" ? "ЧАТ" : "Дальше сам.";
  busy = true;
  sound.alert(false);
  sound.metal();
  scene.className = "interlude " + mode;
  scene.innerHTML = `<div>${mode === "solo" ? asset("hand") + figure(g.host.toy!, "idle", portrait()) : mode === "chat" ? streamSouls(15) + figure(g.chat.toy!) : asset("wood5")}${label(text)}
 <p>${mode === "solo" ? "Набор добровольцев окончен. Одна ошибка — и всё." : mode === "wood" ? "Повторному использованию не подлежит." : "Один на всех. Остались это поле и ещё одно."}</p></div>`;
  if (g.solo) sound.tune("solo");
  setTimeout(() => {
    scene.innerHTML = "";
    busy = false;
    redraw();
  }, 1900);
}
let prev = performance.now(),
  mothClock = 0;
setInterval(() => {
  const now = performance.now(),
    dt = (now - prev) / 1000;
  prev = now;
  if (
    modal.childElementCount ||
    busy ||
    scene.childElementCount ||
    g.ended ||
    lobby
  )
    return;
  if (g.phase === "alarm") {
    g.tick(dt * speed);
    if (g.phase === "alarm") alarm();
    else transition();
  }
  if (g.has("moth") && !g.waiting && g.first !== -1) {
    mothClock += dt;
    if (g.moth >= 0 && mothClock > 4) {
      g.cells[g.moth].black = true;
      g.moth = -1;
      mothClock = 0;
      field(g);
      sound.noise(0.17, 0.55, 1400);
    }
    if (g.moth < 0 && mothClock > 8) {
      const food = g.cells.flatMap((c, i) =>
        c.open && !c.mine && c.adj && !c.black ? [i] : [],
      );
      if (food.length) {
        g.moth = food[Math.floor(Math.random() * food.length)];
        field(g);
        sound.noise(0.46, 0.19, 2800);
      }
      mothClock = 0;
    }
  }
}, 100);
setInterval(() => bubbles.draw(selected, stage, scale()), 45);
function pick(p?: Player) {
  if (g.locked || g.hero) return toast("Куклу уже не сменить");
  if (!p) return toast("Ждём !play");
  if (lobby) begin();
  selected = p === selected ? undefined : p;
  if (selected) selected.hand = 0;
  sound.tone(470, 250, 0.2);
  redraw(false);
}
function begin() {
  lobby = false;
  g.checkReserve();
  transition();
  sound.metal();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const grid = el("grid");
    grid.animate([{ opacity: 0.53 }, { opacity: 1 }], {
      duration: 440,
      easing: "ease-out",
    });
    el("amber").animate(
      [{ opacity: 0.05 }, { opacity: 0.97, offset: 0.43 }, {}],
      600,
    );
  }
}
function canPlay() {
  return (
    !busy &&
    !lobby &&
    !g.ended &&
    !modal.childElementCount &&
    !scene.childElementCount &&
    !g.waiting
  );
}
stage.onpointermove = (e) => {
  track(e);
  if (busy) return;
  aim();
};
stage.onpointerleave = () => {
  release();
};
el("grid").onpointerover = (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>(".cell");
  if (!b) return;
  const i = Number(b.dataset.cell);
  if (g.moth === i) {
    g.moth = -1;
    mothClock = 0;
    field(g);
    sound.noise(0.25, 0.22, 4800);
  }
  el("grid")
    .querySelectorAll(".mirror,.near")
    .forEach((k) => k.classList.remove("mirror", "near"));
  if (g.has("mirror")) el("grid").children[g.mirror(i)].classList.add("mirror");
  if (g.has("cross"))
    g.around(i).forEach((j) => el("grid").children[j].classList.add("near"));
};
async function turn(i: number, isPin: boolean) {
  if (!canPlay()) return;
  const p = selected;
  const error = g.validate(i, p, isPin);
  if (error || !p?.toy) {
    if (error !== "Клетка уже открыта") toast(error);
    return;
  }
  const t = p.toy,
    before = t.damage;
  busy = true;
  pointer(g, p, isPin, portrait(), true);
  el("cursor").classList.add("hit");
  strike(g.cells[i].flag);
  if (g.cells[i].flag) liftPin(el("grid").children[i]);
  await sleep(175);
  el("cursor").classList.remove("hit");
  const from = location();
  let impact = i;
  const result = g.act(i, p, isPin);
  followThrough(result === "blast" || result === "boom");
  if (result === "blast" || result === "boom") {
    impact =
      !isPin &&
      g.has("mirror") &&
      g.cells[g.mirror(i)].tags.some((tag) => tag.toy === t && tag.body)
        ? g.mirror(i)
        : i;
    const [cx, cy] = point(impact, g.n);
    explode(cx, cy, t.kind, before, t.damage, result === "boom");
    sound.pop(result === "boom");
    if (t.kind === 1 || t.kind === 7)
      setTimeout(() => sound.tone(1190, 580, 0.27, 0.15), 450);
    if (t.dead) toast("Списан. По собственному желанию.");
    else if (!p.ready) toast(p.name + " · Возврат через !play", 1550);
    else toast("Минус деталь. Осталось " + (5 - t.damage), 1300);
  } else if (result === "protected") {
    sound.metal();
    toast("Нить выдержала.");
  } else if (result === "dig") {
    sound.noise(0.19, 0.42, 2800);
    sound.tone(230, 110, 0.14);
  } else sound.metal();
  busy = false;
  transition(i);
  if (result === "boom" || result === "blast") {
    if (g.cells[impact].tags.some((tag) => tag.toy === t && tag.body))
      land(el("grid").children[impact], from, point(impact, g.n), 690 / g.n);
    react("shock");
  } else if (result === "dig") {
    const [x, y] = point(i, g.n);
    threadCut(x, y);
    react("relief");
  }
  if (g.ended) {
    busy = true;
    el("toast").innerText = "";
    if (g.phase === "lost") {
      const mines = g.cells.flatMap((c, j) => (c.mine && !c.open ? [j] : []));
      mines.slice(0, 20).forEach((j, k) =>
        setTimeout(
          () => {
            const [x, y] = point(j, g.n);
            explode(x, y);
            if (k < 7) sound.pop();
          },
          ((k + 1) * 900) / Math.min(20, mines.length),
        ),
      );
    }
    await sleep(g.phase === "lost" ? 1350 : 680);
    busy = false;
    if (g.outcome) finish();
    else victory();
  }
}
function cellAction(e: MouseEvent) {
  e.preventDefault();
  const b = (e.target as Element).closest<HTMLElement>(".cell");
  if (b) void turn(Number(b.dataset.cell), pin || e.type === "contextmenu");
}
el("grid").onclick = cellAction;
el("grid").oncontextmenu = cellAction;
function victory() {
  bubbles.clear();
  sound.tune("crew");
  react("win");
  scene.className = "victory";
  scene.innerHTML = `<div class="banner">${label("Поле " + g.wins + " пройдено!")}<p>${g.mode === "chat" ? "Ещё одно поле. Обещаю." : g.rotated.length ? "Ещё одна смена без происшествий." : "Можно выдохнуть. Ненадолго."}</p>
 ${button("next", g.offer ? "Продолжить" : "Следующее поле", "red")}${button("stop", "Закончить смену")}</div>`;
  el("next").onclick = () => {
    if (g.offer) trade(g, portrait(), finish, deal);
    else deal();
  };
  el("stop").onclick = finish;
}
function deal() {
  const cards = g.deal();
  if (!cards.length) return next();
  scene.className = "deal";
  scene.innerHTML = `<h2>${cards.length > 1 ? "Выбери одно условие" : "Кукольник решил"}</h2><article>${cards.map((k) => `<button class="paper choice" data-card="${k}">${asset("cards" + ruleIds.indexOf(k))}<h3>${rules[k][0]}</h3><p>${g.known.has(k) ? rules[k][1] : "?"}</p></button>`).join("")}</article>`;
  scene
    .querySelectorAll<HTMLButtonElement>(".choice")
    .forEach((b) => (b.onclick = () => next(b.dataset.card as Rule)));
}
function next(rule?: Rule) {
  scene.innerHTML = "";
  g.start(config, false, rule ? [rule] : []);
  selected = undefined;
  mothClock = 0;
  if (g.rotated.length)
    toast(
      "Вы достаточно постарались · " + g.rotated.map((p) => p.name).join(", "),
      3650,
    );
  begin();
}
function reset() {
  scene.innerHTML = "";
  sound.tune("none");
  sound.atmosphere(0);
  el("toast").innerText = "";
  const locals = !twitch.profile;
  g = new Game([], config);
  serial = 0;
  lastMode = g.mode;
  lobby = true;
  pin = false;
  selected = undefined;
  if (locals) add(6);
  redraw();
}
function finish() {
  hide();
  sound.alert(false);
  sound.atmosphere(0);
  bubbles.clear();
  g.phase = "credits";
  if (!g.outcome) g.outcome = "manual";
  el("alarm").innerHTML = "";
  aim();
  const photos = () =>
    album(g, portrait(), reset, () => {
      reset();
      login(true);
    });
  if (g.outcome === "manual") photos();
  else story(g, portrait(), photos);
}
function confirm(end: boolean) {
  panel(
    `<h2>${end ? "Завершить смену?" : "Распустить поле?"}</h2><p>${end ? "Перейдём к общей фотографии и личным делам." : "Все куклы взорвутся. Травмы останутся прежними, а доля скрытых чисел вырастет на 5 процентных пунктов, до 50%."}</p>
 ${button("yes", end ? "К фотографии" : "Перезапустить", "red")}${button("no", "Назад")}`,
    "confirm",
  );
  el("no").onclick = hide;
  el("yes").onclick = async () => {
    if (end) return finish();
    hide();
    busy = true;
    document
      .querySelectorAll<HTMLElement>(".person")
      .forEach((b) => burst(b.offsetLeft + 78, b.offsetTop + 100, "kit3", 6));
    sound.pop(true);
    toast("Зря…", 1400);
    stage.classList.add("regret");
    await sleep(900);
    busy = false;
    stage.classList.remove("regret");
    selected = undefined;
    g.start(config, true);
    mothClock = 0;
    if (lobby) redraw();
    else begin();
  };
}
const actions: Record<string, () => void> = {
  start: begin,
  chat: simulator,
  invite: simulator,
  queue,
  gear: settings,
  avatar: settings,
  help: () => instructions(),
  twitch: () => login(),
  title: () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else
      void document.documentElement
        .requestFullscreen()
        .catch(() => toast("Полноэкранный режим недоступен"));
  },
  sound: () => {
    sound.muted = !sound.muted;
    sound.volume();
    status();
  },
  dice: () => {
    const a = g.available;
    const others = a.filter((p) => p !== selected);
    if (others.length) pick(others[Math.floor(Math.random() * others.length)]);
    else if (!selected) pick(a[0]);
    else toast("Уже выбран единственный доброволец");
  },
  restart: () => confirm(false),
  end: () => confirm(true),
  rip: () => {
    pin = false;
    aim();
  },
  pin: () => {
    pin = true;
    aim();
  },
};
el("shop").addEventListener("click", (e) => {
  if (busy || modal.childElementCount || scene.childElementCount || g.ended)
    return;
  const target = (e.target as HTMLElement).closest("button");
  if (!target) return;
  if (target.dataset.id !== undefined)
    return pick(g.people[Number(target.dataset.id)]);
  if (target.dataset.rule) {
    const k = target.dataset.rule as Rule;
    return toast(
      g.known.has(k) ? rules[k][1] : "Условие пока неизвестно. Присмотрись.",
      4000,
    );
  }
  actions[target.id]?.();
});
window.onkeydown = (e) => {
  if (e.repeat || busy) return;
  if (e.key === "Escape" && modal.childElementCount) {
    el("close")?.click();
    return;
  }
  if (!hot || modal.childElementCount || scene.childElementCount || g.ended)
    return;
  const k = (
    {
      F1: "help",
      F2: "restart",
      F3: "chat",
      F4: "gear",
      Space: "dice",
    } as Record<string, string>
  )[e.code];
  if (k) {
    e.preventDefault();
    actions[k]();
  }
  if (e.key === "Escape" && !g.locked && !g.hero) {
    selected = undefined;
    redraw(false);
  }
};
// Keep keyboard focus on the active scene, including when streaming via OBS.
function layers() {
  el("shop").inert =
    !!modal.childElementCount ||
    !!scene.childElementCount ||
    el("alarm").matches(".urgent:not(:empty)");
  scene.inert = !!modal.childElementCount;
  el("alarm").inert = scene.inert || !!scene.childElementCount;
}
for (const layer of [scene, modal, el("alarm")])
  new MutationObserver(layers).observe(layer, { childList: true });
redraw();
login(true);
