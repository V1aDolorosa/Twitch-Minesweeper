// Poses relative to rest: time, lift, spine, neck, left & right shoulder,
// optional left and right hip. WAAPI interpolates on the doll's own joints.
type Pose = [number, number, number, number, number, number, number?, number?];
type Routine = [number, ...Pose[]];
const acts: Routine[] = [
  // Заяц flinches, then covers both ears.
  [
    1120,
    [0.11, 5, -4, 8, 10, -14],
    [0.26, -7, 3, -14, 131, -139, 26, -31],
    [0.45, 4, 0, -5, 157, -145],
    [0.65, 3, 1, 12, 141, -116],
    [0.86, 1, 0, -4, 25, -44],
  ],
  // Бублик rocks back in a wheezing giggle.
  [
    940,
    [0.18, -4, -7, -11, -38, 42],
    [0.28, 2, -5, 5, -48, 50],
    [0.4, -3, -3, -9, -41, 43],
    [0.51, 2, 1, 3, -45, 45],
    [0.64, -4, 4, -9, -40, 40],
    [0.77, 2, 0, 4, -34, 34],
  ],
  // Уголёк licks a paw.
  [
    1420,
    [0.24, 0, 6, 13, 0, 91],
    [0.37, 3, 8, 20, -12, 122],
    [0.5, 0, 5, 9, 0, 91],
    [0.63, 3, 8, 20, -12, 122],
    [0.77, 0, 3, 2, 0, 90],
  ],
  // Рыжий gasps.
  [
    1050,
    [0.23, -4, 2, 11, -68, 68],
    [0.4, 1, -3, -14, -103, 104, 17, -14],
    [0.68, 1, -2, -9, -101, 104],
  ],
  // Проф pushes his spectacles up with his right hand.
  [
    1270,
    [0.19, 2, 3, 15, 1, -32],
    [0.35, 4, 8, 19, 3, -166],
    [0.51, -3, 5, 5, -3, -161],
    [0.68, -1, 3, -3, -6, -141],
    [0.81, 1, 0, 5, 0, -24],
  ],
  // Шов shivers in his hood.
  [
    1030,
    ...Array.from(
      { length: 8 },
      (_, i): Pose => [
        0.16 + i * 0.09,
        4,
        i % 2 ? 2 : -2,
        i % 2 ? -6 : 6,
        -56,
        56,
      ],
    ),
  ],
  // Снег cocks an ear, then nods the bell.
  [
    1480,
    [0.18, -1, -6, -21, 19, 2],
    [0.42, -2, -4, -22, 16, 4],
    [0.62, 5, 2, 11, -2, -14],
    [0.76, -1, 2, -6, 2, -8],
    [0.85, 1, 0, 2, 0, 0],
  ],
  // Мох crouches and jumps.
  [
    830,
    [0.25, 9, 1, 6, 16, -16, 20, -20],
    [0.48, -24, -5, -9, 84, -74, -38, 40],
    [0.67, 5, 4, 10, 10, -8, 27, -26],
    [0.79, -4, -2, -3, 0, 2],
  ],
  // Персик offers a hug.
  [
    1450,
    [0.14, 3, 4, 6, -23, 23],
    [0.35, -5, -4, 14, 74, -74, 12, -12],
    [0.71, -3, 2, -10, 68, -68],
    [0.89, 1, 0, 1, -6, 6],
  ],
  // Ирис flaps both arms like wings.
  [
    1060,
    [0.12, 2, 2, 8, 38, -33],
    [0.27, -8, 6, -10, 103, -97],
    [0.39, -5, 2, 5, 31, -35],
    [0.54, -12, -5, 7, 108, -99],
    [0.72, -4, -2, -6, 32, -30],
    [0.83, 3, 0, 2, 14, -16],
  ],
  // Док examines the needle at arm's length.
  [
    1530,
    [0.24, 0, -5, -11, 71, 12],
    [0.41, 2, -10, -17, 88, 20],
    [0.66, 1, -8, -5, 77, 25],
    [0.78, 1, -6, -16, 82, 21],
  ],
  // Сумрак pecks twice.
  [
    1180,
    [0.16, -3, -1, 9, 7, -7],
    [0.29, 6, -8, -14, 22, -22],
    [0.45, -2, 0, 11, 6, -6],
    [0.55, 7, 6, 17, 25, -24],
    [0.68, -4, 0, -6, 4, -4],
  ],
  [
    930,
    [0.19, 0, 0, -7, 144, 12],
    [0.69, 0, 0, -7, 144, 12],
    [0.8, 3, 0, 4, 22, 3],
  ],
  [1250, [0.32, 0, 13, 7, -37, 37], [0.7, 0, -13, -7, -37, 37]],
  [930, [0.25, 2, 10, -18, 72, 0, 30, 0], [0.62, 2, -10, 18, 0, -72, 0, -30]],
  [
    940,
    [0.29, 5, 0, 10, -26, 26],
    [0.43, -3, 0, -5, 56, -56],
    [0.76, 0, 0, 0, 39, -39],
  ],
  [
    1040,
    [0.22, -2, -12, 7, 62, -3],
    [0.5, -2, 12, -7, 2, -62],
    [0.81, -2, -7, 5, 40, -2],
  ],
  [
    1610,
    [0.17, 0, 0, -20, 1, -1],
    [0.75, 0, 0, -20, 1, -1],
    [0.79, 0, 0, 12, 1, -1],
  ],
];
const rest: Pose = [0, 0, 0, 0, 0, 0];
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const running = new WeakMap<HTMLElement, Animation[]>();
export function settle(node: HTMLElement) {
  running.get(node)?.forEach((a) => a.cancel());
  running.delete(node);
}
export function perform(node: HTMLElement, kind: number) {
  if (
    reduce.matches ||
    running.has(node) ||
    node.matches(".picked,.vacant,.speaking,:has(.wave)") ||
    !acts[kind]
  )
    return;
  const [duration, ...beats] = acts[kind];
  const keys: Pose[] = [rest, ...beats, [1, 0, 0, 0, 0, 0]];
  const animations: Animation[] = [];
  const stage = document.getElementById("stage")!;
  const anxious = stage.dataset.mood === "3" || stage.dataset.mood === "2";
  const scale = anxious ? 0.66 : 1;
  for (const [i, selector] of [
    ".rig",
    ".head",
    ".leftArm",
    ".rightArm",
    ".leftLeg",
    ".rightLeg",
  ].entries()) {
    const part = node.querySelector<HTMLElement>(selector);
    if (!part || (i >= 4 && !beats.some((p) => p[i + 2]))) continue;
    const frames = keys.map((p) => ({
      offset: p[0],
      transform:
        "translateY(" +
        (i === 0 ? p[1] * scale : 0) +
        "px) rotate(" +
        (p[i + 2] ?? 0) * scale +
        "deg)",
      easing:
        kind >= 12
          ? "cubic-bezier(.1,.79,.31,1.16)"
          : "cubic-bezier(.36,.06,.34,1)",
    }));
    animations.push(
      part.animate(frames, {
        id: "gesture-" + kind,
        duration: duration * (anxious ? 0.77 : 1),
        composite: "add",
      }),
    );
  }
  running.set(node, animations);
  if (animations.length) animations[0].onfinish = () => running.delete(node);
}

let previous = -1;
export function idleCast() {
  if (
    document.hidden ||
    reduce.matches ||
    document.getElementById("shop")!.inert
  )
    return;
  const members = document.querySelectorAll<HTMLElement>(
    ".person:not(.picked,.vacant,:hover)",
  );
  if (!members.length) return;
  const seat =
    (previous +
      1 +
      Math.floor(Math.random() * Math.max(1, members.length - 1))) %
    members.length;
  const node = members[seat];
  if (previous !== seat || Math.random() > 0.6)
    perform(node, Number(node.dataset.kind));
  previous = seat;
}
