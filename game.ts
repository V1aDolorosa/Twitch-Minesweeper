export const defaults = {
  size: 9,
  mines: 10,
  black: 15,
  seconds: 60,
  seed: "",
};
export type Config = typeof defaults;
export function dimensions(c: Config) {
  const n = Math.min(16, Math.max(4, Math.trunc(c.size)));
  return { n, mines: Math.min(n * n - 9, Math.max(1, Math.trunc(c.mines))) };
}
export const coord = (i: number, n: number) =>
  "ABCDEFGHIJKLMNOP"[i % n] + (1 + Math.floor(i / n));
export function random(seed: string) {
  let h = 2166136261;
  for (const char of seed) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rules = {
  torn: [
    "Рваный шов",
    "Первая булавка в клетке раскрывает восемь соседей и показывает мины. Под самой булавкой всё ещё тайна.",
  ],
  mirror: [
    "Зеркальный шов",
    "Распарыватель открывает также отражение клетки слева или справа. Два взрыва считаются одним.",
  ],
  cross: [
    "Крестик",
    "Считай только соседей сверху, снизу, слева и справа. Диагонали сегодня выходные.",
  ],
  path: [
    "От края до края",
    "Соедини левый и правый края цепочкой открытых безопасных клеток. Без диагоналей.",
  ],
  pattern: [
    "Выкройка",
    "На полях указано исходное количество мин в каждом ряду и столбце.",
  ],
  lock: [
    "До последней нитки",
    "Выбранный сотрудник остаётся на работе до победы или выбытия.",
  ],
  shield: [
    "Страховочная нить",
    "Золотая нить защищает от травмы на один ход, даже если повезло.",
  ],
  moth: [
    "Моль",
    "Наведи курсор на моль, пока она не съела цифру. Моль работает без обеда.",
  ],
  patch: [
    "Заплатка",
    "Вскрой заплатку, чтобы вернуть одну деталь. Совпадение цвета не гарантируется.",
  ],
} as const;
export type Rule = keyof typeof rules;
export const ruleIds = Object.keys(rules) as Rule[];
export const toyNames = [
  "Заяц",
  "Бублик",
  "Уголёк",
  "Рыжий",
  "Проф",
  "Шов",
  "Снег",
  "Мох",
  "Персик",
  "Ирис",
  "Док",
  "Сумрак",
  "Солдатик",
  "Матрёшка",
  "Марионетка",
  "Щелкунчик",
  "Утка",
  "Манекен",
  "ЧАТ",
  "Стример",
];
type RecordLine = { moves: number; opened: number; blasts: number };
export class Toy {
  id: number;
  kind: number;
  damage: number;
  slot: number;
  owner?: Player;
  down = -1;
  history = new Map<Player, RecordLine>();
  constructor(id: number, kind: number, slot: number, damage = 0) {
    this.id = id;
    this.kind = kind;
    this.slot = slot;
    this.damage = damage;
  }
  get wood() {
    return this.kind >= 12 && this.kind < 18;
  }
  get dead() {
    return this.damage >= 5;
  }
  get free() {
    return !this.dead && !this.owner && this.down < 0;
  }
  stats(p: Player) {
    if (!this.history.has(p))
      this.history.set(p, { moves: 0, opened: 0, blasts: 0 });
    return this.history.get(p)!;
  }
}
export class Player {
  id: number;
  name: string;
  key: string;
  toy?: Toy;
  favorite?: Toy;
  state: "left" | "active" | "queued" | "out" | "inside" = "left";
  moves = 0;
  blasts = 0;
  opened = 0;
  returns = 0;
  saves = 0;
  hand = 0;
  tenure = 0;
  since = 0;
  constructor(name: string, id: number, key = "local:" + name.toLowerCase()) {
    this.name = name;
    this.id = id;
    this.key = key;
  }
  get ready() {
    return this.state === "active" && !!this.toy;
  }
  get present() {
    return this.state !== "left";
  }
  get damage() {
    return this.toy?.damage ?? 0;
  }
}
export type Tag = { p: Player; toy: Toy; pin: boolean; body: boolean };
export type Cell = {
  adj: number;
  mine: boolean;
  black: boolean;
  open: boolean;
  flag: boolean;
  tags: Tag[];
  torn: boolean;
  known: boolean;
  patch: boolean;
  debris: number;
};
const shuffled = <T>(a: T[], rand: () => number) => {
  const list = a.slice();
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};
export type Mode = "cloth" | "wood" | "chat" | "solo";
export type Outcome = "exchange" | "lost" | "alone" | "collective" | "manual";
export class Game {
  config: Config;
  people: Player[] = [];
  toys: Toy[] = [];
  queue: Player[] = [];
  group: Player[] = [];
  host = new Player("Стример", -1, "host");
  chat = new Player("ЧАТ", -2, "chat");
  mode: Mode = "cloth";
  phase: "crew" | "alarm" | "won" | "lost" | "credits" = "crew";
  outcome?: Outcome;
  time = 0;
  alarms = 0;
  rescued = false;
  detonated = 0;
  penalty = 0;
  first = -1;
  safe = 0;
  n = 9;
  mines = 10;
  wins = 0;
  seed = "";
  cells: Cell[] = [];
  hits = 0;
  relief = 0;
  darkness = 0;
  serial = 0;
  declinedAt = 0;
  chatAt = -1;
  finalRecruit = false;
  jarSeen = false;
  active: Rule[] = [];
  known = new Set<Rule>();
  dealt = new Set<Rule>();
  nextEvent = 3;
  shield = false;
  locked?: Player;
  moth = -1;
  moveNo = 0;
  path = new Set<number>();
  rotated: Player[] = [];
  revivals: { p: Player; cell: number }[] = [];
  private pool: number[];
  private roll: () => number = Math.random;
  constructor(names: string[] = [], config = { ...defaults }) {
    this.config = { ...config };
    this.pool = shuffled([0, 1, 2, 3, 4, 5], Math.random).concat(
      shuffled([6, 7, 8, 9, 10, 11], Math.random),
    );
    this.host.toy = new Toy(-1, 19, 0);
    this.host.state = "active";
    this.start(config);
    for (const n of names) this.command(n, "!play");
  }
  get solo() {
    return this.mode === "solo";
  }
  get closed() {
    return this.solo || this.mode === "chat";
  }
  get available() {
    return this.people
      .filter((p) => p.ready)
      .sort((a, b) => a.toy!.slot - b.toy!.slot);
  }
  get crew() {
    return this.toys.filter((t) =>
      this.mode === "cloth" ? t.kind < 12 : t.wood,
    );
  }
  get ended() {
    return (
      this.phase === "won" || this.phase === "lost" || this.phase === "credits"
    );
  }
  get waiting() {
    return this.phase === "alarm" && !this.available.length;
  }
  get left() {
    return this.n ** 2 - this.mines - this.safe;
  }
  get flagsLeft() {
    return (
      this.mines - this.cells.filter((c) => c.flag || (c.mine && c.open)).length
    );
  }
  get black() {
    return Math.min(
      50,
      this.config.black +
        this.penalty +
        Math.min(15, Math.max(0, this.extra - 2) * 3),
    );
  }
  get extra() {
    return this.declinedAt ? 1 + this.wins - this.declinedAt : 0;
  }
  get mood() {
    return this.darkness > 0.75
      ? 3
      : this.darkness > 0.38
        ? 2
        : this.darkness > 0.08
          ? 1
          : 0;
  }
  get hero() {
    return this.solo ? this.host : this.mode === "chat" ? this.chat : undefined;
  }
  get offer() {
    return (
      this.phase === "won" &&
      this.wins >= 13 &&
      !this.declinedAt &&
      !this.closed
    );
  }
  has(rule: Rule) {
    return this.active.includes(rule);
  }
  private dim(amount: number) {
    const count = Math.max(1, this.crew.length);
    this.darkness = Math.min(
      1,
      this.darkness + amount * (0.029 + 0.103 / count),
    );
  }
  // Body ownership is independent of viewer statistics and of the old labels.
  private release(p: Player, state: "out" | "left") {
    if (p.toy) p.toy.owner = undefined;
    this.queue = this.queue.filter((q) => q !== p);
    p.toy = undefined;
    p.state = state;
    p.hand = 0;
    if (this.locked === p) this.locked = undefined;
  }
  private assign(p: Player, t: Toy) {
    if (t.down >= 0) {
      this.revivals.push({ p, cell: t.down });
      this.cells[t.down]?.tags.forEach((tag) => {
        if (tag.toy === t) tag.body = false;
      });
      t.down = -1;
    }
    t.owner = p;
    t.stats(p);
    p.favorite ??= t;
    p.state = "active";
    p.toy = t;
    p.tenure = 0;
    p.since = this.serial++;
    if (this.phase === "alarm") this.rescued = true;
  }
  private fill(wake = false) {
    if (this.closed || this.finalRecruit) return;
    const free = this.crew
      .filter((t) => !t.dead && !t.owner && (wake || t.free))
      .sort((a, b) => a.damage - b.damage);
    while (this.queue.length && free.length) {
      const p = this.queue.shift()!;
      const pos = p.favorite ? free.indexOf(p.favorite) : -1;
      const t = free.splice(Math.max(0, pos), 1)[0];
      this.assign(p, t);
    }
  }
  command(
    name: string,
    cmd: string,
    now = Date.now(),
    key = "local:" + name.trim().toLowerCase(),
  ) {
    name = name.trim();
    cmd = cmd.trim().toLowerCase();
    if (!/^[\p{L}\p{M}\p{N}_-]{1,30}$/u.test(name)) return "Недопустимый ник";
    if (this.phase === "credits" || this.phase === "lost" || this.outcome)
      return "Смена завершена";
    let p = this.people.find((p) => p.key === key);
    if (cmd === "!leave") {
      if (!p?.present) return "Нет в составе";
      if (p.state === "inside") this.group = this.group.filter((q) => q !== p);
      this.release(p, "left");
      this.fill();
      if (this.mode === "chat" && !this.group.length && !this.ended)
        this.enterSolo();
      if (!this.ended && (this.first >= 0 || this.phase === "alarm"))
        this.checkReserve();
      return name + " покидает игру";
    }
    if (this.closed) return "Набор окончен";
    if (cmd === "!me") {
      if ((!p?.ready && p?.state !== "queued") || this.ended)
        return "Сейчас недоступен";
      if (p.hand > now) return "Рука уже поднята";
      p.hand = now + 6500;
      if (p.state === "queued")
        return p.name + " · место в очереди " + (this.queue.indexOf(p) + 1);
      return name + " просится на поле!";
    }
    if (cmd !== "!play") return "Команды !play, !me, !leave";
    if (p?.ready) return "Уже в резерве";
    if (p?.state === "queued") return "Уже в банке";
    if (!p) {
      p = new Player(name, this.people.length, key);
      this.people.push(p);
      if (this.mode === "cloth" && this.pool.length) {
        const id = this.toys.length;
        this.toys.push(new Toy(id, this.pool.shift()!, id));
      }
    } else p.returns++;
    p.state = "queued";
    this.queue.push(p);
    this.fill(this.phase === "alarm" || this.phase === "won");
    if (this.queue.length) this.jarSeen = true;
    return name + (p.ready ? " в резерве" : " в очереди");
  }
  private alarm() {
    if (this.phase === "alarm") return;
    this.phase = "alarm";
    this.alarms++;
    this.time = this.config.seconds;
    this.dim(0.6);
  }
  checkReserve() {
    if (!this.ended && this.mode === "chat" && !this.group.length)
      this.enterSolo();
    if (this.ended || this.closed || this.available.length) return;
    if (this.crew.length && this.crew.every((t) => t.dead)) {
      if (this.mode === "cloth") {
        this.mode = "wood";
        this.darkness = Math.max(0.56, this.darkness);
        shuffled([0, 1, 2, 2, 3, 4], Math.random).forEach((d, i) =>
          this.toys.push(new Toy(this.toys.length, 12 + i, i, d)),
        );
        this.phase = "crew";
        this.time = 0;
      } else {
        if (!this.finalRecruit && this.queue.length) return this.assemble();
        if (!this.finalRecruit) {
          this.phase = "crew";
          this.finalRecruit = true;
        }
        this.alarm();
        return;
      }
    }
    this.fill(true);
    if (!this.available.length) this.alarm();
  }
  private assemble() {
    const remaining = Math.ceil(this.queue.length / 2);
    this.group = this.queue.splice(0, remaining);
    for (const p of this.queue) p.state = "out";
    this.queue = [];
    this.mode = "chat";
    this.phase = "crew";
    this.time = 0;
    this.finalRecruit = false;
    const power =
      remaining === 1
        ? 1
        : remaining <= 3
          ? 2
          : remaining <= 6
            ? 3
            : remaining <= 10
              ? 4
              : 5;
    const toy = new Toy(this.toys.length, 18, 0, 5 - power);
    this.toys.push(toy);
    this.chat.toy = toy;
    this.chat.state = "active";
    for (const p of this.group) {
      p.state = "inside";
      toy.stats(p);
    }
    this.chatAt = this.wins;
    this.darkness = Math.max(0.86, this.darkness);
    this.locked = undefined;
  }
  private enterSolo() {
    this.mode = "solo";
    this.time = 0;
    this.phase = "crew";
    this.locked = undefined;
    this.darkness = 1;
    this.finalRecruit = false;
    this.shield = false;
  }
  close() {
    if (this.phase !== "alarm") return;
    if (this.finalRecruit && this.queue.length) return this.assemble();
    if (!this.available.length) return this.enterSolo();
    this.time = 0;
    this.phase = "crew";
  }
  tick(seconds: number) {
    if (this.phase !== "alarm") return;
    this.time = Math.max(0, this.time - seconds);
    if (!this.time) this.close();
  }
  private rotate() {
    this.rotated = [];
    this.fill(true);
    const candidates = this.available
      .filter((p) => p.tenure)
      .sort((a, b) => b.tenure - a.tenure || a.since - b.since);
    for (const p of candidates.slice(0, Math.min(3, this.queue.length))) {
      this.rotated.push(p);
      this.release(p, "out");
    }
    this.fill();
    this.crew
      .filter((t) => !t.dead)
      .sort((a, b) => a.slot - b.slot)
      .forEach((t, i) => (t.slot = i));
  }
  deal(rand = Math.random): Rule[] {
    const round = this.wins + 1;
    if (round < this.nextEvent || this.closed) return [];
    const tense = this.available.length < 3 || this.mood === 3;
    const mercy: Rule[] = ["shield", "pattern", "patch", "torn"];
    const draw = (): Rule => {
      if (this.dealt.size === ruleIds.length) this.dealt.clear();
      const pool = ruleIds.filter((r) => !this.dealt.has(r));
      const nicer = pool.filter((r) => mercy.includes(r));
      const list =
        nicer.length && (round === 3 || (tense && rand() < 0.7)) ? nicer : pool;
      const card = list[Math.floor(rand() * list.length)];
      this.dealt.add(card);
      return card;
    };
    this.nextEvent = round + (this.extra >= 5 ? 1 : 2 + Math.floor(rand() * 2));
    const a = draw();
    if (
      rand() < (this.extra >= 7 ? 0.35 : 0.6) &&
      this.dealt.size < ruleIds.length
    )
      return [a, draw()];
    return [a];
  }
  start(config = this.config, restart = false, effects: Rule[] = []) {
    const won = this.phase === "won";
    if (restart) this.penalty = Math.min(50, this.penalty + 5);
    if (won && !this.closed) this.rotate();
    this.config = { ...config };
    if (!restart) this.active = effects.slice();
    if (!restart && this.extra >= 9 && !this.closed && this.active.length === 1)
      this.active.push(this.has("moth") ? "cross" : "moth");
    const { n, mines } = dimensions(config);
    this.n = n;
    this.mines = Math.min(
      n * n - 9,
      mines + Math.min(Math.ceil(mines * 0.35), this.extra),
    );
    if (this.has("mirror"))
      this.mines = Math.max(1, Math.floor(this.mines * 0.8));
    this.seed = config.seed || Math.random().toString(36).slice(2, 10);
    this.first = -1;
    this.safe = 0;
    this.rescued = false;
    this.phase = "crew";
    this.time = 0;
    this.shield = this.has("shield") && !this.solo;
    this.moth = -1;
    this.moveNo = 0;
    this.locked = undefined;
    this.path.clear();
    this.cells = Array.from({ length: n * n }, () => ({
      mine: false,
      black: false,
      adj: 0,
      open: false,
      flag: false,
      tags: [],
      debris: 0,
      known: false,
      torn: false,
      patch: false,
    }));
    for (const t of this.toys) t.down = -1;
    for (const p of this.people) p.hand = 0;
    this.fill();
    this.revivals = [];
    if (!won) this.rotated = [];
  }
  around(i: number, straight = this.has("cross")) {
    const a = [];
    for (
      let j = Math.max(0, i - this.n - 1);
      j <= Math.min(this.cells.length - 1, i + this.n + 1);
      j++
    ) {
      const dx = Math.abs((i % this.n) - (j % this.n));
      if (
        i !== j &&
        dx <= 1 &&
        (!straight || !dx || Math.floor(i / this.n) === Math.floor(j / this.n))
      )
        a.push(j);
    }
    return a;
  }
  mirror(i: number) {
    return i + this.n - 1 - 2 * (i % this.n);
  }
  generate(i: number) {
    this.first = i;
    const rand = random(this.seed),
      protectedSet = new Set([i, ...this.around(i, false)]);
    if (this.has("mirror")) {
      const j = this.mirror(i);
      [j, ...this.around(j, false)].forEach((k) => protectedSet.add(k));
    }
    if (this.has("path")) {
      const y = Math.floor(rand() * this.n);
      for (let x = 0; x < this.n; x++) protectedSet.add(y * this.n + x);
    }
    const list = this.cells
      .map((_, j) => j)
      .filter((j) => !protectedSet.has(j));
    this.mines = Math.min(list.length, this.mines);
    for (let m = 0; m < this.mines; m++) {
      const [j] = list.splice(Math.floor(rand() * list.length), 1);
      this.cells[j].mine = true;
      rand();
      for (const k of this.around(j)) this.cells[k].adj++;
    }
    const pool = this.cells.filter((c) => !c.mine && c.adj > 0);
    const hidden = Math.round((pool.length * this.black) / 100);
    for (let b = 0; b < hidden; b++)
      pool.splice(Math.floor(rand() * pool.length), 1)[0].black = true;
    if (this.has("patch"))
      for (const c of shuffled(pool, rand).slice(0, 3)) c.patch = true;
    this.roll = rand;
  }
  validate(i: number, p: Player | undefined, pin: boolean) {
    const c = this.cells[i];
    if (!c || this.ended || c.open) return "Клетка уже открыта";
    if (
      !p ||
      (this.hero ? this.hero !== p : !p.ready || !this.people.includes(p))
    )
      return "Выбери добровольца";
    if (this.locked && this.locked !== p) return "До последней нитки";
    if (c.flag) return pin ? "" : "Сначала сними булавку";
    if (pin && this.first < 0) return "Сначала распорите первую клетку";
    if (pin && this.flagsLeft <= 0) return "Все булавки на поле";
    return "";
  }
  private connected() {
    this.path.clear();
    const q = this.cells.map((_, i) => i).filter((i) => i % this.n === 0);
    while (q.length) {
      const i = q.pop()!,
        c = this.cells[i];
      if (this.path.has(i) || !c.open || c.mine) continue;
      this.path.add(i);
      q.push(...this.around(i, true));
    }
    return [...this.path].some((i) => i % this.n === this.n - 1);
  }
  private injure(i: number, p: Player, t: Toy, pin: boolean) {
    const c = this.cells[i];
    c.debris++;
    t.damage = Math.min(5, t.damage + (pin ? 1 : 2));
    this.hits++;
    this.dim((pin ? 1 : 2) + (t.dead ? 1.8 : 0));
    if (this.solo) {
      t.damage = 5;
      c.tags.push({ p, toy: t, pin, body: true });
      this.phase = "lost";
      this.outcome = "lost";
      return;
    }
    if (this.mode === "chat") {
      const count = Math.ceil(
        (this.group.length * (pin ? 1 : 2)) / (5 - t.damage + (pin ? 1 : 2)),
      );
      for (const member of this.group.splice(0, count)) member.state = "out";
      if (!t.dead) return;
    } else if (pin && t.damage < 3) return;
    this.release(p, "out");
    t.down = i;
    c.tags.push({ p, toy: t, pin, body: true });
    if (this.mode === "chat") this.enterSolo();
  }
  act(i: number, p: Player, pin = false) {
    const error = this.validate(i, p, pin);
    if (error) return error;
    const c = this.cells[i],
      t = p.toy!;
    if (c.flag) {
      c.flag = false;
      return "remove";
    }
    if (this.first < 0) this.generate(i);
    if (this.has("lock")) this.locked = p;
    this.moveNo++;
    p.hand = 0;
    p.tenure++;
    const contributors = this.mode === "chat" ? [p, ...this.group] : [p];
    const record = (key: keyof RecordLine, value = 1) => {
      for (const who of contributors) {
        who[key] += value;
        if (who !== this.chat) t.stats(who)[key] += value;
      }
    };
    record("moves");
    const before = this.safe;
    const rip = (j: number, spread: boolean) => {
      const todo = [j];
      while (todo.length) {
        const k = todo.pop()!,
          cell = this.cells[k];
        if (cell.open || cell.mine || cell.flag) continue;
        cell.open = true;
        this.safe++;
        if (cell.patch && t.damage) t.damage--;
        if (spread && !cell.adj) todo.push(...this.around(k));
      }
    };
    let impact = -1;
    if (pin) {
      c.flag = true;
      if (this.has("torn") && !c.torn) {
        c.torn = true;
        for (const j of this.around(i, false)) {
          if (this.cells[j].mine) this.cells[j].known = true;
          else rip(j, false);
        }
      }
      if (!this.solo) impact = i;
    } else {
      const targets = this.has("mirror") ? [i, this.mirror(i)] : [i];
      for (const j of targets) {
        const target = this.cells[j];
        if (target.open || target.flag) continue;
        if (target.mine) {
          target.open = true;
          this.detonated++;
          impact = j;
        } else rip(j, true);
      }
    }
    record("opened", this.safe - before);
    let result = pin ? "flag" : "dig";
    if (impact >= 0) {
      record("blasts");
      if (this.shield) result = "protected";
      else {
        this.injure(impact, p, t, pin);
        result = pin ? "blast" : "boom";
      }
    }
    this.shield = this.has("shield") && !this.solo && this.roll() < 0.27;
    if (this.phase === "lost") return result;
    if (this.has("path") ? this.connected() : !this.left) {
      if (this.rescued && p !== this.host)
        for (const person of contributors) person.saves++;
      this.phase = "won";
      this.wins++;
      this.time = 0;
      this.active.forEach((r) => this.known.add(r));
      this.darkness = Math.max(this.darkness * 0.78, this.darkness - 0.09);
      if (this.solo && p === this.host) this.outcome = "alone";
      if (this.mode === "chat" && this.wins >= this.chatAt + 2)
        this.outcome = "collective";
    } else this.checkReserve();
    return result;
  }
}
