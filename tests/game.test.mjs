import test from "node:test";
import assert from "node:assert/strict";
import { Game, defaults } from "../game.ts";
import { ChatFilter, parseLine, channelName } from "../twitch.ts";
const setup = (count = 1, c = {}) =>
  new Game(
    Array.from({ length: count }, (_, i) => "Test" + i),
    { ...defaults, seed: "1", size: 4, mines: 3, ...c },
  );
const dig = (g, i) => g.act(i, g.solo ? g.host : g.available[0]);
test("650 полей, первая область, числа и скрытые клетки", () => {
  for (let size = 4; size <= 16; size++)
    for (let seed = 0; seed < 50; seed++) {
      const g = setup(1, {
        size,
        seed: String(seed),
        mines: 1 + (seed % (size * size - 9)),
        black: seed,
      });
      const first = seed % g.cells.length;
      dig(g, first);
      assert.equal(g.cells[first].adj, 0);
      assert(g.around(first).every((i) => g.cells[i].open));
      assert.equal(g.cells.filter((c) => c.mine).length, g.mines);
      const numbers = g.cells.filter((c) => !c.mine && c.adj);
      assert.equal(
        g.cells.filter((c) => c.black).length,
        Math.round((numbers.length * seed) / 100),
      );
      g.cells.forEach((c, i) => {
        assert.equal(c.adj, g.around(i).filter((k) => g.cells[k].mine).length);
        if (c.black) assert(!c.mine && c.adj > 0);
      });
    }
});
test("код поля воспроизводится", () => {
  const a = setup(),
    b = setup();
  dig(a, 0);
  dig(b, 0);
  assert.deepEqual(a.cells, b.cells);
});
for (const count of [1, 3, 5, 50])
  test("один зритель может выиграть при составе " + count, () => {
    const g = setup(count, { size: 16, mines: 40 });
    dig(g, 0);
    for (let i = 0; i < g.cells.length && !g.ended; i++)
      if (!g.cells[i].mine && !g.cells[i].open) dig(g, i);
    assert.equal(g.phase, "won");
    assert.equal(g.people[0].opened, 216);
  });
