// Test rig for a glass button, ported from the anatomy skill's examples/test-rig for film. The probe comes down and presses the glass (it swells), slides along its rail and pulls (the glass leans after it on its sprung carriage, giving less the further it goes), and the dial gauge reads the lean.
// Upstream is a React figure driven by a live spring simulation (rig.ts step()). Here the same model is a pure function
// of three control values the film springs on its beats:
//   at     where the finger hovers / pressed, on the glass and along the rail ruler (world x)
//   press  0 hovering → 1 pressed: the probe travel, the glass swell and the grip. A spring track may ring past 1 or
//          below 0 (upstream swell rings the same way): below 0 the glass dips (SWELL_FLOOR) and the lean swings past rest.
//   pull   px the finger has dragged to the left of where it pressed (+ = toward −x, as upstream "Pulled 80 px")
// lean = grip × sign(Δ) × rubberBand(|Δ|, GIVEN), Δ = finger − at. On release upstream springs swell and lean on the SAME
// release spring from rest, so lean/lean₀ = swell exactly: driving press back to 0 on a spring that overshoots is upstream's
// "springs it back, once past rest". The carriage, coils, plunger, needle, glass and readout all read that one lean.
{   // private scope: templates are checked together in one context
const BASE = { x: -134, y: -82, w: 298, d: 150, r: 9 }, BASE_H = 9, FOOT_H = 5;
const FRAME_X = 101, FRAME_Y = 37, BAR = 9, BAR_H = 12;
const ROD_Y = 18, ROD_Z = 6, ROD_HALF = 2, COIL_R = 4.2, COIL_TURNS = 6;
const CARRIAGE = { x: -72, y: -26, w: 144, d: 52, r: 4 }, CARRIAGE_Z = 3, CARRIAGE_H = 5, CARRIAGE_TOP = CARRIAGE_Z + CARRIAGE_H;
const BUSH_END = 80, BUSH_W = 14, BUSH_D = 12;
const GLASS_Z = CARRIAGE_TOP, GLASS_H = 10, GLASS_TOP = GLASS_Z + GLASS_H;
const PLUNGER_Z = 6;
const DX = 131, DY = 0, DIAL_R = 15, DIAL_Z = 3, DIAL_H = 8, DIAL_TOP = DIAL_Z + DIAL_H, DIAL_SPAN = 20;
const RAIL_Y = -66, RAIL_D = 8, RAIL_Z = 50, RAIL_H = 8, POST_L = -124, POST_R = 66, POST = 12;
const RAIL_FACE = RAIL_Y + RAIL_D / 2, RAIL_TOP = RAIL_Z + RAIL_H, RULE_FROM = POST_L + POST + 4, RULE_TO = POST_R - 4;
const PROBE_HOME = 45, PROBE_MIN = -98, PROBE_MAX = 48;
const HOUSING_R = 5.5, HOUSING_Z = 44, HOUSING_H = 20, PAD_R = 4.4, PAD_H = 3, HOVER = 12, STEM = 28;
const GRAB_MOST = 52, FINGER_MOST = 62;

// ------------------------------------------------------------------ rig.ts: the model (pure)
const HALF = [60, 16];
const SWELL = 0.08, SWELL_MOST = 6, SWELL_FLOOR = -0.25, RUBBER = 0.55, STRETCH = 0.35, STRETCH_MOST = 0.08, THIN = 0.5, SOFT = 1;
const GIVE = 14, REACH = 0.15, DRAG = 80;
const LONGEST = Math.max(HALF[0], HALF[1]);
const SHARE = Math.min(SWELL, SWELL_MOST / LONGEST);
const GIVEN = Math.min(GIVE, REACH * 2 * LONGEST);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
const rubberBand = (distance, limit) => (limit <= 0 ? 0 : limit * (1 - 1 / (1 + (RUBBER * distance) / limit)));
const softened = (value) => Math.hypot(value, SOFT) - SOFT;
const stretched = (lean, half, grow) => { const most = STRETCH_MOST * grow * half; return most * Math.tanh((STRETCH * softened(lean)) / most); };
const grownOf = (swell) => 1 + SHARE * Math.max(swell, SWELL_FLOOR);
function poseOf(swell, lean) {
  const grow = grownOf(swell), stretch = stretched(lean, HALF[0], grow), ratio = 1 + stretch / (grow * HALF[0]);
  return { mid: lean - Math.sign(lean) * stretch, half: [grow * HALF[0] * ratio, grow * HALF[1] * Math.pow(ratio, -THIN)], lean, press: clamp(swell, 0, 1.2) };
}
const carried = (pose, x) => pose.mid + (pose.half[0] / HALF[0]) * x;
const one = (value) => { const t = (Math.round(value * 10) / 10).toFixed(1); return t === '-0.0' ? '0.0' : t; };
const sizeText = (pose) => `${one(pose.half[0] * 2)} × ${one(pose.half[1] * 2)}`;
// everything the drawing and the readout need, from the three controls
function rigOf(v) {
  const at = clamp(v.at ?? PROBE_HOME, -GRAB_MOST, PROBE_MAX);
  const press = v.press ?? 0;
  const finger = clamp(at - (v.pull ?? 0), Math.max(PROBE_MIN, -FINGER_MOST), Math.min(PROBE_MAX, FINGER_MOST));
  const grip = Math.min(press, 1);                                  // the hold: negative while the release rings past rest
  const pulled = finger - at;
  const lean = grip * Math.sign(pulled) * rubberBand(Math.abs(pulled), GIVEN);
  const pose = poseOf(press, lean);
  const lift = HOVER * (1 - clamp(press, 0, 1));
  return { at, press, finger, pulled, lean, pose, lift, held: press >= 0.5 };
}
const readout = (v) => { const r = rigOf(v); return `${sizeText(r.pose)} · lean ${one(Math.abs(r.lean))} px`; };
const PULLED = rigOf({ at: PROBE_HOME, press: 1, pull: DRAG });
const CAPTION = `A 120 × 32 glass button on a test rig: a carriage on two guide rods held by four springs, a finger probe on a rail behind it, and a dial gauge that reads the lean. Pulled ${DRAG} px it leans ${one(Math.abs(PULLED.lean))} px.`;

// fixed layout (geometry.ts)
const FEET = [[BASE.x + 18, BASE.y + 16], [BASE.x + BASE.w - 18, BASE.y + 16], [BASE.x + 18, BASE.y + BASE.d - 16], [BASE.x + BASE.w - 18, BASE.y + BASE.d - 16]];
const BASE_SCREWS = [[BASE.x + 8, BASE.y + 8], [BASE.x + BASE.w - 8, BASE.y + 8], [BASE.x + 8, BASE.y + BASE.d - 8], [BASE.x + BASE.w - 8, BASE.y + BASE.d - 8]];
const PLATE = { x: BASE.x + 20, y: FRAME_Y + BAR + 6, w: 56, d: 11, r: 2 };
const POST_PLANS = [POST_L, POST_R].map((x) => ({ x, y: RAIL_Y - POST / 2, w: POST, d: POST, r: 2 }));
const RAIL = { x: POST_L - 5, y: RAIL_Y - RAIL_D / 2, w: POST_R + POST - POST_L + 10, d: RAIL_D, r: 2 };
const BARS = [
  { x: -FRAME_X - BAR, y: -FRAME_Y - BAR, w: (FRAME_X + BAR) * 2, d: BAR, r: 1.5 },
  { x: -FRAME_X - BAR, y: -FRAME_Y, w: BAR, d: FRAME_Y * 2, r: 0.6 },
  { x: FRAME_X, y: -FRAME_Y, w: BAR, d: FRAME_Y * 2, r: 0.6 },
  { x: -FRAME_X - BAR, y: FRAME_Y, w: (FRAME_X + BAR) * 2, d: BAR, r: 1.5 },
];
const FLOOR = { x: -FRAME_X, y: -FRAME_Y, w: FRAME_X * 2, d: FRAME_Y * 2, r: 0 };
const SEAT = { x: -63, y: -18, w: 126, d: 36, r: 18 };
const BUSHES = [-1, 1].flatMap((side) => [-ROD_Y, ROD_Y].map((y) => ({ side, y, plan: { x: side < 0 ? -BUSH_END : BUSH_END - BUSH_W, y: y - BUSH_D / 2, w: BUSH_W, d: BUSH_D, r: 2 } })));
const STAND = { x: DX - 15, y: DY - 14, w: 30, d: 28, r: 3 };
const GIVE_ANGLE = (GIVE / DIAL_SPAN) * Math.PI * 2, R_GIVE = DIAL_R - 1.4;
const REST_GLASS = { x: -60, y: -16, w: 120, d: 32, r: 16 };
const EMPTY = { fill: '', outline: '', crease: '', top: '', shades: ['', '', '', ''] };

figure({
  name: 'test-rig',
  width: 600, height: 340,
  bounds: [
    [BASE.x, BASE.y, -BASE_H - FOOT_H], [BASE.x + BASE.w, BASE.y + BASE.d, 0], [BASE.x, BASE.y + BASE.d, -BASE_H - FOOT_H], [BASE.x + BASE.w, BASE.y, 0],
    [BASE.x, BASE.y, 0], [BASE.x + BASE.w, BASE.y + BASE.d, -BASE_H - FOOT_H],
    [POST_L, RAIL_Y - RAIL_D / 2, RAIL_TOP + 6], [POST_R + POST, RAIL_Y + RAIL_D / 2, RAIL_TOP + 6], [POST_L, RAIL_Y + RAIL_D / 2, RAIL_Z], [POST_R + POST, RAIL_Y - RAIL_D / 2, RAIL_Z],
  ],
  camera: { azimuth: 57, elevation: 30, pad: 34 },
  stages: ['Base', 'Frame and rods', 'Carriage and springs', 'Glass', 'Gauge', 'Rail', 'Probe'],
  assemblies: {
    base: { move: [0, 0, -36] },
    frame: { move: [0, 0, 0] },
    springs: { move: [0, 0, 22] },          // the guide rods and their four coils lift off together
    carriage: { move: [0, 0, 44] },
    glass: { move: [0, 0, 74] },
    plunger: { move: [36, 0, 0] },          // slides out of the frame bore along its own axis
    gauge: { move: [82, 0, 12] },
    rail: { move: [0, -46, 0] },
    probe: { move: [0, 0, 104] },
  },
  explodeOrder: ['probe', 'glass', 'gauge', 'plunger', 'carriage', 'springs', 'rail', 'frame', 'base'],
  controls: {
    at: { value: PROBE_HOME, min: -GRAB_MOST, max: PROBE_MAX },   // world x the finger hovers over / pressed at
    press: { value: 0, min: 0, max: 1 },                          // probe down, glass swollen, gripped
    pull: { value: 0, min: -20, max: 100 },                       // px dragged toward −x from where it pressed
  },
  focus: { button: [0, 0, GLASS_TOP], gauge: [DX, DY, DIAL_TOP], tip: [PROBE_HOME, 0, GLASS_TOP + HOVER] },
  meta: {
    readout, caption: CAPTION, rig: rigOf, poseOf, rubberBand, sizeText,
    GIVEN, DRAG, HALF, HOVER, PROBE_HOME, DIAL_SPAN, SWELL_FLOOR,
    // the steady lean for a pull, and the pull that gives a lean (for placing the film's beats)
    leanFor: (pull) => -Math.sign(pull) * rubberBand(Math.abs(pull), GIVEN),
    // upstream's spring tunings [stiffness, damping], for Motion.track presets that match the live figure
    springs: { press: [700, 32], hold: [540, 40], release: [320, 16] },
  },

  draw(f, v) {
    const { k, P } = f;
    const R = rigOf(v);
    const seg = (a, b) => k.segment(a, b, P);
    const faceRing = (x, cy, cz, r, steps = 16) => k.sideRing([x, cy, cz], r, 'x', P, steps);
    // lines on a vertical face fade out as the face turns away (the camera can go behind the rig)
    const facing = (n) => Math.round(smooth((k.depthOf(n, P) - 0.02) / 0.14) * 100) / 100;
    const onFace = (n, d, s) => { const a = facing(n); f.raw(a > 0 ? `<g opacity="${a}">${k.lineSvg(d, s)}</g>` : ''); };
    const dotsOnFace = (n, pts, s) => { const a = facing(n); f.raw(a > 0 ? `<g opacity="${a}">${k.dotsSvg(pts.map((q) => f.at(q)), s)}</g>` : ''); };
    const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
    // a coil half is its own item: painted back half → rod → front half, sorted by bias away from rest
    const coilHalf = (c, half, from, to, y) => {
      const box = [Math.min(from, to), y - COIL_R, ROD_Z - COIL_R, Math.max(from, to), y + COIL_R, ROD_Z + COIL_R];
      f.solid(EMPTY, [(from + to) / 2, y, ROD_Z], { box, bias: half === 'back' ? -6 : 6, crease: 'none', flat: true });
      f.raw(`<g style="stroke-linejoin:round">${k.lineSvg(c[half], { tone: half === 'back' ? 'lo' : 'mid' })}</g>`);
    };
    const coils = [
      k.coil(-FRAME_X, -BUSH_END + R.lean, [-ROD_Y, ROD_Z], COIL_R, COIL_TURNS, 'x', P),
      k.coil(-FRAME_X, -BUSH_END + R.lean, [ROD_Y, ROD_Z], COIL_R, COIL_TURNS, 'x', P),
      k.coil(BUSH_END + R.lean, FRAME_X, [-ROD_Y, ROD_Z], COIL_R, COIL_TURNS, 'x', P),
      k.coil(BUSH_END + R.lean, FRAME_X, [ROD_Y, ROD_Z], COIL_R, COIL_TURNS, 'x', P),
    ];
    const coilSpan = [[-FRAME_X, -BUSH_END + R.lean, -ROD_Y], [-FRAME_X, -BUSH_END + R.lean, ROD_Y], [BUSH_END + R.lean, FRAME_X, -ROD_Y], [BUSH_END + R.lean, FRAME_X, ROD_Y]];

    // ---------------------------------------------------------------- base
    f.stage('Base').assembly('base');
    const shadow = f.halo(BASE, -BASE_H - FOOT_H, BASE_H);
    for (const [x, y] of byDepth(FEET)) {
      f.cyl(x, y, 7, -BASE_H - FOOT_H, 1.6, { steps: 32, tone: 'lo' });
      f.cyl(x, y, 5.5, -BASE_H - FOOT_H + 1.6, FOOT_H - 1.6, { steps: 32 });
    }
    f.slab(BASE, -BASE_H, BASE_H, { steps: 8, bevel: 1.6, first: true, shadow });
    f.line(k.planOutline(k.insetPlan(BASE, 4.5), 0, P), { tone: 'lo' });
    f.line(BASE_SCREWS.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(''), { tone: 'lo' });
    f.dots(BASE_SCREWS.map(([x, y]) => [x, y, 0]), { size: 0.5 });
    f.slab(PLATE, 0, 0.8, { steps: 4, tone: 'lo', crease: 'none' });
    f.line(k.planOutline(k.insetPlan(PLATE, 1.6), 0.8, P), { tone: 'faint' });
    f.line([0, 1, 2].map((row) => k.onTop([[PLATE.x + 8, PLATE.y + 3.4 + row * 2.1], [PLATE.x + (row === 1 ? 34 : 44), PLATE.y + 3.4 + row * 2.1]], 0.8, P)).join(''), { tone: 'lo', free: true });
    f.dots([[PLATE.x + 3.5, PLATE.y + PLATE.d / 2, 0.8], [PLATE.x + PLATE.w - 3.5, PLATE.y + PLATE.d / 2, 0.8]], { size: 0.45 });

    // ---------------------------------------------------------------- rail, rider, probe block (behind everything)
    f.stage('Rail').assembly('rail');
    for (const plan of POST_PLANS) {
      f.slab(k.insetPlan(plan, -3), 0, 2, { steps: 4, tone: 'lo' });
      f.dots([[plan.x - 1, plan.y + POST / 2, 2], [plan.x + POST + 1, plan.y + POST / 2, 2]], { size: 0.45 });
    }
    for (const plan of POST_PLANS) {
      f.slab(plan, 2, RAIL_Z - 2, { steps: 4 });
      onFace([0.71, 0.71, 0], seg([plan.x + POST, plan.y + POST, 6], [plan.x + POST, plan.y + POST, RAIL_Z - 4]), { tone: 'faint' });
    }
    f.slab(RAIL, RAIL_Z, RAIL_H, { steps: 4, bevel: 0.8 });
    const minor = [], major = [];
    for (let x = Math.ceil(RULE_FROM / 5) * 5; x <= RULE_TO; x += 5) {
      const big = x % 25 === 0;
      (big ? major : minor).push(seg([x, RAIL_FACE, RAIL_TOP - 1.2], [x, RAIL_FACE, RAIL_TOP - (big ? 5 : 3)]));
    }
    onFace([0, 1, 0], seg([RULE_FROM, RAIL_FACE, RAIL_TOP - 1.2], [RULE_TO, RAIL_FACE, RAIL_TOP - 1.2]), { tone: 'faint' });
    onFace([0, 1, 0], minor.join(''), { tone: 'lo' });
    onFace([0, 1, 0], major.join(''), { tone: 'mid' });
    f.dots(POST_PLANS.map((plan) => [plan.x + POST / 2, RAIL_Y, RAIL_TOP]), { size: 0.5 });
    for (const x of [RULE_FROM - 2, RULE_TO + 2]) f.slab({ x: x - 1.5, y: RAIL_Y - RAIL_D / 2 - 0.5, w: 3, d: RAIL_D + 1, r: 0.8 }, RAIL_TOP, 2.2, { steps: 3 });
    // the rider marks where the finger pressed, on the ruler
    f.slab({ x: R.at - 1.6, y: RAIL_Y - RAIL_D / 2 - 0.6, w: 3.2, d: RAIL_D + 1.2, r: 0.8 }, RAIL_TOP, 1.4, { steps: 3, tone: 'hi' });
    onFace([0, 1, 0], seg([R.at, RAIL_FACE + 0.6, RAIL_TOP + 1.4], [R.at, RAIL_FACE + 0.6, RAIL_TOP - 3]), { tone: 'hi' });

    const H = R.finger;
    const BLOCK = { x: H - 11, y: RAIL_Y - 7, w: 22, d: 14, r: 2.5 }, BLOCK_H = 9;
    f.stage('Probe').assembly('probe');
    f.slab(BLOCK, RAIL_TOP, BLOCK_H, { steps: 5, bevel: 0.8 });
    f.line(k.planOutline(k.insetPlan(BLOCK, 2), RAIL_TOP + BLOCK_H, P), { tone: 'faint' });
    f.dots([[BLOCK.x + 3, BLOCK.y + 3, RAIL_TOP + BLOCK_H], [BLOCK.x + BLOCK.w - 3, BLOCK.y + 3, RAIL_TOP + BLOCK_H]], { size: 0.45 });
    f.cyl(H - 5, RAIL_Y - 1, 2.6, RAIL_TOP + BLOCK_H, 3.2, { steps: 20 });
    f.line(k.knurl(H - 5, RAIL_Y - 1, 2.6, RAIL_TOP + BLOCK_H, RAIL_TOP + BLOCK_H + 3.2, 16, P), { tone: 'lo' });
    f.slab({ x: H - 2, y: BLOCK.y + BLOCK.d, w: 4, d: 1, r: 0.4 }, RAIL_TOP - 4, 6, { steps: 2, crease: 'none' });
    onFace([0, 1, 0], seg([H, BLOCK.y + BLOCK.d + 1, RAIL_TOP + 1.5], [H, BLOCK.y + BLOCK.d + 1, RAIL_TOP - 3.6]), { tone: 'lit' });

    // ---------------------------------------------------------------- frame (back and left bars, floor)
    const barScrews = (plan) => (plan.w > plan.d
      ? [-1, 1].map((side) => [side * (FRAME_X + BAR / 2), plan.y + BAR / 2, BAR_H])
      : [-1, 1].map((side) => [plan.x + BAR / 2, side * (FRAME_Y - 6), BAR_H]));
    f.stage('Frame and rods').assembly('frame');
    f.slab(BARS[0], 0, BAR_H, { steps: 4, bevel: 0.8 });
    f.dots(barScrews(BARS[0]), { size: 0.5 });
    f.slab(BARS[1], 0, BAR_H, { steps: 3, bevel: 0.8 });
    f.dots(barScrews(BARS[1]), { size: 0.5 });
    f.slab(FLOOR, 0, 0.8, { steps: 2, tone: 'lo', crease: 'none', flat: true, first: true });
    const grid = [];
    for (let x = -FRAME_X + 10; x < FRAME_X; x += 10) grid.push(k.onTop([[x, -FRAME_Y], [x, FRAME_Y]], 0.8, P));
    for (let y = -FRAME_Y + 7.4; y < FRAME_Y - 0.01; y += 7.4) grid.push(k.onTop([[-FRAME_X, y], [FRAME_X, y]], 0.8, P));
    f.line(grid.join(''), { tone: 'faint' });
    onFace([1, 0, 0], [-ROD_Y, ROD_Y].map((y) => faceRing(-FRAME_X, y, ROD_Z, 3)).join(''), { tone: 'lo' });

    // ---------------------------------------------------------------- back coil halves, rods, left front halves
    f.stage('Carriage and springs').assembly('springs');
    coils.forEach((c, i) => coilHalf(c, 'back', ...coilSpan[i]));
    f.stage('Frame and rods').assembly('springs');
    // each guide rod as two lengths, frame to the middle of its bush (the span under the carriage plate is never seen),
    // so each sorts by its own end when the camera turns: coil back half → rod → front half
    for (const y of [-ROD_Y, ROD_Y]) for (const [a, b] of [[-FRAME_X, -BUSH_END + BUSH_W / 2 + R.lean], [BUSH_END - BUSH_W / 2 + R.lean, FRAME_X]]) {
      f.slab({ x: a, y: y - ROD_HALF, w: b - a, d: ROD_HALF * 2, r: ROD_HALF - 0.2 }, ROD_Z - ROD_HALF, ROD_HALF * 2, { steps: 3, crease: 'none', bias: -2 });
    }
    f.stage('Carriage and springs').assembly('springs');
    coilHalf(coils[0], 'front', ...coilSpan[0]);
    coilHalf(coils[1], 'front', ...coilSpan[1]);

    // ---------------------------------------------------------------- carriage, riding the lean
    const L = R.lean, C = { ...CARRIAGE, x: CARRIAGE.x + L }, S = { ...SEAT, x: SEAT.x + L };
    f.assembly('carriage');
    f.halo(k.insetPlan(C, 3), 0.8, 0.1, { blur: 4 });
    f.slab(C, CARRIAGE_Z, CARRIAGE_H, { steps: 6, bevel: 0.8 });
    f.line(k.planOutline(k.insetPlan(S, 2.4), CARRIAGE_TOP, P, 10), { tone: 'faint' });
    f.line(k.planOutline(S, CARRIAGE_TOP, P, 10), { tone: 'lo' });
    f.dots([-56, -28, 0, 28, 56].map((x) => [x + L, C.y + C.d - 2.4, CARRIAGE_TOP]), { size: 0.4, tone: 'lo' });
    for (const { side, y, plan } of BUSHES) {
      const B = { ...plan, x: plan.x + L };
      f.slab(B, CARRIAGE_Z - 1, CARRIAGE_H + 4, { steps: 3, bevel: 0.6 });
      f.dots([[B.x + 3, B.y + B.d / 2, CARRIAGE_TOP + 3], [B.x + B.w - 3, B.y + B.d / 2, CARRIAGE_TOP + 3]], { size: 0.45 });
      if (side > 0) onFace([1, 0, 0], faceRing(BUSH_END + L, y, ROD_Z, 2.8, 14), { tone: 'lo' });
    }
    f.slab({ x: BUSH_END - 8 + L, y: -4, w: 8, d: 8, r: 2 }, CARRIAGE_Z, CARRIAGE_H, { steps: 3, bevel: 0.4 });

    // ---------------------------------------------------------------- the glass button (pose from the model)
    const { pose } = R, [hx, hy] = pose.half;
    const G = { x: pose.mid - hx, y: -hy, w: hx * 2, d: hy * 2, r: hy - 0.05 };   // a hair under a capsule: no zero-length end edge
    const shine = [
      k.onTop([[pose.mid - hx * 0.62, -hy + 5.4], [pose.mid + hx * 0.18, -hy + 5.4]], GLASS_TOP, P),
      k.onTop([[pose.mid + hx * 0.3, -hy + 5.4], [pose.mid + hx * 0.42, -hy + 5.4]], GLASS_TOP, P),
    ].join('');
    const inner = k.lineSvg(k.planOutline(k.insetPlan(G, 3.2), GLASS_TOP, P, 10), { tone: 'mid' }) + `<g opacity="0.55" style="stroke-linecap:round">${k.lineSvg(shine, { tone: 'hi', free: true })}</g>`;
    f.stage('Glass').assembly('glass');
    f.slab(G, GLASS_Z, GLASS_H, { steps: 10, bevel: 1.2, tone: 'hi', crease: 'lo', lit: R.held, inner });
    // where it rests (dotted), shown once the glass has moved off it
    const off = Math.max(Math.abs(pose.mid - hx + HALF[0]), Math.abs(pose.mid + hx - HALF[0]), Math.abs(hy - HALF[1]));
    const restAlpha = Math.round(clamp((off - 0.4) / 1.6, 0, 1) * 100) / 100;
    f.raw(`<g opacity="${restAlpha}">${k.lineSvg(k.planOutline(REST_GLASS, GLASS_TOP, P, 12), { tone: 'mid', dotted: true })}</g>`);
    // the pull, from where it pressed (carried with the glass) to the finger
    const grabAt = f.at([carried(pose, R.at), 0, GLASS_TOP]), fingerAt = f.at([R.finger, 0, GLASS_TOP + R.lift]);
    const wire = Math.round(smooth((R.press - 0.55) / 0.3) * smooth((Math.abs(carried(pose, R.at) - R.finger) - 0.6) / 2.4) * 100) / 100;
    const end = ([x, y]) => `<circle class="iso-wire-end" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.2"/>`;
    f.raw(`<g class="iso-wire" data-tone="hi" opacity="${wire}">${k.lineSvg(k.pathOf([grabAt, fingerAt]), { tone: 'lit' })}${end(grabAt)}${end(fingerAt)}</g>`);

    // ---------------------------------------------------------------- right coils around the plunger
    f.stage('Carriage and springs').assembly('springs');
    coilHalf(coils[2], 'front', ...coilSpan[2]);
    f.assembly('plunger');
    f.slab({ x: BUSH_END + L, y: -1.1, w: 44, d: 2.2, r: 1 }, PLUNGER_Z - 1.1, 2.2, { steps: 3, crease: 'none', bias: -4 });
    f.slab({ x: BUSH_END + 0.4 + L, y: -2.2, w: 2.4, d: 4.4, r: 1 }, PLUNGER_Z - 2.2, 4.4, { steps: 3, bevel: 0.3 });
    f.assembly('springs');
    coilHalf(coils[3], 'front', ...coilSpan[3]);

    // ---------------------------------------------------------------- frame (right and front bars)
    f.stage('Frame and rods').assembly('frame');
    f.slab(BARS[2], 0, BAR_H, { steps: 3, bevel: 0.8 });
    f.dots(barScrews(BARS[2]), { size: 0.5 });
    onFace([1, 0, 0], [-ROD_Y, ROD_Y].map((y) => faceRing(FRAME_X + BAR, y, ROD_Z, 3)).join(''), { tone: 'lo' });
    dotsOnFace([1, 0, 0], [-ROD_Y, ROD_Y].map((y) => [FRAME_X + BAR, y, ROD_Z]), { size: 0.55 });
    onFace([1, 0, 0], faceRing(FRAME_X + BAR, 0, PLUNGER_Z, 2.2, 14), { tone: 'lo' });
    f.slab(BARS[3], 0, BAR_H, { steps: 4, bevel: 0.8 });
    f.dots(barScrews(BARS[3]), { size: 0.5 });
    const tMinor = [], tMajor = [];
    for (let x = -40; x <= 40; x += 2) {
      const big = x % 10 === 0;
      (big ? tMajor : tMinor).push(k.onTop([[x, FRAME_Y + 1], [x, FRAME_Y + 1 + (big ? 3.2 : 1.8)]], BAR_H, P));
    }
    f.line(tMinor.join(''), { tone: 'lo' }).line(tMajor.join(''), { tone: 'mid' });
    f.line(k.onTop([[0, FRAME_Y + 0.6], [0, FRAME_Y + BAR - 0.6]], BAR_H, P), { tone: 'hi' });

    // ---------------------------------------------------------------- dial gauge: the needle reads the same lean
    f.stage('Gauge').assembly('gauge');
    f.slab(STAND, 0, DIAL_Z, { steps: 4, bevel: 0.6, tone: 'lo' });
    f.dots([[STAND.x + 3.4, STAND.y + 3.4, DIAL_Z], [STAND.x + STAND.w - 3.4, STAND.y + STAND.d - 3.4, DIAL_Z], [STAND.x + 3.4, STAND.y + STAND.d - 3.4, DIAL_Z], [STAND.x + STAND.w - 3.4, STAND.y + 3.4, DIAL_Z]], { size: 0.45 });
    f.slab({ x: FRAME_X + BAR, y: -2.6, w: DX - DIAL_R - FRAME_X - BAR + 0.6, d: 5.2, r: 1 }, PLUNGER_Z - 2.6, 5.2, { steps: 3 });
    f.cyl(FRAME_X + BAR + 3.2, 0, 1.6, PLUNGER_Z + 2.6, 2, { steps: 12, crease: 'none' });
    f.slab({ x: DX - 3, y: DY - DIAL_R - 3.4, w: 6, d: 4, r: 1.2 }, DIAL_Z + 1.5, 5, { steps: 3 });
    f.cyl(DX, DY, DIAL_R, DIAL_Z, DIAL_H, { steps: 56 });
    f.line(k.sideArc(DX, DY, DIAL_R, DIAL_TOP - 3, P, 40), { tone: 'faint' });
    f.line(k.knurl(DX, DY, DIAL_R, DIAL_TOP - 3, DIAL_TOP, 56, P), { tone: 'faint' });
    f.line(k.ring(DX, DY, DIAL_R - 1, DIAL_TOP, P, 56), { tone: 'lo' });
    f.line(k.ring(DX, DY, DIAL_R - 2.4, DIAL_TOP, P, 56), { tone: 'faint' });
    const dMinor = [], dMajor = [];
    for (let step = 0; step < DIAL_SPAN; step++) {
      const a = (step / DIAL_SPAN) * Math.PI * 2, big = step % 5 === 0, sx = Math.sin(a), sy = -Math.cos(a);
      const outer = DIAL_R - 2.4, innerR = outer - (big ? 2.6 : 1.4);
      (big ? dMajor : dMinor).push(k.onTop([[DX + sx * innerR, DY + sy * innerR], [DX + sx * outer, DY + sy * outer]], DIAL_TOP, P));
    }
    f.line(dMinor.join(''), { tone: 'lo' }).line(dMajor.join(''), { tone: 'mid' });
    f.dots([-1, 1].map((s) => [DX + Math.sin(s * GIVE_ANGLE) * R_GIVE, DY - Math.cos(s * GIVE_ANGLE) * R_GIVE, DIAL_TOP]), { size: 0.55, tone: 'hi' });
    f.text(k.topMatrix([DX, DY + 5.2], DIAL_TOP, P, 'x'), 'px', { size: 2.6, tone: 'lo', anchor: 'middle' });
    // one revolution per DIAL_SPAN px of lean (upstream needleOf)
    const na = (-L / DIAL_SPAN) * Math.PI * 2, ux = Math.sin(na), uy = -Math.cos(na);
    const np = (along, across) => [DX + ux * along - uy * across, DY + uy * along + ux * across, DIAL_TOP + 0.1];
    f.raw(`<path class="iso-line" data-tone="hi" style="fill:var(--anatomy-lit-top)" d="${f.path3([np(DIAL_R - 3.4, 0), np(0, 0.75), np(-3, 0.35), np(-3, -0.35), np(0, -0.75)], true)}"/>`);
    f.slab({ x: DX + DIAL_R - 0.6, y: -2.4, w: 4.4, d: 4.8, r: 1.2 }, DIAL_Z + 2, 4, { steps: 3 });
    f.slab({ x: DX + DIAL_R + 3.6, y: -3.2, w: 2.6, d: 6.4, r: 1.2 }, DIAL_Z + 1.2, 5.6, { steps: 3 });

    // ---------------------------------------------------------------- finger: presses (lift) at the probe's x
    const PZ = GLASS_TOP + R.lift;
    f.stage('Probe').assembly('probe');
    f.cyl(H, 0, 1.5, PZ + PAD_H + 2, STEM, { steps: 16, crease: 'none' });
    f.line([8, 11, 14].map((rise) => k.sideArc(H, 0, 1.5, PZ + PAD_H + 2 + rise, P, 12)).join(''), { tone: 'lo' });
    f.cyl(H, 0, 2.6, PZ + PAD_H, 2, { steps: 20 });
    f.cyl(H, 0, PAD_R, PZ, PAD_H, { steps: 32, tone: 'hi' });
    f.line(k.ring(H, 0, PAD_R - 1.2, PZ + PAD_H, P, 28), { tone: 'lo' });

    // ---------------------------------------------------------------- arm: housing hanging from the rail block
    const ARM_Z = RAIL_TOP + 3, ARM_H = 5;
    const ARM = { x: H - 3.5, y: BLOCK.y + BLOCK.d - 1, w: 7, d: -(BLOCK.y + BLOCK.d - 1) + 2, r: 1.5 };
    f.cyl(H, 0, HOUSING_R + 0.8, HOUSING_Z, 2.4, { steps: 32 });
    f.cyl(H, 0, HOUSING_R, HOUSING_Z, HOUSING_H - 2, { steps: 32 });
    f.line([HOUSING_Z + 6, HOUSING_Z + 11].map((z) => k.sideArc(H, 0, HOUSING_R, z, P)).join(''), { tone: 'faint' });
    f.slab({ x: H - 1.6, y: HOUSING_R - 0.5, w: 3.2, d: 3.5, r: 0.8 }, HOUSING_Z + 8, 3.2, { steps: 2, crease: 'none' });
    f.cyl(H, HOUSING_R + 4.4, 2.2, HOUSING_Z + 7.4, 4.4, { steps: 16 });
    f.cyl(H, 0, HOUSING_R + 0.8, HOUSING_Z + HOUSING_H - 2, 2, { steps: 32 });
    f.slab(ARM, ARM_Z, ARM_H, { steps: 4, bevel: 0.6, bias: 4 });
    f.line(k.onTop([[H, ARM.y + 3], [H, -9]], ARM_Z + ARM_H, P), { tone: 'faint' });
    f.dots([[H, ARM.y + 2, ARM_Z + ARM_H], [H, -2, ARM_Z + ARM_H]], { size: 0.45 });
  },
});
}
