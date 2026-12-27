import test from "node:test";
import assert from "node:assert/strict";
import { Game, defaults } from "../game.ts";
import { ChatFilter } from "../twitch.ts";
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
test("обычный флаг на безопасной клетке мешает победе", () => {
  const g = setup(),
    p = g.people[0];
  dig(g, 0);
  g.act(8, p, true);
  dig(g, 8);
  dig(g, 12);
  dig(g, 15);
  assert.equal(g.left, 1);
  assert.equal(p.damage, 0);
  g.act(8, p, true);
  dig(g, 8);
  assert.equal(g.phase, "won");
});
test("опасный флаг одинаково взрывается, снятие бесплатно, мина остаётся", () => {
  const g = setup(2, { danger: true }),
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
  assert.equal(p.damage, 4);
  assert(!p.ready);
  assert.equal(g.cells[10].adj, 3);
});
test("повторные установки, две попытки за одну сирену и окончательная смерть", () => {
  const g = setup(1, { danger: true }),
    p = g.people[0];
  dig(g, 0);
  for (let d = 1; d <= 5; d++) {
    assert.equal(g.act(8, p, true), "blast");
    assert.equal(p.damage, d);
    if (d >= 3) {
      assert(g.waiting);
      assert.deepEqual(g.cells[8].fallen, [p]);
      g.tick(3);
      g.command(p.name, "!play");
      if (d < 5) {
        assert(p.ready);
        assert.equal(g.cells[8].fallen.length, 0);
        assert(g.cells[8].debris);
      }
    }
    if (d !== 5) assert.equal(g.act(8, p, true), "remove");
  }
  assert.equal(g.time, 51);
  assert.equal(p.returns, 2);
  assert(p.dead);
  g.start();
  g.command(p.name, "!play");
  assert(!p.ready);
});
test("лопата, блокировка повторного входа, возвращение на новом поле, память травм", () => {
  const g = setup(2),
    p = g.people[0];
  dig(g, 0);
  dig(g, 9);
  assert.equal(p.damage, 4);
  assert(!p.ready);
  g.command(p.name, "!leave");
  g.command(p.name, "!play");
  assert(!p.ready);
  assert.equal(g.cells[9].fallen[0], p);
  for (const i of [8, 12, 15]) dig(g, i);
  g.command(p.name, "!play");
  g.start();
  assert(p.ready);
  assert.equal(p.damage, 4);
  assert(!g.cells[9].fallen.length);
  dig(g, 0);
  dig(g, 9);
  assert(p.dead);
});
test("помощь до истечения таймера, повторная сирена и победа спасителя", () => {
  const g = setup();
  dig(g, 0);
  dig(g, 9);
  g.tick(41);
  g.command("Лиса", "!play");
  assert.equal(g.time, 19);
  assert(!g.waiting);
  g.tick(19);
  dig(g, 13);
  assert(g.waiting);
  assert.equal(g.time, 60);
  g.command("Мышь", "!play");
  for (const i of [8, 12, 15]) dig(g, i);
  assert.equal(g.phase, "won");
  assert.equal(g.people.at(-1).saves, 1);
});
test("стример, запрет входа, безопасный флаг и победа", () => {
  const g = setup(1, { danger: true });
  dig(g, 0);
  dig(g, 9);
  g.tick(60);
  g.command("Новый", "!play");
  assert.equal(g.people.length, 1);
  assert(g.solo);
  assert.equal(g.act(13, g.host, true), "flag");
  assert.equal(g.host.damage, 0);
  for (const i of [8, 12, 15]) dig(g, i);
  assert.equal(g.phase, "won");
  g.start();
  g.command("Новый", "!play");
  assert.equal(g.available.length, 1);
});
test("первая ошибка стримера завершает сессию", () => {
  const g = setup();
  dig(g, 0);
  dig(g, 9);
  g.close();
  dig(g, 13);
  assert.equal(g.phase, "lost");
  g.command("Новый", "!play");
  assert.equal(g.people.length, 1);
});
test("повторы, поднятие руки, уход, новичок и повторный вход", () => {
  const g = setup(2);
  dig(g, 0);
  g.command("TEST0", "!PLAY");
  assert.equal(g.people.length, 2);
  g.command("Test0", "!me", 10);
  g.command("Test0", "!me", 15);
  assert.equal(g.people[0].hand, 6510);
  g.command("Test0", "!leave");
  g.command("Test0", "!play");
  g.command("Новичок", "!play");
  assert.equal(g.available.length, 3);
  assert.equal(g.first, 0);
});
test("штраф за сброс без новых травм с ограничением в 50%", () => {
  const g = setup(3, { danger: true });
  dig(g, 0);
  g.act(8, g.people[0], true);
  g.start(g.config, true);
  assert.equal(g.black, 20);
  g.start();
  assert.equal(g.black, 20);
  for (let i = 0; i < 9; i++) g.start(g.config, true);
  assert.equal(g.black, 50);
  assert.equal(g.people[0].damage, 1);
});
test("Twitch фильтрует сообщения другого канала, эхо стримера и дубли", () => {
  const seen = [],
    f = new ChatFilter(),
    e = {
      message_id: "abc",
      chatter_user_id: "89",
      chatter_user_name: "Лиса",
      broadcaster_user_id: "1",
      message: { text: " !PLAY " },
    };
  for (const msg of [
    e,
    e,
    { ...e, message_id: "b", source_broadcaster_user_id: "2" },
    { ...e, message_id: "с", chatter_user_id: "1" },
    { ...e, message_id: "d", message: { text: "!play 123" } },
  ])
    f.receive(msg, "1", (...a) => seen.push(a));
  assert.deepEqual(seen, [["Лиса", "!play", "twitch:89"]]);
});