test("нельзя поставить флаг до первой клетки или сыграть без зрителя", () => {
  const g = setup();
  assert(g.validate(0, undefined, false));
  assert(g.validate(0, g.people[0], true));
  assert.equal(g.first, -1);
});
test("флаг на безопасной клетке мешает победе", () => {
  const g = setup(),
    p = g.people[0];
  dig(g, 0);
  g.act(8, p, true);
  dig(g, 8);
  dig(g, 12);
  dig(g, 15);
  assert.equal(g.left, 1);
  assert.equal(p.damage, 1);
  g.act(8, p, true);
  dig(g, 8);
  assert.equal(g.phase, "won");
});
test("опасный флаг одинаково взрывается, снятие бесплатно, мина остаётся", () => {
  const g = setup(2),
    p = g.people[0];
  dig(g, 0);
  for (const i of [9, 8]) {
    assert.equal(g.act(i, p, true), "blast");
    assert.equal(g.act(i, p, true), "remove");
  }
  assert.equal(p.damage, 2);
  assert(p.ready);
  assert(g.cells[9].mine);
  assert.equal(dig(g, 9), "boom");
  assert.equal(p.favorite.damage, 4);
  assert(!p.ready);
  assert.equal(g.cells[10].adj, 3);
});
import { cleanMessage } from "../speech.ts";
test("Гостевой вход принимает только ник, разбирает приглашение, проверку связи и ROOMSTATE", () => {
  assert.equal(channelName("  #TwitchDev "), "twitchdev");
  for (const name of [
    "",
    "Твич",
    "a b",
    "a\nJOIN #b",
    "https://twitch.tv/stream",
    "@".repeat(26),
  ])
    assert.equal(channelName(name), "");
  assert.equal(parseLine(":tmi.twitch.tv 001 justin :Hi").command, "001");
  assert.equal(parseLine("PING :tmi.twitch.tv").text, "tmi.twitch.tv");
  assert.equal(
    parseLine("@room-id=1 :tmi.twitch.tv ROOMSTATE #foo").tags["room-id"],
    "1",
  );
});
test("Twitch отбрасывает чужие каналы, дубли, стримера и чужие команды, сохраняет текст", () => {
  const seen = [],
    removed = [],
    f = new ChatFilter(),
    profile = { login: "test", id: "1" };
  const push = (id, text, user = 89, extra = "", channel = "test") => {
    const line = parseLine(
      `@id=${id};display-name=Лиса;room-id=1;user-id=${user}${extra} :lisa!lisa@host PRIVMSG #${channel} :${text}`,
    );
    f.receive(
      line,
      profile,
      (...a) => seen.push(a),
      () => {},
    );
  };
  push("a", " !PLAY ");
  push("a", "!leave");
  push("b", "!play", 89, ";source-room-id=2");
  push("c", "!play", 1);
  push("d", "!play 123");
  push("e", "!me", 89, "", "other");
  push("f", "Ого: я ещё тут!");
  assert.deepEqual(seen, [
    ["Лиса", "!play", "twitch:89", "a"],
    ["Лиса", "Ого: я ещё тут!", "twitch:89", "f"],
  ]);
  for (const raw of [
    "@target-msg-id=f :tmi.twitch.tv CLEARMSG #test :Ого: я ещё тут!",
    "@target-user-id=89 :tmi.twitch.tv CLEARCHAT #test :lisa",
    ":tmi.twitch.tv CLEARCHAT #test",
  ]) {
    f.receive(
      parseLine(raw),
      profile,
      () => {},
      (...a) => removed.push(a),
    );
  }
  assert.deepEqual(removed, [[undefined, "f"], ["twitch:89"], [undefined]]);
});
test("Текст облачка ограничен, без команд, ссылок, повтора символов и невидимых переносов", () => {
  assert.equal(cleanMessage("   привет!\nКак\u202eдела?"), "привет! Как дела?");
  assert.equal(Array.from(cleanMessage("🌟🌙".repeat(35))).length, 64);
  for (const msg of [
    "!play",
    "!rules",
    "www.test.ru",
    "аааааааааааааа",
    "тут https://domain.test",
    "/ban",
  ])
    assert.equal(cleanMessage(msg), "");
});
test("повторные команды, рука, выход и очередь", () => {
  const g = setup(50);
  assert.equal(g.available.length, 12);
  assert.equal(g.queue.length, 38);
  g.command("test0", "!play");
  g.command("Test12", "!play");
  assert.equal(g.people.length, 50);
  g.command("Test1", "!me", 100);
  g.command("Test1", "!me", 120);
  assert.equal(g.people[1].hand, 6600);
  const toy = g.people[1].toy;
  g.command("Test1", "!leave");
  assert.equal(g.people[12].toy, toy);
  assert.equal(g.available.length, 12);
  g.command("Test1", "!play");
  assert.equal(g.queue.at(-1), g.people[1]);
});
test("булавка не даёт безопасно проверять клетки, даже после снятия", () => {
  const g = setup(),
    p = g.people[0],
    t = p.toy;
  dig(g, 0);
  for (let d = 1; d <= 5; d++) {
    assert.equal(g.act(8, p, true), "blast");
    assert.equal(t.damage, d);
    if (d >= 3 && d < 5) {
      assert(g.waiting);
      g.tick(4);
      g.command(p.name, "!play");
      assert.equal(p.toy, t);
      assert.equal(g.time, 60 - 4 * (d - 2));
      assert(!g.cells[8].tags.at(-1).body);
    }
    if (d < 5) assert.equal(g.act(8, p, true), "remove");
  }
  assert(t.dead);
  assert.equal(g.mode, "wood");
  assert.equal(g.crew.length, 6);
  assert(g.waiting);
  g.command(p.name, "!play");
  assert(p.toy.wood);
});
test("история старой бирки, травмы у нового владельца и возвращение души", () => {
  const g = setup(13),
    p = g.people[0],
    t = p.toy;
  dig(g, 0);
  dig(g, 9);
  assert.equal(t.down, 9);
  assert(g.cells[9].tags[0].body);
  assert.equal(p.state, "out");
  [8, 12, 15].forEach((i) => dig(g, i));
  assert.equal(g.phase, "won");
  const before = g.darkness;
  g.start();
  assert.equal(g.people[12].toy, t);
  assert.equal(t.damage, 2);
  assert.equal(t.history.size, 2);
  assert.equal(g.darkness, before);
  g.command(p.name, "!play");
  assert.equal(g.queue[0], p);
  g.command("Test12", "!leave");
  assert.equal(p.toy, t);
});
test("ротация затрагивает только работавших при наличии очереди", () => {
  const g = setup(18);
  [0, 8, 12, 15].forEach((i) => dig(g, i));
  g.start();
  assert.equal(g.rotated.length, 1);
  assert.equal(g.people[0].state, "out");
  assert.equal(g.available.length, 12);
  const small = setup(2);
  [0, 8, 12, 15].forEach((i) => dig(small, i));
  small.start();
  assert.equal(small.available.length, 2);
});
test("сирену можно пережить неоднократно, помощь засчитывается до закрытия", () => {
  const g = setup();
  dig(g, 0);
  dig(g, 9);
  const d = g.darkness;
  assert(g.waiting);
  g.tick(59);
  g.command("Test0", "!play");
  assert.equal(g.phase, "alarm");
  assert(!g.waiting);
  assert.equal(g.people[0].damage, 2);
  assert.equal(g.cells[9].tags[0].body, false);
  g.tick(1);
  dig(g, 13);
  assert(g.waiting);
  assert.equal(g.alarms, 2);
  assert(g.darkness > d);
  g.command("Бублик", "!play");
  [8, 12, 15].forEach((i) => dig(g, i));
  assert.equal(g.people[1].saves, 1);
  assert.equal(g.phase, "won");
});
for (const win of [true, false])
  test("последний герой · " + (win ? "победа" : "подрыв"), () => {
    const g = setup();
    dig(g, 0);
    dig(g, 9);
    g.tick(60);
    assert(g.solo);
    assert.equal(g.darkness, 1);
    assert.equal(g.command("Ещё", "!play"), "Набор окончен");
    assert.equal(g.act(13, g.host, true), "flag");
    assert.equal(g.host.damage, 0);
    if (win) [8, 12, 15].forEach((i) => dig(g, i));
    else dig(g, 14);
    assert.equal(g.outcome, win ? "alone" : "lost");
  });
