import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";

const part = process.argv[2];
const vite = await createServer({
  server: { port: 5198, host: "127.0.0.1", strictPort: true },
});
await vite.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true });
const p = await browser.newPage({ viewport: { width: 1672, height: 941 } });
p.setDefaultTimeout(7500);
const errors = [];
p.on("pageerror", (e) => errors.push(String(e)));
p.on("console", (m) => {
  if (["warning", "error"].includes(m.type())) errors.push(m.text());
});
const click = (s) => p.click("#" + s);
const shot = async (n) => {
  if (!n.startsWith("/")) {
    const rect = await p.locator("#stage").boundingBox();
    const room = await p.locator("#room").boundingBox();
    if (Math.abs(rect.x - room.x) > 1 || Math.abs(rect.y - room.y) > 1)
      console.warn("Scene offset:", n, rect, room);
  }
  return p.screenshot({
    path:
      (n.startsWith("/")
        ? ""
        : (process.env.SHOTS ?? "/tmp/workshop-shots") + "/") +
      n +
      ".jpg",
    quality: 94,
  });
};
const cell = (name) => p.locator('[aria-label="' + name + '"]');
const move = async (name) => {
  await cell(name).click();
  await p.waitForSelector("#cursor.hit", { state: "detached" });
};
const pick = async (n) =>
  p.locator(".person").filter({ hasText: n }).first().click();
