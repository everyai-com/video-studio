// Desk computer, ported from the anatomy skill's examples/desk-computer for film. Keys go down as a fixed line is typed onto the CRT; switching it off collapses the picture to a line, then a dot.
// Controls: typed (0..N characters of PHRASE: the key for character i dips over typed ∈ [i, i+1] and the character lands at
// i + 0.5, its bottom), power (1 on → 0 off: the rocker flips, the picture squashes to a line, the line shrinks to a dot, the dot fades).
// The CRT picture is drawn in the plane of the glass with k.sideMatrix; the recesses are clipped to their openings and
// their visible walls are chosen per camera, so the screen holds up when the figure turns. The tube itself (face plate and
// funnel) sits hidden inside the case and comes out through the bezel when the figure explodes.
// (wrapped in a block: check --templates loads every template into one context)
{
const PLATE = { x: -100, y: -84, w: 210, d: 242, r: 10 }, PLATE_H = 10, FOOT_H = 5;
const CASE = { x: -62, y: -62, w: 124, d: 118, r: 8 };
const FRONT = CASE.y + CASE.d, SIDE = CASE.x + CASE.w, BACK = CASE.y, PLINTH_H = 5, TOP = 170, SEAM = FRONT - 12;
const BEZEL = { x0: -48, x1: 48, z0: 68, z1: 158, r: 6, depth: 1.6 };
const CRT = { x0: -40, x1: 40, z0: 77, z1: 150, r: 8, depth: 5 };
const GLASS_Y = FRONT - BEZEL.depth - CRT.depth, CRT_MID = (CRT.z0 + CRT.z1) / 2;
const SLOT = { x0: 8, x1: 46, z0: 45, z1: 50.5, r: 2.4, depth: 4 };
const KB = { x: -76, y: 84, w: 152, d: 58, r: 4 }, KB_Z = 1.6, KB_TOP = 8.6;
const U = 9.2, KEYS_X = -U * 7.5, KEYS_Y = 88.5, DOWN = 2.2;
const ROWS = [
  [['`', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['Backspace', 2]],
  [['Tab', 1.5], ['q', 1], ['w', 1], ['e', 1], ['r', 1], ['t', 1], ['y', 1], ['u', 1], ['i', 1], ['o', 1], ['p', 1], ['[', 1], [']', 1], ['\\', 1.5]],
  [['CapsLock', 1.75], ['a', 1], ['s', 1], ['d', 1], ['f', 1], ['g', 1], ['h', 1], ['j', 1], ['k', 1], ['l', 1], [';', 1], ["'", 1], ['Enter', 2.25]],
  [['Shift', 2.25], ['z', 1], ['x', 1], ['c', 1], ['v', 1], ['b', 1], ['n', 1], ['m', 1], [',', 1], ['.', 1], ['/', 1], ['ShiftRight', 2.75]],
  [['Alt', 1.5], ['Meta', 1.5], [' ', 9], ['NumpadEnter', 1.5], ['AltRight', 1.5]],
];
const ROW_H = [5.6, 5.2, 4.8, 4.4, 4];
// every key's plan, fixed: 58 keys, back row first, left to right
const KEYS = [];
ROWS.forEach((row, r) => {
  let x = KEYS_X;
  for (const [code, width] of row) {
    KEYS.push({ code, r, h: ROW_H[r], plan: { x: x + 0.7, y: KEYS_Y + r * U + 0.7, w: width * U - 1.4, d: U - 1.4, r: 1.4 } });
    x += width * U;
  }
});
const keyIndex = (c) => KEYS.findIndex((key) => key.code === c);
const PHRASE = 'draw it isometric', N = PHRASE.length;
const PRESS = [...PHRASE].map(keyIndex);                       // the key each character comes from
const shownOf = (typed) => Math.max(0, Math.min(N, Math.floor(typed + 0.5)));
// how far key j is down at this value of typed: character i presses its key over typed ∈ [i, i+1], bottom at i + 0.5
const dipOf = (typed, j) => {
  const i = Math.floor(typed), x = typed - i;
  return i >= 0 && i < N && PRESS[i] === j && x > 0 ? DOWN * Math.sin(Math.PI * x) : 0;
};
const PORT = { y: 28, z: 9 };
const COIL = { x: 80, z: 3.6, r: 3.2, from: 44, to: 84, turns: 17 };
const TEXT = { x: CRT.x0 + 6, z: CRT.z0 + 14, size: 5.6, adv: 3.45 };
// the power-off sequence as a pure function of power (1 on → 0 off)
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const screenOf = (power) => {
  const u = 1 - clamp01(power);
  const rocker = 1 - ease(u / 0.08);                              // 1: the "on" half is proud
  const sy = u < 0.08 ? 1 : 1 - 0.988 * ease((u - 0.08) / 0.27);
  const sx = u < 0.35 ? 1 : 1 - ease((u - 0.35) / 0.25);
  const beam = u < 0.08 ? 0 : u < 0.6 ? ease((u - 0.08) / 0.12) : 0;
  const dot = u < 0.58 ? 0 : u < 0.62 ? 1 : 1 - clamp01((u - 0.62) / 0.33);
  const glass = u < 0.6 ? 1 : 1 - ease((u - 0.6) / 0.25);         // the phosphor glow on the glass
  return { u, rocker, sx, sy, beam, dot, glass, led: u < 0.08 ? 1 : 0.15 };
};
const REST = { azimuth: 56, elevation: 30, scale: 1, origin: [0, 0] };   // fixed sort for the feet: the part list never reorders
const byRest = (pts, depthOf) => [...pts].sort((a, b) => depthOf([a[0], a[1], 0], REST) - depthOf([b[0], b[1], 0], REST));
const EMPTY = { fill: '', outline: '', top: '', shades: [] };
const keyTop = (j) => { const { plan, h } = KEYS[j]; return [plan.x + plan.w / 2, plan.y + plan.d / 2, KB_TOP + h]; };

figure({
  name: 'desk-computer',
  width: 600, height: 440,
  bounds: [
    [PLATE.x, PLATE.y, -PLATE_H - FOOT_H], [PLATE.x + PLATE.w, PLATE.y, -PLATE_H - FOOT_H], [PLATE.x, PLATE.y + PLATE.d, -PLATE_H - FOOT_H], [PLATE.x + PLATE.w, PLATE.y + PLATE.d, -PLATE_H - FOOT_H],
    [PLATE.x, PLATE.y, 0], [PLATE.x + PLATE.w, PLATE.y, 0], [PLATE.x, PLATE.y + PLATE.d, 0], [PLATE.x + PLATE.w, PLATE.y + PLATE.d, 0],
    [CASE.x, CASE.y, TOP], [SIDE, CASE.y, TOP], [CASE.x, FRONT, TOP], [SIDE, FRONT, TOP],
  ],
  camera: { azimuth: 56, elevation: 30, pad: 30 },
  stages: ['Base plate', 'Case', 'Tube', 'Screen', 'Switch and port', 'Keyboard', 'Keys', 'Cord'],
  assemblies: {
    base: { move: [0, 0, -44] },
    case: { move: [0, -34, 40] },
    crt: { move: [0, 70, 26] },
    keyboard: { move: [0, 58, -4] },
    keycaps: { move: [0, 58, 34] },
    cord: { move: [44, 14, 0] },
  },
  explodeOrder: ['keycaps', 'keyboard', 'cord', 'crt', 'case', 'base'],
  controls: {
    typed: { value: N, min: 0, max: N },     // characters of PHRASE typed; the fraction is the key on its way down and up
    power: { value: 1, min: 0, max: 1 },     // 1 on, 0 off: the picture collapses to a line, then a dot
  },
  focus: {
    screen: [0, FRONT, CRT_MID],
    key: keyTop(keyIndex('i')),
    keyboard: [0, KB.y + KB.d / 2, KB_TOP + 4],
    switch: [SIDE + 2, CASE.y + 14, 20],
  },
  meta: {
    PHRASE, N, shownOf, dipOf, screenOf,
    keyOf: (c) => keyIndex(c),
    readout(v) {
      const s = screenOf(v.power), n = shownOf(v.typed), i = Math.floor(v.typed), x = v.typed - i;
      if (s.u >= 0.999) return 'off';
      if (s.u > 0.001) return 'switching off';
      const down = i >= 0 && i < N && x > 0 ? PHRASE[i] : '';
      return `on · ${n} chars${down ? ` · key ${down === ' ' ? 'space' : down}` : ''}`;
    },
    caption: 'An all-in-one desk computer: each key goes down as its character is typed onto the CRT, and switching it off collapses the picture to a line, then a dot.',
  },

  draw(f, v) {
    const { k, P } = f, at = f.at;
    const { sinA, cosA, sinE, cosE } = k.cameraOf(P);
    const frontSeen = sinA > 0.02, backSeen = sinA < -0.02, sideSeen = cosA > 0.02, leftSeen = cosA < -0.02;
    const tag = `${P.azimuth.toFixed(2)}_${P.elevation.toFixed(2)}`.replace(/[.-]/g, 'p');
    const planeOf = (y) => k.sideMatrix([0, y], 0, P, 'left');                    // the x-z plane at y: local (x, -z)
    const flat = (x0, z0, x1, z1, r, steps = 6) => k.pathOf(k.roundedPlan({ x: x0, y: z0, w: x1 - x0, d: z1 - z0, r }, steps).map(([x, z]) => [x, -z]), true);
    const sideSlot = (x, y, z0, z1, half = 0.8) => k.pathOf(k.roundedPlan({ x: y - half, y: z0, w: half * 2, d: z1 - z0, r: half }, 4).map(([y2, z]) => at([x, y2, z])), true);
    const st = screenOf(v.power);
    const n = shownOf(v.typed);

    // a rounded opening cut into the face at y, depth deep: its visible walls for this camera, then the back plane
    function recess(R, y, depth, id, back, backFill, inside = '') {
      const ring = k.roundedPlan({ x: R.x0, y: R.z0, w: R.x1 - R.x0, d: R.z1 - R.z0, r: R.r }, 6);
      const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
      const tops = [], sides = [[], [], [], []];
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length];
        const len = Math.hypot(bx - ax, bz - az) || 1;
        let [nx, nz] = [(bz - az) / len, -(bx - ax) / len];
        if (nx * (cx - (ax + bx) / 2) + nz * (cz - (az + bz) / 2) < 0) [nx, nz] = [-nx, -nz];
        if (nx * cosA * cosE + nz * sinE <= 1e-6) return;                          // this wall faces away
        const quad = k.pathOf([at([ax, y, az]), at([bx, y, bz]), at([bx, y - depth, bz]), at([ax, y - depth, az])], true);
        if (nz > 0.7) tops.push(quad);
        else sides[Math.min(3, Math.max(0, Math.floor(((nx * -sinA + 1) / 2) * 4)))].push(quad);
      });
      const shape = flat(R.x0, R.z0, R.x1, R.z1, R.r);
      const cid = `dc-${id}-${tag}`;
      return [
        `<clipPath id="${cid}"><path transform="${planeOf(y)}" d="${shape}"/></clipPath>`,
        `<g clip-path="url(#${cid})">`,
        `<g transform="${planeOf(y - depth)}"><path style="fill:var(${backFill});stroke:none" d="${shape}"/>${back}<path class="iso-line" data-tone="faint" d="${shape}"/></g>`,
        tops.length ? `<path class="iso-top" d="${tops.join('')}"/>` : '',
        ...sides.map((d, s) => (d.length ? `<path class="iso-shade" data-shade="${s}" d="${d.join('')}"/>` : '')),
        inside,
        `</g>`,
        `<g transform="${planeOf(y)}"><path class="iso-line" data-tone="lo" d="${shape}"/></g>`,
      ].join('');
    }

    // ------------------------------------------------------------------ base plate
    f.stage('Base plate').assembly('base');
    const shadow = f.halo(PLATE, -PLATE_H - FOOT_H, PLATE_H);
    for (const [x, y] of byRest(k.corners(PLATE, 22), k.depthOf)) {
      f.cyl(x, y, 7, -PLATE_H - FOOT_H, 1.6, { steps: 28, tone: 'lo' });
      f.cyl(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, { steps: 28 });
    }
    f.slab(PLATE, -PLATE_H, PLATE_H, { steps: 8, bevel: 1.6, first: true, shadow });
    f.line(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: 'lo' });
    const screws = k.corners(PLATE, 10);
    f.line(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(''), { tone: 'lo' });
    f.dots(screws.map(([x, y]) => [x, y, 0]), { size: 0.5 });
    const label = { x: -88, y: 144, w: 40, d: 9, r: 1.2 };
    f.slab(label, 0, 0.8, { steps: 3, tone: 'lo', crease: 'none' });
    f.line([30, 22].map((w, i) => k.lineOnTop([label.x + 4, label.y + 3 + i * 3], [label.x + 4 + w, label.y + 3 + i * 3], 0.8, P)).join(''), { tone: 'lo', free: true });
    f.dots([[label.x + label.w - 3, label.y + label.d / 2, 0.8]], { size: 0.45 });

    // ------------------------------------------------------------------ the tube: hidden in the case until it explodes
    // (bias: when the camera turns and boxes interpenetrate, it always paints before the case that hides it)
    f.stage('Tube').assembly('crt');
    const TUBE = { o: [0, GLASS_Y, CRT_MID], a: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] };
    f.lathe([[6, 33], [9, 32], [22, 27], [38, 17], [48, 11], [54, 8], [70, 8], [71, 6.6], [77, 6.6], [78, 4]], TUBE, { tone: 'mid', bias: -1e4 });
    const face = k.roundedPlan({ x: CRT.x0, y: CRT.z0 - CRT_MID, w: CRT.x1 - CRT.x0, d: CRT.z1 - CRT.z0, r: CRT.r }, 6);
    f.bar(TUBE, face, 0, 6, { tone: 'mid', bias: -1e4 });
    f.line(k.pathOf(face.map(([x, z]) => at([x, GLASS_Y - 3, CRT_MID + z])), true), { tone: 'faint' });

    // ------------------------------------------------------------------ case
    f.stage('Case').assembly('case');
    const caseShadow = f.halo(CASE, 0, 8);
    f.slab(k.insetPlan(CASE, 3), 0, PLINTH_H, { steps: 8, tone: 'lo' });
    f.slab(CASE, PLINTH_H, TOP - PLINTH_H, { steps: 8, bevel: 1.6, shadow: caseShadow });
    const handle = { x: -42, y: CASE.y + 7, w: 84, d: 11, r: 5.5 };
    f.line(k.planOutline(handle, TOP, P, 8), { tone: 'lo' });
    f.line(k.planOutline(k.insetPlan(handle, 2.2), TOP, P, 8), { tone: 'faint' });
    f.line(Array.from({ length: 7 }, (_, i) => k.planOutline({ x: -34, y: CASE.y + 27.3 + i * 3.4, w: 68, d: 1.4, r: 0.7 }, TOP, P, 4)).join(''), { tone: 'faint' });
    f.line(k.lineOnTop([CASE.x, SEAM], [SIDE, SEAM], TOP, P), { tone: 'lo' });
    const rowOf = (from, to) => Array.from({ length: Math.floor((to - from) / 3.2 + 1e-9) + 1 }, (_, i) => from + i * 3.2);
    if (sideSeen) {
      f.line(k.segment([SIDE, SEAM, TOP], [SIDE, SEAM, PLINTH_H], P), { tone: 'lo' });
      f.line(rowOf(CASE.y + 10, CASE.y + 52).map((y) => sideSlot(SIDE, y, TOP - 48, TOP - 14)).join(''), { tone: 'faint' });
      f.line(rowOf(CASE.y + 10, CASE.y + 40).map((y) => sideSlot(SIDE, y, 20, 30)).join(''), { tone: 'faint' });
    }
    if (leftSeen) f.line(k.segment([CASE.x, SEAM, TOP], [CASE.x, SEAM, PLINTH_H], P), { tone: 'lo' });
    if (frontSeen) {
      f.raw(`<g transform="${planeOf(FRONT)}"><path class="iso-line" data-tone="faint" d="${flat(CASE.x + 4, PLINTH_H + 4, SIDE - 4, TOP - 4, 5)}"/></g>`);
      f.raw(recess(SLOT, FRONT, SLOT.depth, 'slot', `<path class="iso-line" data-tone="lo" d="M${SLOT.x0} ${-(SLOT.z0 + 1.6)}H${SLOT.x1}"/>`, '--anatomy-shade-0'));
      f.dots([[SLOT.x1 + 4, FRONT, SLOT.z0 - 1]], { size: 0.5, tone: 'mid' });
      f.raw(`<g transform="${planeOf(FRONT)}">${k.lineSvg(Array.from({ length: 9 }, (_, i) => flat(-46.7 + i * 3, 42, -45.3 + i * 3, 54, 0.7, 4)).join(''), { tone: 'lo' })}</g>`);
      f.dots([[...at([-46, FRONT, 36]), st.led]], { flat: true, size: 0.8, tone: 'hi' });   // the power LED
    }
    if (backSeen) {   // the back: an inset panel, a vent grid and two screws
      const onBack = (pts) => k.pathOf(pts.map(([x, z]) => at([x, BACK, z])), true);
      const panel = k.roundedPlan({ x: CASE.x + 10, y: PLINTH_H + 10, w: CASE.w - 20, d: 70, r: 4 }, 4);
      f.line(onBack(panel), { tone: 'faint' });
      f.line(Array.from({ length: 12 }, (_, i) => onBack(k.roundedPlan({ x: -33 + i * 6, y: 104, w: 1.6, d: 44, r: 0.8 }, 3))).join(''), { tone: 'faint' });
      f.line(onBack(k.roundedPlan({ x: -30, y: 30, w: 26, d: 9, r: 1.5 }, 3)) + onBack(k.roundedPlan({ x: 8, y: 30, w: 14, d: 9, r: 1.5 }, 3)), { tone: 'lo' });
      f.dots([[CASE.x + 16, BACK, PLINTH_H + 74], [SIDE - 16, BACK, PLINTH_H + 74]], { size: 0.5 });
    }

    // ------------------------------------------------------------------ screen: the bezel (case) and the CRT glass (tube)
    f.stage('Screen').assembly('case');
    const bezelBox = { box: [BEZEL.x0, FRONT, BEZEL.z0, BEZEL.x1, FRONT + 0.01, BEZEL.z1], flat: true, crease: 'none' };
    f.solid(EMPTY, [0, FRONT, (BEZEL.z0 + BEZEL.z1) / 2], bezelBox);
    // the bezel's back: the panel, and the dark hole the tube sits in (seen when the tube is out)
    if (frontSeen) f.raw(recess(BEZEL, FRONT, BEZEL.depth, 'bezel', `<path style="fill:var(--anatomy-shade-0);stroke:none" d="${flat(CRT.x0, CRT.z0, CRT.x1, CRT.z1, CRT.r)}"/>`, '--anatomy-top'));

    f.assembly('crt');
    f.solid(EMPTY, [0, FRONT + 0.5, CRT_MID], { box: [CRT.x0, FRONT + 0.01, CRT.z0, CRT.x1, FRONT + 0.02, CRT.z1], flat: true, crease: 'none' });
    if (frontSeen) {
      const lit = 'fill:var(--anatomy-lit);stroke:none';
      const lines = [];
      for (let z = CRT.z0 + 1.2; z < CRT.z1; z += 1.6) lines.push(`M${CRT.x0} ${(-z).toFixed(1)}H${CRT.x1}`);
      // a fictional mark: a little isometric cube, three faces
      const c = CRT_MID + 10, R = 10.5, h = R * Math.sqrt(3) / 2;
      const T = [0, c + R], UR = [h, c + R / 2], LR = [h, c - R / 2], B = [0, c - R], LL = [-h, c - R / 2], UL = [-h, c + R / 2], M = [0, c];
      const faceOf = (pts, shrink = 0.9) => {
        const m = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
        return k.pathOf(pts.map(([x, z]) => [m[0] + (x - m[0]) * shrink, -(m[1] + (z - m[1]) * shrink)]), true);
      };
      const glyphs = ('> ' + PHRASE.slice(0, n)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const xs = Array.from({ length: n + 2 }, (_, i) => (TEXT.x + i * TEXT.adv).toFixed(2)).join(' ');
      const cursorX = TEXT.x + (n + 2) * TEXT.adv + 0.3;
      const picture = [
        `<path style="fill:var(--anatomy-lit);stroke:none;opacity:.08;filter:blur(6px)" d="${flat(-30, CRT.z0 + 8, 30, CRT.z1 - 8, 26, 10)}"/>`,
        `<path style="fill:none;stroke:var(--anatomy-faint);stroke-width:.5px;vector-effect:non-scaling-stroke;opacity:.7" d="${lines.join('')}"/>`,
        `<path style="${lit}" d="${faceOf([T, UR, M, UL])}"/>`,
        `<path style="${lit};opacity:.62" d="${faceOf([UL, M, B, LL])}"/>`,
        `<path style="${lit};opacity:.32" d="${faceOf([M, UR, LR, B])}"/>`,
        `<text x="${xs}" y="${(-TEXT.z).toFixed(2)}" font-size="${TEXT.size}" style="fill:var(--anatomy-lit);font-family:var(--anatomy-mono);white-space:pre">${glyphs}</text>`,
        `<rect x="${cursorX.toFixed(2)}" y="${(-TEXT.z - 4.6).toFixed(2)}" width="3" height="5.6" style="${lit}"/>`,
      ].join('');
      const squash = `translate(0 ${-CRT_MID}) scale(${Math.max(st.sx, 0.0001).toFixed(4)} ${Math.max(st.sy, 0.0001).toFixed(4)}) translate(0 ${CRT_MID})`;
      const back = [
        `<path style="fill:var(--anatomy-lit-shade);stroke:none;opacity:${st.glass.toFixed(3)}" d="${flat(CRT.x0, CRT.z0, CRT.x1, CRT.z1, CRT.r)}"/>`,
        st.u < 0.6 ? `<g transform="${squash}">${picture}</g>` : '',
        `<path transform="scale(${Math.max(st.sx, 0.001).toFixed(4)} 1)" style="fill:none;stroke:var(--anatomy-lit);stroke-width:1.4px;vector-effect:non-scaling-stroke;stroke-linecap:round;opacity:${st.beam.toFixed(3)}" d="M${CRT.x0 + 4} ${-CRT_MID}H${CRT.x1 - 4}"/>`,
        `<circle cx="0" cy="${-CRT_MID}" r="1.4" style="fill:var(--anatomy-lit);opacity:${st.dot.toFixed(3)}"/>`,
        `<path class="iso-line" data-tone="lo" d="M${CRT.x0 + 6} ${-(CRT.z1 - 16)}Q${CRT.x0 + 7} ${-(CRT.z1 - 7)} ${CRT.x0 + 16} ${-(CRT.z1 - 6)}"/>`,
      ].join('');
      f.raw(recess(CRT, FRONT - BEZEL.depth, CRT.depth, 'crt', back, '--anatomy-shade-0'));
    }

    // ------------------------------------------------------------------ switch and port, on the right side
    f.stage('Switch and port').assembly('case');
    const ry = CASE.y + 8;
    f.slab({ x: SIDE, y: ry, w: 1.2, d: 12, r: 1 }, 12, 15, { steps: 3 });
    const half = (z, proud) => f.slab({ x: SIDE + 1.2, y: ry + 1.5, w: 0.8 + 1.6 * proud, d: 9, r: 0.6 }, z, 5.6, { steps: 2 });
    half(13, st.rocker);            // the lower half is proud when it is on
    half(20.4, 1 - st.rocker);
    f.slab({ x: SIDE - 0.4, y: PORT.y - 1, w: 1.4, d: 10, r: 1 }, PORT.z - 1, 9, { steps: 3, tone: 'lo' });
    f.slab({ x: SIDE + 1, y: PORT.y, w: 4.4, d: 8, r: 1 }, PORT.z, 7, { steps: 3, bevel: 0.4 });
    f.dots([[SIDE + 3.2, PORT.y + 1.6, PORT.z + 7], [SIDE + 3.2, PORT.y + 6.4, PORT.z + 7]], { size: 0.4 });
    f.slab({ x: SIDE + 5.4, y: PORT.y + 2, w: 5, d: 4, r: 1.6 }, PORT.z + 1.5, 4, { steps: 4 });

    // ------------------------------------------------------------------ keyboard
    f.stage('Keyboard').assembly('keyboard');
    const kbShadow = f.halo(KB, 0, 4);
    for (const [x, y] of byRest(k.corners(KB, 8), k.depthOf)) f.cyl(x, y, 2.8, 0, KB_Z, { steps: 16, tone: 'lo' });
    f.slab(KB, KB_Z, KB_TOP - KB_Z, { steps: 6, bevel: 1, first: true, shadow: kbShadow });
    const well = { x: KEYS_X - 1.4, y: KEYS_Y - 1.4, w: U * 15 + 2.8, d: U * 5 + 2.8, r: 2 };
    f.line(k.planOutline(well, KB_TOP, P, 4), { tone: 'lo' });
    f.dots([[KB.x + 4, KB.y + 2.4, KB_TOP], [KB.x + KB.w - 4, KB.y + 2.4, KB_TOP]], { size: 0.45 });

    // ------------------------------------------------------------------ keys: each cap is a part; the typed key goes down
    f.stage('Keys').assembly('keycaps');
    KEYS.forEach(({ plan, h }, j) => {
      const dip = dipOf(v.typed, j);
      const top = KB_TOP + h - dip;
      f.slab(plan, KB_TOP, h - dip, { steps: 3, bevel: 0.4, tone: dip > DOWN * 0.5 ? 'hi' : 'mid', crease: 'faint' });
      f.line(k.planOutline(k.insetPlan(plan, plan.w > 40 ? 1.8 : 1.6), top, P, 3), { tone: 'faint' });
    });

    // ------------------------------------------------------------------ cord: port → coil → the keyboard's plug
    f.stage('Cord').assembly('cord');
    f.slab({ x: KB.x + KB.w, y: 90, w: 4, d: 4, r: 1.5 }, 2.5, 4, { steps: 4 });
    const start = [COIL.x + COIL.r, COIL.from, COIL.z], end = [COIL.x + COIL.r, COIL.to, COIL.z];
    f.tube([[SIDE + 10.4, PORT.y + 4, PORT.z + 3.5], [SIDE + 14, PORT.y + 6, PORT.z + 2.4], [SIDE + 17, PORT.y + 9.5, PORT.z - 1], [SIDE + 19.6, PORT.y + 13, COIL.z + 1.6], start], 0.6, { tone: 'mid' });
    const spring = k.coil(COIL.from, COIL.to, [COIL.x, COIL.z], COIL.r, COIL.turns, 'y', P);
    f.solid(EMPTY, [COIL.x, (COIL.from + COIL.to) / 2, COIL.z], { box: [COIL.x - COIL.r, COIL.from, COIL.z - COIL.r, COIL.x + COIL.r, COIL.to, COIL.z + COIL.r], flat: true, crease: 'none' });
    f.line(spring.back, { tone: 'lo' }).line(spring.front, { tone: 'mid' });
    f.tube([end, [COIL.x + 2.6, COIL.to + 3, COIL.z + 0.2], [KB.x + KB.w + 6.4, 91.4, 4.4], [KB.x + KB.w + 4, 92, 4.5]], 0.6, { tone: 'mid' });
  },
});
}
