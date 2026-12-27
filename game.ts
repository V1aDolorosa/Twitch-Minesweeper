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
export class Player {
  id: number;
  name: string;
  key: string;
  damage = 0;
  present = true;
  out = false;
  moves = 0;
  blasts = 0;
  opened = 0;
  returns = 0;
  saves = 0;
  hand = 0;
  constructor(name: string, id: number, key = "local:" + name.toLowerCase()) {
    this.name = name;
    this.id = id;
    this.key = key;
  }
  get dead() {
    return this.damage >= 5;
  }
  get ready() {
    return this.present && !this.out && !this.dead;
  }
}
export type Cell = {
  adj: number;
  mine: boolean;
  black: boolean;
  open: boolean;
  flag: boolean;
  fallen: Player[];
  debris: number;
  souvenir?: "arm" | "leg" | "crutch" | "thumb";
};
export class Game {
  people: Player[] = [];
  host = new Player("Стример", -1, "host");
  config = { ...defaults };
  n = 9;
  mines = 10;
  seed = "";
  first = -1;
  safe = 0;
  wins = 0;
  penalty = 0;
  detonated = 0;
  alarms = 0;
  get mood() {
    const weight =
      this.people.reduce((s, p) => s + p.damage + (p.dead ? 3 : 0), 0) +
      this.alarms * 3 +
      this.wins * 2 +
      this.penalty / 5;
    return weight >= 14 ? 3 : weight >= 6 ? 2 : weight >= 1 ? 1 : 0;
  }
  cells: Cell[] = [];
  phase: "crew" | "alarm" | "solo" | "won" | "lost" | "credits" = "crew";
  time = 0;
  solo = false;
  rescued = false;
  constructor(names: string[] = [], config = { ...defaults }) {
    this.people = names.map((s, i) => new Player(s, i));
    this.start(config);
  }
  get available() {
    return this.people.filter((p) => p.ready);
  }
  get ended() {
    return ["won", "lost", "credits"].includes(this.phase);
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
    return Math.min(50, this.config.black + this.penalty);
  }
  get waiting() {
    return this.phase === "alarm" && !this.available.length;
  }
  start(config = this.config, restart = false) {
    if (restart) this.penalty = Math.min(50, this.penalty + 5);
    this.config = { ...config };
    const { n, mines } = dimensions(config);
    this.n = n;
    this.mines = mines;
    this.seed = config.seed || Math.random().toString(36).slice(2, 10);
    this.first = -1;
    this.safe = 0;
    this.phase = "crew";
    this.solo = false;
    this.rescued = false;
    this.time = 0;
    this.cells = Array.from({ length: n * n }, () => ({
      mine: false,
      black: false,
      adj: 0,
      open: false,
      flag: false,
      fallen: [],
      debris: 0,
    }));
    for (const p of this.people) p.hand = 0;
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
    if (this.phase === "credits" || this.phase === "lost")
      return "Сессия завершена";
    let p = this.people.find((p) => p.key === key);
    if (cmd === "!leave") {
      if (!p?.present) return "Нет в составе";
      p.present = false;
      p.hand = 0;
      if (this.first >= 0) this.checkReserve();
      return name + " покидает игру";
    }
    if (this.solo && !this.ended) return "Набор окончен";
    if (cmd === "!me") {
      if (!p?.ready || this.ended) return "Сейчас недоступен";
      if (p.hand > now) return "Рука уже поднята";
      p.hand = now + 6500;
      return name + " просится на поле!";
    }
    if (cmd !== "!play") return "Команды !play, !me, !leave";
    if (p?.dead) return "Попыток больше нет";
    if (p?.ready) return "Уже в резерве";
    if (!p) {
      p = new Player(name, this.people.length, key);
      this.people.push(p);
    }
    if (p.out) {
      if (this.first >= 0 && this.phase !== "alarm" && this.phase !== "won")
        return "Дождись набора или конца поля";
      p.out = false;
      p.returns++;
      for (const c of this.cells) c.fallen = c.fallen.filter((q) => q !== p);
    }
    p.present = true;
    if (this.phase === "alarm") this.rescued = true;
    return name + " в резерве";
  }
  checkReserve() {
    if (this.phase === "crew" && !this.available.length) {
      this.alarms++;
      this.phase = "alarm";
      this.time = this.config.seconds;
    }
  }
  close() {
    if (this.phase !== "alarm") return;
    this.time = 0;
    this.solo = this.available.length === 0;
    this.phase = this.solo ? "solo" : "crew";
  }
  tick(seconds: number) {
    if (this.phase !== "alarm") return;
    this.time = Math.max(0, this.time - seconds);
    if (!this.time) this.close();
  }
  around(i: number) {
    const a = [];
    for (
      let j = Math.max(0, i - this.n - 1);
      j <= Math.min(this.cells.length - 1, i + this.n + 1);
      j++
    )
      if (i !== j && Math.abs((i % this.n) - (j % this.n)) <= 1) a.push(j);
    return a;
  }
  generate(i: number) {
    this.first = i;
    const rand = random(this.seed),
      protectedSet = new Set([i, ...this.around(i)]);
    const list = this.cells
      .map((_, j) => j)
      .filter((j) => !protectedSet.has(j));
    for (let m = 0; m < this.mines; m++) {
      const [j] = list.splice(Math.floor(rand() * list.length), 1);
      this.cells[j].mine = true;
      rand(); // Keep existing field codes reproducible.
      for (const k of this.around(j)) this.cells[k].adj++;
    }
    const pool = this.cells.filter((c) => !c.mine && c.adj > 0);
    const hidden = Math.round((pool.length * this.black) / 100);
    for (let b = 0; b < hidden; b++)
      pool.splice(Math.floor(rand() * pool.length), 1)[0].black = true;
  }
  validate(i: number, p: Player | undefined, flag: boolean) {
    const c = this.cells[i];
    if (!c || this.ended || c.open) return "Клетка уже открыта";
    if (!p || !(this.solo ? p === this.host : this.available.includes(p)))
      return "Выбери добровольца";
    if (c.flag) return flag ? "" : "Сначала сними флаг";
    if (flag && this.first < 0) return "Сначала открой первую клетку";
    if (flag && this.flagsLeft <= 0) return "Все флаги на поле";
    return "";
  }
  act(i: number, p: Player, flag = false) {
    const error = this.validate(i, p, flag);
    if (error) return error;
    const c = this.cells[i];
    if (c.flag) {
      c.flag = false;
      return "remove";
    }
    if (this.first < 0) this.generate(i);
    p.hand = 0;
    p.moves++;
    if (flag) {
      c.flag = true;
      if (this.solo) return "flag";
    } else if (c.mine) {
      c.open = true;
      this.detonated++;
    }
    if (flag || c.mine) {
      p.blasts++;
      c.debris++;
      if (this.solo) {
        this.phase = "lost";
        c.fallen.push(p);
        return "boom";
      }
      p.damage = flag ? p.damage + 1 : Math.max(4, p.damage + 1);
      c.souvenir =
        p.damage === 1
          ? "arm"
          : p.damage === 2
            ? "leg"
            : p.damage === 3
              ? "crutch"
              : p.damage === 4
                ? p.id % 3 === 0
                  ? "thumb"
                  : "arm"
                : "leg";
      if (p.damage >= 3) {
        p.out = true;
        c.fallen.push(p);
      }
      this.checkReserve();
      return flag ? "blast" : "boom";
    }
    const todo = [i];
    while (todo.length) {
      const j = todo.pop()!,
        t = this.cells[j];
      if (t.open || t.flag || t.mine) continue;
      t.open = true;
      this.safe++;
      p.opened++;
      if (!t.adj) todo.push(...this.around(j));
    }
    if (!this.left) {
      if (this.rescued && !this.solo) p.saves++;
      this.phase = "won";
      this.wins++;
      this.time = 0;
    }
    return "dig";
  }
}