const change = async (name) => cell(name).click({ button: "right" });
async function configure(size, mines, seed, speed = 1) {
  await click("gear");
  for (const [k, v] of Object.entries({ mines, size, seed }))
    await p.fill("[name=" + k + "]", String(v));
  await p.selectOption("[name=speed]", String(speed));

  if (size === 9) {
    await p.waitForTimeout(320);
    await shot("options");
  }
  await click("save");
  await p.waitForSelector("#options", { state: "detached" });
}
async function twitchFlow() {
  let socket,
    joins = 0,
    pongs = 0;
  await p.route("https://decapi.me/**", (route) =>
    route.fulfill({
      body: "https://static-cdn.jtvnw.net/test.png",
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await p.route("https://static-cdn.jtvnw.net/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    }),
  );
  await p.routeWebSocket(/^wss:\/\/irc-ws/, (ws) => {
    socket = ws;
    ws.onMessage((msg) => {
      if (msg.startsWith("NICK justinfan"))
        ws.send(":tmi.twitch.tv 001 justin :Hi\r\n");
      if (msg === "JOIN #missing")
        ws.send(":tmi.twitch.tv NOTICE * :No such channel\r\n");
      if (msg === "JOIN #test_stream") {
        joins++;
        ws.send(
          "@room-id=42 :tmi.twitch.tv ROOMSTATE #test_stream\r\nPING :tmi.twitch.tv\r\n",
        );
      }
      if (msg === "PONG :tmi.twitch.tv") pongs++;
      assert(!msg.startsWith("PRIVMSG"));
    });
  });
  await p.reload();
  await p.fill("#login", "invalid login");
  await click("connect");
  assert.match(await p.innerText("#error"), /ник/);
  await p.fill("#login", "missing");
  await click("connect");
  await p.waitForSelector("#login:enabled");
  assert.match(await p.innerText("#error"), /Нет связи/);
  await p.fill("#login", "#Test_stream");
  await click("connect");
  await p.waitForSelector("#twitch.online");
  await p.waitForSelector("#avatar img");
  await click("ok");
  assert.equal(joins, 1);
  assert.equal(pongs, 1);
  assert.equal(await p.locator(".person").count(), 0);
  const emit = (id, text, user = 69, name = "Лиса") =>
    socket.send(
      `@room-id=42;user-id=${user};display-name=${name};id=${id} :lisa!lisa@lisa.tmi.twitch.tv PRIVMSG #test_stream :${text}\r\n`,
    );
  emit("1", "!play");
  emit("1", "!leave");
  emit("2", "!me");
  await p.waitForSelector(".person .wave");
  assert.equal(await p.locator(".person").count(), 1);
  await pick("Лиса");
  await cell("C4").hover();
  emit("3", "Лево! <b>Точно!</b>");
  await p.waitForSelector(".thought.chosen:not(.typing)");
  assert.equal(await p.innerText(".thought"), "Лево! <b>Точно!</b>");
  assert.equal(await p.locator(".thought b").count(), 0);
  socket.send(
    "@target-msg-id=3 :tmi.twitch.tv CLEARMSG #test_stream :gone\r\n",
  );
  await p.waitForSelector(".thought", { state: "detached" });
  for (let i = 0; i < 4; i++) emit("join" + i, "!play", 80 + i, "Гость" + i);
  await p.waitForSelector(".person[data-id='4']");
  for (let i = 0; i < 4; i++)
    emit("msg" + i, "Моя очередь " + i, 80 + i, "Гость" + i);
  await p.waitForFunction(
    () => document.querySelectorAll(".thought").length === 3,
  );
  emit("s", "Я у мышки!");
  await p.waitForSelector(".thought.chosen:not(.typing)");
  assert.equal(await p.locator(".thought").count(), 3);
  socket.send("@room-id=42 :tmi.twitch.tv CLEARCHAT #test_stream\r\n");
  await p.waitForSelector(".thought", { state: "detached" });
  for (let i = 0; i < 4; i++) emit("leave" + i, "!leave", 80 + i, "Гость" + i);
  await socket.close();
  await p.waitForSelector("#twitch:not(.online)");
  await p.waitForSelector("#twitch.online");
  assert.equal(joins, 2);
  emit("3", "!leave");
  emit("4", "!me");
  await p.waitForSelector(".person .wave");
  emit("5", "!leave");
  await p.waitForSelector("#clock");
  console.log(
    "PASS Twitch IRC, ошибка, аватар, команды, облачко, удаление, повторное подключение (имитация)",
  );
}
const local = async () => {
  await click("local");
  await p.waitForSelector("#ok");
  await wait(370);
  await shot("help");
  await click("ok");
  await p.waitForSelector("#modal", { state: "hidden" });
};
const wait = async (n) => p.waitForTimeout(n);
const putPin = async (c) => {
  await change(c);
  await p.waitForSelector("#cursor.hit", { state: "detached" });
};
const visible = (s) => p.waitForSelector(s);
const openSolo = async (speed = 1) => {
  await local();
  await configure(4, 3, "1", speed);
  await click("chat");
  await click("empty");
  await click("one");
  await click("close");
  await click("start");
  await pick("Лис");
  await move("A1");
  await move("B3");
  await visible("#clock");
};
try {
  await p.goto("http://127.0.0.1:5198/");
  assert.equal(await p.title(), "До последней нитки");
  assert.equal(await p.locator("vite-error-overlay").count(), 0);
  assert.equal(await p.locator("#modal.intro .marque").count(), 1);
  assert(await p.locator("#local").isVisible());
  if (part === "live") {
    await p.fill("#login", "TwitchDev");
    await click("connect");
    await p.waitForSelector("#ok", { timeout: 18000 });
    assert.equal(await p.innerText("#channel"), "● twitchdev");
    await click("ok");
    await p.waitForFunction(
      () => document.querySelector("#avatar img")?.naturalWidth > 0,
    );
    await shot("twitch");
    await click("twitch");
    await click("local");
  } else if (part === "chat") await twitchFlow();
  else if (part === "crew" || !part) {
    await wait(1400);
    await shot("start");
    await local();
    await configure(9, 10, "1");
    await wait(350);
    await shot("ready");
    await click("chat");
    await click("many");
    await click("close");
    await visible(".person:nth-child(12)");
    assert.equal(await p.innerText("#queue"), "Души · 14");
    const cards = p.locator("#cards .person");
    assert.equal(await cards.count(), 12);
    for (const part of [".trunk", ".face"]) {
      const sources = await cards
        .locator(part)
        .evaluateAll((nodes) => nodes.map((n) => n.src));
      assert.equal(new Set(sources).size, 12);
    }
    await wait(3450);
    await shot("lobby");
    await click("start");
    await pick("Лис");
    await move("E5");
    await putPin("F2");
    await putPin("H2");
    await move("B6");
    await visible(".body");
    await pick("Кекс");
    await cell("G8").hover();
    await wait(2100);
    await shot("field");
    await click("chat");
    await p.fill("#nick", "Лис");
    await p.fill("#text", "Точно сюда?");
    await click("send");
    await visible(".thought:not(.typing)");
    await cell("G8").hover();
    await shot("ghost");
    await move("C5");
    await pick("Вася");
    await move("B4");
    await pick("Мох");
    await move("B8");
    await pick("Проф");
    await move("F8");
    await pick("Уголёк");
    await move("I8");
    await pick("Снег");
    await move("G9");
    await pick("Луна");
    await move("E8");
    await pick("Сёма");
    await cell("H9").hover();
    await wait(2150);
    await shot("twilight");
    await click("end");
    await click("yes");
    await visible(".photo");
    await wait(950);
    await shot("group");
    await click("nextPage");
    await visible(".record");
    await wait(325);
    await shot("record");
    await click("again");
    await visible("#start");
  } else if (part === "motion") {
    await local();
    await configure(9, 10, "1");
    await click("chat");
    await click("five");
    await click("one");
    await click("close");
    await click("start");
    const green = p.locator(".person:has(.kind7)"),
      seat = await green.elementHandle();
    const name = (await green.locator(".tag").first().innerText()).trim(),
      id = await green.getAttribute("data-id");
    const submit = async (text) => {
      await click("chat");
      await p.fill("#nick", name);
      await p.fill("#text", text);
      await click("send");
      if (await p.locator("#close").isVisible()) await click("close");
    };
    await green.hover();
    await p.waitForFunction(() =>
      document.getAnimations().some((a) => a.id === "gesture-7"),
    );
    await submit("!me");
    await visible(".person .wave");
    await wait(330);
    await shot("wave");
    await submit("Пожалуйста, не в угол!");
    await visible(".person.speaking>.tag");
    await wait(490);
    await shot("speech");
    await green.click();
    await move("E5");
    await wait(640);
    for (const position of ["C5", "C6", "E5", "E3", "F2", "B6"]) {
      await cell(position).hover();
      if (await p.locator("#cursor.reading").count()) break;
    }
    await visible("#cursor.compact.reading");
    await wait(350);
    assert(
      Number(
        await p
          .locator("#cursor .doll")
          .evaluate((e) => getComputedStyle(e).opacity),
      ) < 0.65,
    );
    await shot("aim");
    await cell("F2").hover();
    await wait(240);
    await change("F2");
    await visible(".fragment.kind7");
    assert.match(
      await p
        .locator(".fragment.kind7")
        .first()
        .evaluate((a) => getComputedStyle(a).filter),
      /hue-rotate/,
    );
    assert(await seat.evaluate((s) => s.isConnected));
    await wait(620);
    await move("B6");
    await visible('[data-body="' + id + '"]');
    await visible(".embers");
    await wait(151);
    await shot("impact");
    await wait(1250);
    assert.equal(await p.locator(".embers,.flare").count(), 0);
    await submit("!play");
    await visible(".queueNotice");
    await wait(990);
    await shot("queue");
    await submit("!me");
    assert.match(await p.innerText(".queueNotice"), /№ 1/);
    assert((await p.innerText('[data-tag="' + id + '"]')).includes(name));
    const free = await p.locator(".person .tag").first().innerText();
    await click("chat");
    await p.fill("#nick", free);
    await p.click('[data-cmd="!leave"]');
    await click("close");
    await visible('.person[data-id="' + id + '"]');
    assert.equal(await p.locator(".queueNotice").count(), 0);
    await p.setViewportSize({ width: 390, height: 844 });
    await click("turnScreen");
    await visible("#stage.turned");
    await pick(name);
    await cell("A4").hover();
    await wait(380);
    const point = await p.locator("#cursor").boundingBox(),
      tile = await cell("A4").boundingBox();
    assert(
      Math.abs(point.x - tile.x - tile.width / 2) < 3 &&
        Math.abs(point.y - tile.y - tile.height / 2) < 3,
    );
    await shot("portrait");
    await p.setViewportSize({ width: 844, height: 390 });
    await wait(300);
    assert.equal(await p.locator("vite-error-overlay").count(), 0);
    assert.equal(
      await p
        .locator("img")
        .evaluateAll(
          (img) => img.filter((i) => !i.complete || !i.naturalWidth).length,
        ),
      0,
    );
    await shot("mobile");
  } else if (part === "lost") {
    await openSolo();
    await wait(2120);
    await shot("alarm");
    await click("rescue");
    await visible(".counting");
    await click("finishRecruit");
    await pick("Кекс");
    await move("B4");
    await visible(".urgent");
    await click("finishRecruit");
    await visible(".solo");
    await wait(2400);
    await cell("C4").hover();
    await wait(300);
    await shot("dark");
    await move("C4");
    await visible(".ending.lost");
    await wait(1450);
    await shot("defeat");
    await click("album");
    await visible(".photo");
  } else if (part === "alone") {
    await openSolo(30);
    await visible(".solo");
    await wait(2200);
    await putPin("B4");
    await putPin("B4");
    await move("A3");
    await move("A4");
    await move("D4");
    await visible(".ending.alone");
    await wait(1480);
    await shot("alone");
  } else if (part === "win") {
    await local();
    await configure(4, 3, "1");
    await click("start");
    await pick("Вася");
    for (let j = 0; j < 2; j++) {
      if (j) await pick("Вася");
      await move("A1");
      if (!j) await putPin("B3");
      await move("A3");
      await move("A4");
      await move("D4");
      await visible("#next");
      await click("next");
    }
    await visible(".choice");
    await wait(580);
    await shot("event");
    await p.locator(".choice").first().click();
    await visible("#event button");
    await click("restart");
    await click("yes");
    await wait(1330);
    await click("gear");
    assert.match(await p.innerText("#options"), /20%/);
  } else if (part === "special") {
    await local();
    await configure(4, 3, "1");
    await click("chat");
    await click("empty");
    await click("one");
    await click("close");
    await click("start");
    await pick("Лис");
    await move("A1");
    for (let i = 0; i < 5; i++) {
      await putPin("A3");
      if (i >= 2 && i < 4) {
        await visible(".urgent");
        await p.keyboard.press("F3");
        await p.fill("#nick", "Лис");
        await click("send");
        await click("close");
        await visible(".counting");
        await click("finishRecruit");
        await pick("Лис");
      }
      if (i < 4) await putPin("A3");
    }
    await visible(".wood");
    await visible(".urgent");
    await click("rescue");
    await click("finishRecruit");
    await wait(970);
    await shot("wood");
    assert.equal(await p.locator(".wooden.idle").count(), 6);
    assert(
      await p.locator(".vacant > .tag span").evaluateAll(
        (labels) =>
          labels.length > 0 && labels.every((s) => s.scrollWidth <= s.clientWidth),
      ),
    );
  } else if (part === "stories") {
    // Render the rare endings directly using the same game and scene modules as the app.
    await local();
    await p.evaluate(async () => {
      const { Game, defaults, Toy } = await import("/game.ts");
      const { story, trade, album } = await import("/ending.ts");
      const game = new Game(["Ося", "Лис", "Шов"], {
        ...defaults,
        size: 4,
        mines: 3,
        seed: "1",
      });
      for (let n = 0; n < 13; n++) {
        if (n) game.start();
        for (const i of [0, 8, 12, 15]) game.act(i, game.people[0]);
      }
      if (!game.offer) throw Error("Offer missing");
      function collective() {
        game.outcome = "collective";
        game.chat.toy = new Toy(19, 18, 0);
        game.mode = "chat";
        story(game, "", () =>
          album(
            game,
            "",
            () => {},
            () => {},
          ),
        );
      }
      function offer() {
        trade(game, "", () => story(game, "", offer), collective);
      }
      offer();
    });
    await visible("#exchange");
    await shot("offer");
    await click("exchange");
    await visible(".ending.exchange");
    await wait(1900);
    await shot("exchange");
    await click("album");
    await visible(".trade .trophy");
    await click("refuse");
    await visible(".collective");
    await wait(1400);
    await shot("collective");
    await click("album");
    await visible(".album .photo");
    await wait(390);
    await shot("dance");
  } else throw Error("unknown suite");
  assert.deepEqual(errors, []);
  console.log("PASS", part ?? "crew");
} catch (e) {
  console.error(errors);
  await shot("/tmp/fail");
  throw e;
} finally {
  await browser.close();
  await vite.close();
}