test("пустая смена и перезапуски", () => {
  const g = setup(0);
  g.checkReserve();
  assert(g.waiting);
  g.close();
  assert(g.solo);
  for (let i = 0; i < 20; i++) g.start(g.config, true);
  assert.equal(g.black, 50);
  assert.equal(g.mode, "solo");
});
const exhausted = (n = 1) => {
  const g = setup(n);
  for (const t of g.crew) {
    t.damage = 5;
    if (t.owner) {
      t.owner.state = "out";
      t.owner.toy = undefined;
      t.owner = undefined;
    }
  }
  g.checkReserve();
  assert.equal(g.mode, "wood");
  for (const t of g.crew) {
    t.damage = 5;
    if (t.owner) {
      t.owner.state = "out";
      t.owner.toy = undefined;
      t.owner = undefined;
    }
  }
  g.checkReserve();
  return g;
};
test("последний набор после деревянной коробки", () => {
  const g = exhausted();
  assert(g.finalRecruit);
  g.close();
  assert(g.solo);
  const k = exhausted();
  k.command("Лис", "!play");
  k.command("Мышь", "!play");
  k.command("Тень", "!play");
  k.tick(60);
  assert.equal(k.mode, "chat");
  assert.equal(k.group.length, 2);
  k.act(0, k.hero);
  k.act(9, k.hero);
  assert(k.solo);
});
test("ЧАТ завершает текущее и следующее поле", () => {
  const g = exhausted(40);
  assert.equal(g.mode, "chat");
  assert.equal(g.group.length, 11);
  for (let n = 0; n < 2; n++) {
    if (n) g.start();
    [0, 8, 12, 15].forEach((i) => g.act(i, g.hero));
    assert.equal(g.phase, "won");
  }
  assert.equal(g.outcome, "collective");
});
test("события и обмен на 13-м поле", () => {
  const g = setup(3);
  assert.deepEqual(g.deal(), []);
  for (let k = 1; k <= 13; k++) {
    [0, 8, 12, 15].forEach((i) => dig(g, i));
    assert.equal(g.offer, k === 13);
    if (k === 2) assert.equal(g.deal(() => 0.1).length, 2);
    if (k < 13) g.start();
  }
  g.declinedAt = g.wins;
  g.start();
  assert.equal(g.mines, 4);
});
test("защита, заплатка, привязка, булавка и отражение", () => {
  const g = setup(3, { size: 9, mines: 10 });
  g.start(g.config, false, ["torn", "shield", "lock"]);
  dig(g, 40);
  g.shield = true;
  assert.equal(g.act(14, g.people[0], true), "protected");
  assert(g.around(14).every((i) => g.cells[i].open || g.cells[i].known));
  assert.equal(g.people[0].damage, 0);
  assert(g.validate(5, g.people[1], false));
  g.start(g.config, false, ["mirror"]);
  dig(g, 27);
  assert(g.cells[35].open);
  assert.equal(g.hits, 0);
  g.start(g.config, false, ["patch"]);
  g.available[0].toy.damage = 2;
  dig(g, 40);
  const patch = g.cells.findIndex((c) => c.patch && !c.open);
  if (patch >= 0) dig(g, patch);
  assert(g.people[0].damage < 2);
});
test("путь всегда возможен и крестик считает только четыре стороны", () => {
  for (let seed = 0; seed < 80; seed++) {
    const g = setup(3, { size: 8, mines: 24, seed: String(seed) });
    g.start(g.config, false, ["path", "cross"]);
    dig(g, seed % 64);
    g.cells.forEach((c, i) => {
      assert(c.adj <= 4);
      if (!g.ended && !c.mine && !c.open) dig(g, i);
    });
    assert.equal(g.phase, "won");
    assert([...g.path].some((i) => i % g.n === g.n - 1));
  }
});
test("100 зрителей проходят весь путь от первой булавки до общего тела без ручного изменения состояния", () => {
  const g = setup(100);
  dig(g, 0);
  let actions = 0;
  while (!g.closed && actions++ < 210) {
    const p = g.available[0];
    assert(p);
    const result = g.act(8, p, true);
    assert(["blast", "remove"].includes(result));
    assert(g.available.every((q) => q.toy.owner === q));
    assert.equal(
      new Set(g.available.map((q) => q.toy)).size,
      g.available.length,
    );
  }
  assert.equal(g.mode, "chat");
  assert.equal(g.hits, 78);
  assert.equal(g.toys.filter((t) => t.dead).length, 18);
  assert.equal(g.group.length, 25);
  assert.equal(g.command("Новичок", "!play"), "Набор окончен");
  g.act(8, g.hero, true);
  for (let field = 0; field < 2; field++) {
    if (field) g.start();
    [0, 8, 12, 15].forEach((i) => g.act(i, g.hero));
  }
  assert.equal(g.outcome, "collective");
});
test("после победы освещение частично восстанавливается", () => {
  const g = setup(2);
  dig(g, 0);
  const p = g.available[0];
  g.act(9, p, true);
  g.act(13, p, true);
  const after = g.darkness;
  assert(after > 0);
  [8, 12, 15].forEach((i) => dig(g, i));
  assert(g.darkness > 0 && g.darkness < after);
  const remaining = g.darkness;
  g.start();
  assert.equal(g.darkness, remaining);
  assert.equal(g.people[0].damage, 2);
});
test("прерванная смена не чинит игрушку и сохраняет условие", () => {
  const g = setup(3);
  g.start(g.config, false, ["pattern"]);
  dig(g, 0);
  g.act(9, g.available[0], true);
  g.start(g.config, true);
  assert(g.has("pattern"));
  assert.equal(g.black, 20);
  assert.equal(g.people[0].damage, 1);
  assert.equal(g.first, -1);
  assert(g.cells.every((c) => !c.open && !c.flag));
});
import { Spring, grip, rad } from "../kinematics.ts";
test("раскачивание нити одинаково при 30, 60 и 144 кадрах в секунду", () => {
  const simulate = (hz) => {
    const s = new Spring();
    s.reset(1360);
    s.speed = -247;
    for (let i = 0; i < hz / 6; i++) s.step(172, 1 / hz, 18, 0.54);
    return s;
  };
  const base = simulate(30);
  for (const fps of [60, 144]) {
    const other = simulate(fps);
    assert(Math.abs(other.value - base.value) < 1e-7);
    assert(Math.abs(other.speed - base.speed) < 1e-7);
  }
});
test("после подрыва голова и пружина успокаиваются без накопления ошибки", () => {
  const s = new Spring();
  s.speed = -930;
  for (let i = 0; i < 90; i++) s.step(0, 1 / 60, 14, 0.45);
  assert(Math.abs(s.value) < 0.01);
  s.reset(170);
  assert.equal(s.speed, 0);
  assert.equal(s.step(170, 0.08, 54, 0.86), 170);
});
test("при смене стороны кисть остаётся на рукоятке", () => {
  for (const side of [-1, 1])
    for (const y of [-54, -66, -85]) {
      const x = side * 50,
        pose = grip(x, y, side);
      const wristX = x - Math.sin(pose.arm * rad) * pose.length,
        wristY = y + Math.cos(pose.arm * rad) * pose.length;
      const distance = Math.hypot(wristX, wristY);
      assert(distance >= 47.99 && distance <= 66.01);
      assert(Math.abs(wristX - distance * Math.sin(pose.tool * rad)) < 0.001);
      assert(Math.abs(wristY + distance * Math.cos(pose.tool * rad)) < 0.001);
    }
});
import { placement } from "../kinematics.ts";
test("курсор меняет сторону из-за числа под биркой и сжимается в окружении подсказок", () => {
  const left = { x: 422, y: 430, radius: 25 },
    right = { x: 578, y: 430, radius: 25 };
  assert.deepEqual(placement(500, 400, [right]), {
    left: true,
    small: false,
    overlap: false,
  });
  assert.equal(placement(500, 400, [left], true).left, false);
  const crowded = placement(500, 400, [left, right]);
  assert(crowded.small && crowded.overlap);
  assert(!placement(500, 400, []).small);
  assert(placement(500, 400, [], true).left);
});
test("!me в банке называет место, не меняя порядок, и имеет задержку", () => {
  const g = setup(16),
    order = g.queue.map((p) => p.id);
  assert.match(g.command("Test14", "!me", 1000), /очереди 3/);
  assert.match(g.command("Test14", "!me", 1050), /уже/);
  assert.deepEqual(
    g.queue.map((p) => p.id),
    order,
  );
  g.command("Test6", "!leave");
  assert.match(g.command("Test14", "!me", 8600), /очереди 2/);
});

