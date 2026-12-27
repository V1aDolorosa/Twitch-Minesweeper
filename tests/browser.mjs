import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";

const part = process.argv[2];
const vite = await createServer({
  server: { port: 5198, host: "127.0.0.1", strictPort: true },
});
await vite.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true });
const p = await browser.newPage({ viewport: { width: 1536, height: 864 } });
p.setDefaultTimeout(7500);
const errors = [];
p.on("pageerror", (e) => errors.push(String(e)));
p.on("console", (m) => {
  if (["warning", "error"].includes(m.type())) errors.push(m.text());
});
const click = (s) => p.click("#" + s);
const shot = async (n) =>
  p.screenshot({
    path: (n.startsWith("/") ? "" : "screenshots/") + n + ".png",
  });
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

  if (size === 9) await shot("/tmp/options");
  await click("save");
  await p.waitForSelector("#options", { state: "detached" });
}
async function soloSetup(speed = 1) {
  await local();
  await click("chat");
  await click("empty");
  await click("one");
  await click("done");
  await configure(4, 3, 1, speed);
  await p.locator(".person").click();
  await move("A1");
  await move("B3");
  await p.waitForSelector("#clock");
}
async function local() {
  await p.reload();
  await click("local");
  if (await p.locator("#manual").count()) {
    await p.check("#skipHelp");
    await click("understood");
  }
  await p.waitForSelector(".person");
}
async function say(n, text) {
  await click("chat");
  await p.fill("[name=nick]", n);
  await p.fill("[name=cmd]", text);
  await p.click("#message button");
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
  await click("go");
  assert.match(await p.innerText("#status"), /ник/);
  await p.fill("#login", "missing");
  await click("go");
  await p.waitForSelector("#go:enabled");
  assert.match(await p.innerText("#status"), /Чат не ответил/);
  await p.fill("#login", "#Test_stream");
  await click("go");
  await p.waitForSelector("#twitch.online");
  await p.waitForSelector("#avatar img");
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
  await p.waitForSelector(".person b");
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
  await p.waitForSelector(".person b");
  emit("5", "!leave");
  await p.waitForSelector("#recruit");
  await click("twitch");
  await click("local");
  assert.equal(await p.locator("#twitch.online").count(), 0);
  assert.equal(await p.locator(".person").count(), 12);
  console.log(
    "PASS Twitch IRC, ошибка, аватар, команды, облачко, удаление, повторное подключение (имитация)",
  );
}
try {
  await p.goto("http://127.0.0.1:5198/");
  assert.equal(await p.title(), "Чат, разминируй!");
  if (part === "live") {
    await p.fill("#login", "TwitchDev");
    await click("go");
    await p.waitForSelector("#manual", { timeout: 18000 });
    assert.equal(await p.innerText("#channel"), "● twitchdev");
    await click("understood");
    await p.waitForFunction(
      () =>
        document.querySelector("#avatar img")?.complete &&
        document.querySelector("#avatar img")?.naturalWidth > 0,
    );
    await shot("twitch");
    await click("twitch");
    await click("local");
    console.log("PASS TwitchDev, реальный гостевой вход и аватар");
  }
  if (!part || part === "mood") {
    await p.waitForSelector("#connect");
    await shot("start");
    await click("local");
    await p.waitForSelector("#manual");
    await shot("help");
    await click("understood");
    await configure(9, 10, 5);
    await pick("Пиксель");
    await move("D4");
    await change("B2");
    await move("B2");
    assert.equal(await p.locator("#cursor .injury-1").count(), 1);
    await move("B2");
    await move("B2");
    assert.equal(await p.locator("#cursor .injury-2").count(), 1);
    await move("B2");
    await move("B2");
    assert.equal(await p.locator(".body .injury-3").count(), 1);
    await pick("Дедуля");
    await move("I4");
    await p.waitForSelector('[data-mood="2"]');
    const body = await p.locator('[data-body="2"] svg').boundingBox();
    assert(body.width > (await cell("I4").boundingBox()).width * 1.5);
    await say("Стажёр", "!play");
    await click("done");
    await p.waitForSelector(".newcomer");
    assert((await p.locator(".watching").count()) > 0);
    await p.mouse.move(7, 300);
    await p.waitForTimeout(1620);
    await shot("newcomer");
    await pick("Котик228");
    await cell("H8").hover();
    await p.waitForSelector("#cursor.afraid");
    await say("Дедуля", "Я тут ещё лежу!");
    await say("Котик228", "Точно сюда?");
    await cell("H8").hover();
    await p.waitForSelector(".thought.chosen:not(.typing)");
    assert.equal(await p.locator(".thought").count(), 2);
    assert(await p.locator("[data-body].speaking").count());
    assert(
      await p.evaluate(() => {
        const clues = [
          ...document.querySelectorAll(".cell:not(.closed,.n0,.black,.crater)"),
        ].map((c) => c.getBoundingClientRect());
        return [...document.querySelectorAll(".thought")].every((el) => {
          const b = el.getBoundingClientRect();
          return clues.every(
            (c) =>
              c.x + c.width / 2 < b.x ||
              c.x + c.width / 2 > b.right ||
              c.y + c.height / 2 < b.y ||
              c.y + c.height / 2 > b.bottom,
          );
        });
      }),
    );
    await shot("bubbles");
    await click("gear");
    await p.uncheck("[name=bubbles]");
    await click("save");
    assert.equal(await p.locator(".thought").count(), 0);
    await click("gear");
    await p.check("[name=bubbles]");
    await click("save");
    await move("E1");
    await pick("Удивляка");
    await move("E9");
    await p.waitForSelector('[data-mood="3"]');
    await p.mouse.move(7, 380);
    await p.waitForTimeout(1600);
    await shot("dark");
    console.log(
      "PASS старт, памятка, урон флагов, встреча, облачка на поле и курсоре, поздняя стадия",
    );
  }
  if (!part || part === "ghost") {
    await soloSetup();
    const [pit, head] = await Promise.all([
      cell("B3").boundingBox(),
      p.locator(".body .head").boundingBox(),
    ]);
    assert(
      Math.abs(head.x + head.width / 2 - pit.x - pit.width / 2) <
        pit.width * 0.62,
    );
    assert(
      Math.abs(head.y + head.height / 2 - pit.y - pit.height / 2) <
        pit.height * 0.62,
    );
    await click("talk");
    await p.locator("#roster button").last().click();
    await click("done");
    await p.locator(".person").click();
    await change("A3");
    await move("A3");
    await p.waitForSelector("#clock");
    await click("join");
    await p.waitForSelector(".body .dead");
    const nick = await p.innerText(".body small");
    await say(nick, "Я за вас болею");
    await p.waitForSelector(".thought.ghost:not(.typing)");
    await shot("ghost");
    await click("end");
    await click("yes");
    assert.equal(await p.locator(".photo").getByText(nick).count(), 0);
    assert.equal(await p.locator(".obits").getByText(nick).count(), 1);
    await click("skip");
    await click("again");
    await p.waitForSelector('[data-mood="0"]');
    assert.equal(await p.locator(".thought").count(), 0);
    console.log(
      "PASS положение при сирене, последняя жизнь, погибший пишет, траурная фотография и сброс",
    );
  }
  if (!part || part === "crew") {
    await local();
    await configure(9, 10, 5);
    await pick("Пиксель");
    await move("D4");
    assert.match(await p.innerText("#cursor"), /Пиксель/);
    await change("B2");
    await move("B2");
    await move("F2");
    assert.equal(await p.locator(".cell.marked").count(), 2);
    await p.keyboard.press("Escape");
    await p.mouse.move(7, 300);
    await shot("field");
    await p.setViewportSize({ width: 854, height: 480 });
    await shot("/tmp/small");
    await p.setViewportSize({ width: 1536, height: 864 });
    await pick("Дедуля");
    await move("I4");
    assert.equal(await p.locator(".body").count(), 1);
    await pick("Котик228");
    await cell("H8").hover();
    await p.waitForTimeout(300);
    await shot("cursor");
    await click("gear");
    assert.equal(await p.locator("[name=danger]").count(), 0);
    await click("save");
    await change("I6");
    await move("I6");
    await move("H7");
    await pick("Удивляка");
    await move("E1");
    await p.keyboard.press("Escape");
    await pick("Хаос");
    await move("E9");
    await p.mouse.move(8, 230);
    await shot("wounded");
    await click("end");
    await click("yes");
    await shot("group");
    await click("skip");
    await click("again");
    await local();
    await configure(16, 40, 5);
    await pick("Котик228");
    await move("D4");
    await p.mouse.move(6, 250);
    await shot("/tmp/large");
    await click("chat");
    await click("many");
    await click("many");
    await click("done");
    await click("next");
    await click("prev");
    await click("restart");
    await click("yes");
    await p.waitForSelector(".blackout p");
    assert.match(await p.innerText(".blackout p"), /20%/);
    await p.waitForSelector(".blackout", { state: "detached" });
    await click("gear");
    await p.uncheck("[name=keys]");
    await click("save");
    await p.keyboard.press("F3");
    assert.equal(await p.locator("#roster").count(), 0);
    await click("gear");
    await p.check("[name=keys]");
    await click("save");
    console.log(
      "PASS поле, курсор, флаги, 52 участника, перезапуск, отключение клавиш",
    );
    await soloSetup();
    await p.waitForTimeout(540);
    await shot("alarm");
    await click("talk");
    await p.locator("#roster button").last().click();
    await click("done");
    await p.waitForSelector("#clock", { state: "detached" });
    await p.locator(".person").click();
    await change("A3");
    await move("A3");
    await p.waitForSelector("#clock");
    await click("join");
    await p.locator(".person").click();
    assert.equal(await p.locator("#cursor .dig").count(), 1);
    await move("A4");
    await move("D4");
    await change("A3");
    await move("A3");
    await change("A3");
    await move("A3");
    await p.waitForSelector("#nextField");
    await shot("/tmp/soloViewer");
    await click("finish");
    await p.waitForSelector("#roll");
    await shot("photo");
    assert(!(await p.innerText(".photo")).includes("Пельмень"));
    await click("skip");
    await click("again");
    assert.equal(await p.locator(".person").count(), 0);
    console.log(
      "PASS набор, последняя попытка, спасение, победа, фото, титры, новая сессия",
    );
  }
  if (!part || part === "solo") {
    await soloSetup(30);
    await p.waitForSelector(".grab");
    await p.locator(".film").evaluate((el) => {
      for (const a of el.getAnimations({ subtree: true })) {
        a.pause();
        a.currentTime = 835;
      }
    });
    await shot("hand");
    await p
      .locator(".film")
      .evaluate((el) =>
        el.getAnimations({ subtree: true }).forEach((a) => a.play()),
      );
    await p.waitForSelector(".film", { state: "detached" });
    await change("B4");
    await move("B4");
    await change("A4");
    await move("A4");
    await move("A3");
    await move("D4");
    await p.waitForSelector(".victory");
    await p.waitForTimeout(1700);
    await shot("alone");
    assert.match(await p.innerText(".victory"), /Какой ценой/);
    await soloSetup();
    await click("close");
    await p.waitForSelector(".film");
    await p.waitForSelector(".film", { state: "detached" });
    await move("B4");
    await p.waitForSelector(".take");
    await p.waitForTimeout(680);
    await shot("defeat");
    await p.waitForSelector("#roll");
    await click("skip");
    console.log(
      "PASS таймер, рука, безопасные флаги стримера, победа и поражение",
    );
  }
  if (!part || part === "chat") {
    await local();
    await configure(4, 3, 1);
    await pick("Пиксель");
    await move("A1");
    await move("B3");
    await pick("Котик228");
    await move("A3");
    await move("A4");
    await move("D4");
    await p.waitForSelector(".victory");
    await shot("final");
    await click("nextField");
    assert.equal(await p.locator(".person").count(), 11);
    await click("chat");
    await p.locator("#roster button").filter({ hasText: "!play" }).click();
    await click("done");
    assert.equal(await p.locator(".person").count(), 12);
    assert.equal(await p.locator(".person .crawl").count(), 1);
    await pick("Пиксель");
    await move("A1");
    await cell("B3").hover();
    await shot("/tmp/teeth");
    await twitchFlow();
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await shot("/tmp/failure");
  throw e;
} finally {
  console.log("Ошибки браузера", errors);
  await browser.close();
  await vite.close();
}
