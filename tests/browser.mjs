import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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
async function configure(size, mines, seed, danger = false, speed = 1) {
  await click("gear");
  for (const [k, v] of Object.entries({ mines, size, seed }))
    await p.fill("[name=" + k + "]", String(v));
  await p.selectOption("[name=speed]", String(speed));
  await p.locator("[name=danger]").setChecked(danger);
  if (size === 9) await shot("/tmp/options");
  await click("save");
  await p.waitForSelector("#options", { state: "detached" });
}
async function soloSetup(speed = 1) {
  await p.reload();
  await click("chat");
  await click("empty");
  await click("one");
  await click("done");
  await configure(4, 3, 1, true, speed);
  await p.locator(".person").click();
  await move("A1");
  await move("B3");
  await p.waitForSelector("#clock");
}
async function twitchFlow() {
  const context = p.context();
  let socket,
    subscriptions = 0,
    challenge = "";
  const user = {
    id: "42",
    login: "test_stream",
    profile_image_url:
      'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
  };
  await context.route(
    "https://id.twitch.tv/oauth2/authorize**",
    async (route) => {
      const params = new URL(route.request().url()).searchParams;
      assert.equal(params.get("scope"), "user:read:chat");
      assert.equal(params.get("code_challenge_method"), "S256");
      challenge = params.get("code_challenge");
      const url =
        params.get("redirect_uri") +
        "?code=test-code&state=" +
        params.get("state");
      await route.fulfill({ status: 302, headers: { location: url } });
    },
  );
  await context.route("https://id.twitch.tv/oauth2/token", async (route) => {
    const params = new URLSearchParams(route.request().postData());
    assert.equal(
      createHash("sha256")
        .update(params.get("code_verifier"))
        .digest("base64url"),
      challenge,
    );
    assert.equal(params.get("code"), "test-code");
    await route.fulfill({ json: { access_token: "testtoken" } });
  });
  await context.route("https://id.twitch.tv/oauth2/validate", (route) =>
    route.fulfill({
      json: {
        client_id: "testid",
        scopes: ["user:read:chat"],
        user_id: user.id,
      },
    }),
  );
  await context.route("https://api.twitch.tv/helix/users", (route) =>
    route.fulfill({ json: { data: [user] } }),
  );
  await context.route(
    "https://api.twitch.tv/helix/eventsub/subscriptions",
    (route) => {
      const req = route.request();
      assert.equal(req.headers().authorization, "Bearer testtoken");
      assert.deepEqual(req.postDataJSON(), {
        type: "channel.chat.message",
        version: "1",
        condition: { broadcaster_user_id: "42", user_id: "42" },
        transport: { method: "websocket", session_id: "fixture" },
      });
      subscriptions++;
      return route.fulfill({
        status: 202,
        json: { data: [{ status: "enabled" }] },
      });
    },
  );
  await p.routeWebSocket(/^wss:\/\/eventsub/, (ws) => {
    socket = ws;
    ws.send(
      JSON.stringify({
        metadata: { message_type: "session_welcome" },
        payload: { session: { id: "fixture", keepalive_timeout_seconds: 10 } },
      }),
    );
  });
  await p.reload();
  await click("twitch");
  await shot("/tmp/twitch");
  await p.fill("[name=client]", "testid");
  await p.click("#connect button:first-child");
  await p.waitForSelector("#twitch.online");
  assert.equal(subscriptions, 1);
  await click("x");
  await p.waitForSelector("#avatar img");
  const emit = (message_id, text) =>
    socket.send(
      JSON.stringify({
        metadata: {
          message_type: "notification",
          subscription_type: "channel.chat.message",
        },
        payload: {
          event: {
            broadcaster_user_id: "42",
            chatter_user_id: "69",
            chatter_user_name: "Лиса",
            message_id,
            message: { text },
          },
        },
      }),
    );
  emit("1", "!play");
  emit("1", "!leave");
  emit("2", "!me");
  await p.waitForSelector(".person b");
  assert.equal(await p.locator(".person").count(), 1);
  await pick("Лиса");
  emit("3", "!leave");
  await p.waitForSelector("#recruit");
  await socket.close();
  await p.waitForSelector("#twitch:not(.online)");
  await p.waitForSelector("#twitch.online");
  assert.equal(subscriptions, 2);
  await click("twitch");
  await click("disconnect");
  await click("x");
  assert.equal(await p.locator("#twitch.online").count(), 0);
  console.log(
    "PASS OAuth PKCE, аватар, EventSub, !play !me !leave, отключение (имитация Twitch)",
  );
}
try {
  await p.goto("http://127.0.0.1:5198/");
  assert.equal(await p.title(), "Чат, разминируй!");
  if (!part || part === "crew") {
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
    await p.check("[name=danger]");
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
    await p.reload();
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
    await change("D4");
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
    await p.reload();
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