import { existsSync } from "node:fs";
import { figure, material } from "../art.ts";
import { toyNames } from "../game.ts";

test("у каждой куклы своё лицо, у всех 12 тканевых свой костюм", () => {
  const faces = new Set();
  const costumes = new Set();
  for (let kind = 0; kind < toyNames.length; kind++) {
    const html = figure({ kind, damage: 0 });
    const image = (cls) =>
      html.match(new RegExp('class="' + cls + '" src="([^"]+)"'))?.[1];
    faces.add(image("face"));
    if (kind < 12) costumes.add(image("trunk part"));
    for (const [, path] of html.matchAll(/src="([^"]+)"/g)) {
      assert(existsSync(new URL("../public" + path, import.meta.url)), path);
    }
  }
  assert.equal(faces.size, toyNames.length);
  assert.equal(costumes.size, 12);
});
test("повреждения всех фигурок оставляют правильное число деталей", () => {
  for (let kind = 0; kind < toyNames.length; kind++) {
    for (let damage = 0; damage <= 5; damage++) {
      const html = figure({ kind, damage }, "carry");
      assert.equal(
        [...html.matchAll(/class="(?:left|right)(?:Arm|Leg) part"/g)].length,
        Math.max(0, 4 - damage),
      );
      if (damage < 4)
        assert(
          html.includes(
            'leftArm part" src="/art/kit' + (material(kind) + 1) + '.webp"',
          ),
        );
      if (damage >= 4) assert(!html.includes("leftArm"));
    }
  }
});
