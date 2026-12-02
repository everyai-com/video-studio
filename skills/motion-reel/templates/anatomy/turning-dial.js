// Combination dial with a robot hand, ported from the anatomy skill's examples/turning-dial for film. The dial turns (its numbers, knurl and the hand turn with it, the lock wheel under the plate counter-turns 1:4, the pawl clicks), the middle finger lifts on three hinges, and the pod breaks off on a ballistic arc with sparks.
//
// Upstream this is the kit's true-3D mode (kit/turn.mjs), which sorts depth from the previous frame. Here every part is a
// pure function of the controls: the dial and everything on it are built in the dial's own frame and turned with rigid
// transforms (f.lathe / f.bar / f.ball / f.tube on turned frames). The hand lives in the 'front' layer and paints in a
// fixed slot order; wherever an earlier slot sits in front of a later one at this pose and these values, the later
// part is masked by the earlier part's silhouette, so the hand reads right from every pose and at every turn without
// any per-frame reordering (landing and explode stay put). The LED, its light pool and the sparks are two
// deterministic shaders: pure functions of the controls and the camera.
(() => {
  const D2R = Math.PI / 180, TAU = Math.PI * 2;
  const AZ = 40, EL = 31;

  // ------------------------------------------------------------------ upstream dimensions (examples/turning-dial/build.mjs)
  const BASE = { x: -82, y: -78, w: 164, d: 156, r: 8 }, BASE_H = 12, FOOT_H = 5;
  const PLATE = { x: -72, y: -68, w: 144, d: 136, r: 6 }, PLATE_Z0 = 8, PLATE_Z1 = 10;
  const DIAL_R = 50, SKIRT_TOP = 14.4, FACE_Z = 17.6, FACE_R = 46, HUB_R = 12, HUB_TOP = 19.4;
  const PALM = { x: -18.5, y: -16.5, w: 30, d: 33, r: 3.2 }, PALM_TOP = HUB_TOP + 8;
  const COVER = { x: -15.5, y: -13.2, w: 26.6, d: 26.4, r: 2.6 }, COVER_TOP = PALM_TOP + 1.2;
  const INDEX_AT = ((AZ + 180) * Math.PI) / 180;
  const WHEEL_AT = [40 * Math.cos(AZ * D2R), 40 * Math.sin(AZ * D2R)], WHEEL_R = 32, PINION_R = 8;
  const LOCK_Z0 = 3.2, LOCK_Z1 = 7.2;
  const WINDOW = { x: 42.4, y: 35.6, w: 12.6, d: 10.4, r: 2.2 };
  const PAWL_AT = [0, DIAL_R + 8.3];
  const BREAK_END = 2.2;

  // ------------------------------------------------------------------ vectors and rigid transforms
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const Z = [0, 0, 1], X = [1, 0, 0], Y = [0, 1, 0];
  const mv = (R, p) => [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2], R[6] * p[0] + R[7] * p[1] + R[8] * p[2]];
  const mm = (A, B) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]); return o; };
  const axisR = (n, a) => { const [x, y, z] = unit(n), c = Math.cos(a), s = Math.sin(a), t = 1 - c;
    return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
  const ID = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };
  const about = (n, a, c = [0, 0, 0]) => { const R = axisR(n, a); return { R, t: sub(c, mv(R, c)) }; };   // turn about the line through c
  const then = (A, B) => ({ R: mm(A.R, B.R), t: add(mv(A.R, B.t), A.t) });                           // A after B
  const ap = (T, p) => add(mv(T.R, p), T.t);
  const ad = (T, d) => mv(T.R, d);
  const frameT = (T, F) => ({ o: ap(T, F.o), a: ad(T, F.a), u: ad(T, F.u), v: ad(T, F.v) });
  const frameOf = (o, a, u) => { const ax = unit(a); const uu = unit(sub(u, mul(ax, dot(u, ax)))); return { o, a: ax, u: uu, v: cross(ax, uu) }; };
  const VERT = (x, y) => ({ o: [x, y, 0], a: Z, u: X, v: Y });
  const on = (F, s, x, y) => [0, 1, 2].map((i) => F.o[i] + F.a[i] * s + F.u[i] * x + F.v[i] * y);

  // ------------------------------------------------------------------ the hand at rest, in the dial's frame (upstream geometry)
  const FZ = HUB_TOP + 4, RL = 2.35, LENGTHS = [7.4, 5.8, 3.6], GAP = 0.6, DISC_T = 1.2, PITCH = 8 * D2R, JUNCTION_H = 6;
  const FINGERS = [{ id: 1, y: -9.2, psi: -13, port: true, cable: 'red' }, { id: 2, y: 0, psi: 0, guide: true, flex: true }, { id: 3, y: 9.2, psi: 13, port: true, cable: 'blue' }].map((finger) => {
    const psi = finger.psi * D2R;
    const d1 = [Math.cos(psi), Math.sin(psi), 0], w = [-Math.sin(psi), Math.cos(psi), 0];
    const pitch = (a) => [Math.cos(a) * Math.cos(psi), Math.cos(a) * Math.sin(psi), -Math.sin(a)];
    const B = [PALM.x + PALM.w, finger.y, FZ], R0 = 3.7;
    const C1 = add(B, mul(d1, R0 + Math.abs(Math.tan(psi)) * (RL + DISC_T)));
    const E1 = add(C1, mul(d1, LENGTHS[0]));
    const d2 = pitch(PITCH);
    const C2 = add(E1, mul(unit(add(d1, d2)), 2 * RL + GAP));
    const J1 = mul(add(E1, C2), 0.5);
    const E2 = add(C2, mul(d2, LENGTHS[1]));
    const tipOf = (a3) => { const d3 = pitch(a3); const C3 = add(E2, mul(unit(add(d2, d3)), 2 * RL + GAP)); return { d3, C3, E3: add(C3, mul(d3, LENGTHS[2])), J2: mul(add(E2, C3), 0.5) }; };
    let lo = 0, hi = 70 * D2R;
    for (let it = 0; it < 60; it++) { const mid = (lo + hi) / 2; if (tipOf(mid).E3[2] - RL > FACE_Z) lo = mid; else hi = mid; }
    return { ...finger, psi, d1, w, R0, C1, E1, d2, C2, J1, E2, ...tipOf(hi) };
  });
  const CONN = { x: -15.1, y: -10.4, w: 4.4, d: 20.8, r: 0.9 };
  const CABLE_Z = COVER_TOP + 1.9, PORT_X = CONN.x + CONN.w, PORTS = { red: -8.6, green: -5.4, blue: 8.6 };
  const CLAMP_X = -2.3, CLAMP_R = 1.45, CLAMP_T = 1.1, CABLE_R = 0.7, BEND = 8 * CABLE_R;
  const TERM = { x: 7.3, y: PORTS.green - 1.6, w: 2.6, d: 3.2, r: 0.5 };
  const BODY_R = 2.4, SADDLE_H = 0.9, PIST_Z = COVER_TOP + SADDLE_H + BODY_R, BODY = [-6.1, 2.9], GLAND = [BODY[1], BODY[1] + 1.4], ROD_END = 8.9;
  const PIST_F = frameOf([0, 0, PIST_Z], X, Z);
  const BALL_R = 2.2, BALL = [BODY[0] - BALL_R, 0, PIST_Z];
  const HOSE_R = 0.9, HOSE_Y = 4.6, HOSE_Z = COVER_TOP + 3.3, FERRULE = 1.3;
  const VALVE = { x: 3.4, y: HOSE_Y - 1.8, w: 3.4, d: 3.6, r: 0.6 };
  const KNUCKLE_R = 3.2, KNUCKLE_D = 2.6, KNUCKLE = [-4, PALM.y - KNUCKLE_D, FZ], THUMB_R = 1.9;
  const POD = [-7, 11.4], POD_Z = COVER_TOP + 0.3, POD_AT = [POD[0], POD[1], POD_Z];
  const LED_F = FINGERS[1];
  const LED_AT = add(LED_F.E3, mul(LED_F.d3, RL));

  // the pod's flight relative to the dial (upstream breakAt): a somersault about its centroid, a ballistic arc, a flush
  // landing on the face, then a decaying slide and yaw. A pure function of the time since the break.
  const breakAt = (time) => {
    if (!(time > 0)) return null;
    const flight = 0.79888, c = 1.0;
    let phi = 0, psi = 0, y = 0, z = 0;
    if (time < flight) { const s = time / flight; phi = 2 * Math.PI * s * s * (3 - 2 * s); y = 16 * time; z = 25 * time - 49 * time * time; }
    else { const k = 1 - Math.exp(-(time - flight) / 0.25); phi = 2 * Math.PI; y = 16 * flight + 1.5 * k; z = -11.3; psi = (40 * Math.PI * k) / 180; }
    const cp = Math.cos(phi), sp = Math.sin(phi), cz = Math.cos(psi), sz = Math.sin(psi);
    const R = [cz, -sz * cp, sz * sp, sz, cz * cp, -cz * sp, 0, sp, cp];
    return { R, t: [-R[2] * c, y - R[5] * c, z + c - R[8] * c] };
  };

  // ------------------------------------------------------------------ the rig: every moving frame from the control values
  function rig(v) {
    const turn = (v.turn ?? 0) * D2R, lift = clamp(v.lift ?? 0), tau = clamp(v.pod ?? 0) * BREAK_END;
    const dial = about(Z, turn);
    const h1 = then(dial, about(LED_F.w, -22 * lift * D2R, LED_F.C1));
    const h2 = then(h1, about(LED_F.w, -14 * lift * D2R, LED_F.J1));
    const h3 = then(h2, about(LED_F.w, -9 * lift * D2R, LED_F.J2));
    const br = breakAt(tau);
    const pod = br ? then(dial, { R: br.R, t: add(sub(POD_AT, mv(br.R, POD_AT)), br.t) }) : dial;
    const wheel = about(Z, -turn / 4, [WHEEL_AT[0], WHEEL_AT[1], 0]);
    const pawlDeg = 4 * Math.sin(((v.turn ?? 0) * Math.PI) / 18);
    const pawl = about(Z, pawlDeg * D2R, [PAWL_AT[0], PAWL_AT[1], 0]);
    return { turn, lift, tau, dial, h1, h2, h3, pod, wheel, pawl, pawlDeg, led: ap(h3, LED_AT), ledDir: ad(h3, LED_F.d3), socket: ap(dial, POD_AT) };
  }
  // the reading under the index (upstream readingOf): numbers count up clockwise from the -y side of the face
  const readingOf = (deg) => ((((INDEX_AT / D2R + 90 - deg) / 3.6) % 100) + 100) % 100;

  // ------------------------------------------------------------------ face markup in the plane's own (x, y), as upstream
  const f3 = (n) => (Math.round(n * 1000) / 1000).toString();
  const tick = (a, r0, r1) => `M${f3(Math.sin(a) * r0)} ${f3(-Math.cos(a) * r0)}L${f3(Math.sin(a) * r1)} ${f3(-Math.cos(a) * r1)}`;
  const ringPath = (r, n) => Array.from({ length: n }, (_, j) => `${j ? 'L' : 'M'}${f3(r * Math.cos((j / n) * TAU))} ${f3(r * Math.sin((j / n) * TAU))}`).join('') + 'Z';
  const scale = (rim, minor, major, every) => {
    const lo = [], hi = [];
    for (let i = 0; i < 100; i++) (i % every ? lo : hi).push(tick((i / 100) * TAU, rim - (i % every ? minor : major), rim));
    return { lo: lo.join(''), hi: hi.join('') };
  };
  const numerals = (r, size, lift, tone, label) => Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU;
    return `<text class="iso-face-text" data-tone="${tone}" font-size="${size}" text-anchor="middle" transform="translate(${f3(Math.sin(a) * r)} ${f3(-Math.cos(a) * r)}) rotate(${i * 36}) translate(0 ${lift})">${label(i)}</text>`;
  }).join('');
  const DIAL_RIM = FACE_R - 0.8, DIAL_TICKS = scale(DIAL_RIM, 1.4, 2.6, 10);
  const DIAL_FACE = `<path class="iso-line" data-tone="lo" d="${ringPath(DIAL_RIM, 160)}"/><path class="iso-line" data-tone="lo" d="${DIAL_TICKS.lo}"/><path class="iso-line" data-tone="mid" d="${DIAL_TICKS.hi}"/>` +
    numerals(DIAL_RIM - 5.4, 3.4, 1.2, 'lo', (i) => i * 10) + `<path class="iso-line" data-tone="faint" d="${ringPath(33.5, 140)}"/>`;
  const WHEEL_RIM = WHEEL_R - 3.2, WHEEL_TICKS = scale(WHEEL_RIM, 1.2, 2.4, 10);
  const WHEEL_FACE = `<path class="iso-line" data-tone="lo" d="${ringPath(WHEEL_RIM, 180)}"/><path class="iso-line" data-tone="lo" d="${WHEEL_TICKS.lo}"/><path class="iso-line" data-tone="mid" d="${WHEEL_TICKS.hi}"/>` +
    numerals(WHEEL_R - 9.4, 4.2, 1.5, 'mid', (i) => i);

  // meridian of a round (cylinder / cone / capsule), as the kit's T.round builds it
  const roundM = (s0, s1, r0, r1 = r0, ends = ['flat', 'flat']) => {
    const arc = (at, sign, r) => Array.from({ length: 9 }, (_, j) => (j / 8) * (Math.PI / 2)).map((b) => [at + sign * r * Math.cos(b), r * Math.sin(b), 1]);
    const p = [];
    if (ends[0] === 'dome') p.push(...arc(s0, -1, r0).slice(0, -1).map((q, j) => (j === 0 ? [q[0], 0] : q)), [s0, r0, 1]); else p.push([s0, r0]);
    if (ends[1] === 'dome') p.push([s1, r1, 1], ...arc(s1, 1, r1).reverse().slice(1).map((q, j, l) => (j === l.length - 1 ? [q[0], 0] : q))); else p.push([s1, r1]);
    return [[p[0][0], 0], ...p.filter((q) => q[1] > 1e-9), [p[p.length - 1][0], 0]];
  };
  const GLAND_M = (() => {
    const r = (s) => 2.3 + 0.55 * Math.sqrt(Math.max(0, 1 - ((s - GLAND[0]) / (GLAND[1] - GLAND[0])) ** 2));
    const mid = Array.from({ length: 7 }, (_, j) => { const s = GLAND[0] + ((GLAND[1] - GLAND[0]) * (j + 1)) / 8; return [s, r(s), 1]; });
    return [[GLAND[0], 0], [GLAND[0], r(GLAND[0])], ...mid, [GLAND[1], r(GLAND[1])], [GLAND[1], 0]];
  })();
  const KNUCKLE_M = (() => {
    const rho = Math.sqrt(KNUCKLE_R ** 2 - KNUCKLE_D ** 2);
    const mid = Array.from({ length: 11 }, (_, j) => { const s = -KNUCKLE_D + (2 * KNUCKLE_D * (j + 1)) / 12; return [s, Math.sqrt(KNUCKLE_R ** 2 - s * s), 1]; });
    return [[-KNUCKLE_D, 0], [-KNUCKLE_D, rho], ...mid, [KNUCKLE_D, rho], [KNUCKLE_D, 0]];
  })();
  const HEX = Array.from({ length: 6 }, (_, j) => [1.35 * Math.cos(((2 * j + 1) * Math.PI) / 6), 1.35 * Math.sin(((2 * j + 1) * Math.PI) / 6)]);
  const plan = (p, steps) => figureK().roundedPlan(p, steps);
  const figureK = () => (typeof window !== 'undefined' ? window : globalThis).ANATOMY_KIT;
  const byDepth = (pts) => [...pts].sort((a, b) => (a[0] * Math.cos(AZ * D2R) + a[1] * Math.sin(AZ * D2R)) - (b[0] * Math.cos(AZ * D2R) + b[1] * Math.sin(AZ * D2R)));

  // ------------------------------------------------------------------ cables: routes in the dial's frame, cut into short runs
  const PORT_FACE = Object.fromEntries(FINGERS.filter((g) => g.port).map((g) => {
    const M = mul(add(g.C1, g.E1), 0.5), z0 = M[2] + RL;
    return [g.id, { face: [M[0] - g.d1[0] * 2.1, M[1] - g.d1[1] * 2.1, z0 + JUNCTION_H * 0.62], d1: g.d1 }];
  }));
  const CABLES = (() => {
    const G = () => figureK().G;
    const approach = (port, l, rise) => add(add(port.face, mul(port.d1, -l)), [0, 0, rise]);
    const route = (colour, way, ends) => ({ colour, way, ends });
    return [
      route('red', [[PORT_X, PORTS.red, CABLE_Z], [-0.4, PORTS.red, CABLE_Z], approach(PORT_FACE[1], 7.6, 0.3), PORT_FACE[1].face], [0.7, 0.6]),
      route('green', [[PORT_X, PORTS.green, CABLE_Z], [TERM.x, PORTS.green, CABLE_Z]], [0.7, 0]),
      route('blue', [[PORT_X, PORTS.blue, CABLE_Z], [-0.4, PORTS.blue, CABLE_Z], approach(PORT_FACE[3], 7.6, 0.3), PORT_FACE[3].face], [0.7, 0.6]),
    ].map((c) => ({ ...c, G }));
  })();
  // a cable's visible runs (between the port, the clamp and the far end), each cut into ~4-unit pieces that overlap a hair
  function cableRuns(c) {
    const G = figureK().G;
    const pts = G.fillet(c.way, BEND, 12);
    let walked = 0, hit = null;
    for (let i = 1; i < pts.length && hit == null; i++) {
      const a = pts[i - 1], b = pts[i], l = len(sub(b, a));
      if ((a[0] - CLAMP_X) * (b[0] - CLAMP_X) <= 0 && Math.abs(b[0] - a[0]) > 1e-9) hit = walked + (l * (CLAMP_X - a[0])) / (b[0] - a[0]);
      walked += l;
    }
    const total = G.pathLength(pts);
    const spans = [[c.ends[0], hit - CLAMP_T / 2], [hit + CLAMP_T / 2, total - c.ends[1]]];
    const out = [];
    for (const [s0, s1] of spans) {
      const n = Math.max(1, Math.round((s1 - s0) / 4));
      for (let k = 0; k < n; k++) {
        const a = s0 + ((s1 - s0) * k) / n, b = s0 + ((s1 - s0) * (k + 1)) / n;
        out.push({ pts: G.cut(pts, Math.max(s0, a - (k ? 0.15 : 0)), Math.min(s1, b + (k < n - 1 ? 0.15 : 0))), caps: [k === 0, k === n - 1] });
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ painter's masks for the hand (stateless)
  const TOL = 0.06;
  function support(g, n) {
    let lo = Infinity, hi = -Infinity;
    for (const c of g.circles) { const m = dot(c.c, n), e = c.r * Math.sqrt(Math.max(0, 1 - dot(c.a, n) ** 2)); lo = Math.min(lo, m - e); hi = Math.max(hi, m + e); }
    for (const p of g.points) { const m = dot(p, n); lo = Math.min(lo, m - g.pad); hi = Math.max(hi, m + g.pad); }
    return [lo, hi];
  }
  // 1: a in front of b, -1: b in front of a, 0: they cannot overlap on screen
  function frontOf(a, b, base, V) {
    const axes = [...base, ...a.axes, ...b.axes];
    const c = cross(a.axes[0] || Z, b.axes[0] || Z); if (len(c) > 1e-3) axes.push(unit(c));
    const dc = sub(b.cen, a.cen); if (len(dc) > 1e-6) axes.push(unit(dc));
    let best = null, gap = -TOL;
    for (const n of axes) {
      const A = support(a, n), B = support(b, n);
      if (B[0] - A[1] >= gap) { gap = B[0] - A[1]; best = n; }              // b on the +n side of a
      if (A[0] - B[1] > gap) { gap = A[0] - B[1]; best = mul(n, -1); }
    }
    if (best) { const s = dot(best, V); return Math.abs(s) < 1e-6 ? 0 : s > 0 ? -1 : 1; }
    return dot(a.cen, V) >= dot(b.cen, V) ? 1 : -1;
  }

  figure({
    name: 'turning-dial',
    width: 640, height: 470,
    bounds: [
      [BASE.x, BASE.y, -BASE_H - FOOT_H], [BASE.x + BASE.w, BASE.y, -BASE_H - FOOT_H], [BASE.x, BASE.y + BASE.d, -BASE_H - FOOT_H], [BASE.x + BASE.w, BASE.y + BASE.d, -BASE_H - FOOT_H],
      [BASE.x, BASE.y, 0], [BASE.x + BASE.w, BASE.y, 0], [BASE.x, BASE.y + BASE.d, 0], [BASE.x + BASE.w, BASE.y + BASE.d, 0], [0, 0, 40],
    ],
    camera: { azimuth: AZ, elevation: EL, pad: 22 },
    stages: ['Stand', 'Lock', 'Plate', 'Dial', 'Hand', 'Fingers', 'Cables'],
    assemblies: {
      base: { move: [0, 0, -24] },
      lock: { move: [0, 0, 12] },
      plate: { move: [0, 0, 32] },
      dial: { move: [0, 0, 56] },
      hand: { move: [0, 0, 84] },
    },
    explodeOrder: ['hand', 'dial', 'plate', 'lock', 'base'],
    controls: {
      turn: { value: 0, min: -150, max: 150 },   // degrees the dial (and the hand on it) has turned, counter-clockwise from above
      lift: { value: 0, min: 0, max: 1 },        // the middle finger: 0 resting on the face, 1 lifted (22°, 14°, 9° at its three hinges)
      pod: { value: 0, min: 0, max: 1 },         // the pod's break: 0 seated, 1 = 2.2 s after it snapped off (landed, slid, yawed)
    },
    focus: { hand: [4, 0, 26], index: [Math.cos(INDEX_AT) * 50, Math.sin(INDEX_AT) * 50, 12], window: [WINDOW.x + WINDOW.w / 2, WINDOW.y + WINDOW.d / 2, PLATE_Z1], pawl: [PAWL_AT[0], PAWL_AT[1] - 3, 12] },
    meta: {
      readingOf, BREAK_END, rig,
      readout: (v) => {
        const deg = v.turn ?? 0;
        return `dial ${Math.round(readingOf(deg)) % 100} · ${deg.toFixed(1)}°${(v.lift ?? 0) > 0.005 ? ` · finger ${Math.round(22 * v.lift)}°` : ''}${(v.pod ?? 0) * BREAK_END > 0.799 ? ' · pod off' : (v.pod ?? 0) > 0 ? ' · pod flying' : ''}`;
      },
      caption: 'A combination dial on a raised plate: a small robot hand rides the dial and turns with it, a lock wheel under the plate counter-turns at a quarter of the dial\'s speed, the middle finger lifts on three hinges, and a pod snaps off on a ballistic arc.',
    },

    draw(f, v) {
      const { k: K, P } = f, G = K.G, at = f.at;
      const R = rig(v);
      const V = G.viewOf(P);
      const fx = (n) => (Math.round(n * 1e4) / 1e4).toString();
      const planeM = (o, u, w) => { const O = at(o), U = at(add(o, u)), W = at(add(o, w)); return `matrix(${fx(U[0] - O[0])} ${fx(U[1] - O[1])} ${fx(W[0] - O[0])} ${fx(W[1] - O[1])} ${fx(O[0])} ${fx(O[1])})`; };
      const faded = (list, tone) => K.fadedSvg(list, { tone });
      const seam = (F, s, r, slope = 0, tone = 'faint') => K.lineSvg(G.arcOf(F, s, r, P, { slope, least: 0 }), { tone });
      // dots and rings on a surface with a normal: shown only where the surface faces the viewer
      const dotsOf = (list) => list.map(({ p, n, size = 0.5, tone = 'mid' }) => {
        const a = G.fadeOf(dot(unit(n), V), [0.04, 0.42]);
        if (a <= 0.02) return '';
        const [x, y] = at(p);
        return K.dotsSvg([[x, y, a]], { size, tone });
      }).join('');
      const ringsOf = (list) => list.map(({ p, n, r, tone = 'lo' }) => {
        const a = G.fadeOf(dot(unit(n), V), [0.04, 0.3]);
        if (a <= 0.02) return '';
        const B = G.frameAlong(p, n);
        const d = f.path3(Array.from({ length: 18 }, (_, j) => on(B, 0, r * Math.cos((j / 18) * TAU), r * Math.sin((j / 18) * TAU))), true);
        return a >= 0.98 ? K.lineSvg(d, { tone }) : `<g opacity="${a.toFixed(2)}">${K.lineSvg(d, { tone })}</g>`;
      }).join('');

      // ================================================================ back layer: stand, lock, plate, dial
      f.stage('Stand').assembly('base');
      const shadow = f.halo(BASE, -BASE_H - FOOT_H, BASE_H);
      for (const [x, y] of byDepth(K.corners(BASE, 22))) {
        f.cyl(x, y, 7, -BASE_H - FOOT_H, 1.6, { steps: 28, tone: 'lo' });
        f.cyl(x, y, 5.4, -BASE_H - FOOT_H + 1.6, FOOT_H - 1.6, { steps: 28 });
      }
      f.slab(BASE, -BASE_H, BASE_H, { steps: 8, bevel: 1.6, tone: 'mid', first: true, shadow, inner: K.lineSvg(K.sideSeam(BASE, -BASE_H + 4, P, 8), { tone: 'faint' }) });
      const screws = K.corners(BASE, 7);
      f.line(screws.map(([x, y]) => K.ring(x, y, 2.1, 0, P, 16)).join(''), { tone: 'lo' });
      f.dots(screws.map(([x, y]) => [x, y, 0]), { size: 0.5 });
      for (const [x, y] of byDepth(K.corners(PLATE, 12))) f.cyl(x, y, 3.4, 0, PLATE_Z0, { steps: 28, crease: 'none' });
      f.cyl(0, 0, 4.2, 0, LOCK_Z0, { steps: 32, tone: 'lo' });
      f.cyl(WHEEL_AT[0], WHEEL_AT[1], 6.4, 0, LOCK_Z0, { steps: 32, tone: 'lo' });

      // the lock: a pinion on the dial's arbor drives a numbered wheel at 1:4 under the plate (seen through the window)
      f.stage('Lock').assembly('lock');
      const PF = frameT(R.dial, VERT(0, 0));
      f.lathe(roundM(LOCK_Z0, LOCK_Z1, PINION_R), PF, { tone: 'mid' });
      f.raw(K.lineSvg(G.ribsOf(PF, LOCK_Z0 + 0.5, LOCK_Z1 - 0.5, PINION_R, 48, P, { seams: true }), { tone: 'lo' }));
      const WF = frameT(R.wheel, VERT(WHEEL_AT[0], WHEEL_AT[1]));
      f.lathe(roundM(LOCK_Z0, LOCK_Z1, WHEEL_R), WF, { tone: 'hi', crease: 'lo' });
      f.raw(K.lineSvg(G.ribsOf(WF, LOCK_Z0 + 0.5, LOCK_Z1 - 0.5, WHEEL_R, 192, P, { seams: true }), { tone: 'lo' }));
      f.raw(`<g transform="${planeM(on(WF, LOCK_Z1, 0, 0), WF.u, WF.v)}">${WHEEL_FACE}</g>`);
      f.lathe(roundM(LOCK_Z1, LOCK_Z1 + 0.5, 6), WF, { tone: 'mid' });
      f.raw(dotsOf(Array.from({ length: 4 }, (_, j) => ({ p: G.pointOf(WF, LOCK_Z1 + 0.5, 3.8, 0.4 + (j / 4) * TAU), n: WF.a, size: 0.5 }))));

      // the door plate, with a window onto the wheel
      f.stage('Plate').assembly('plate');
      f.halo(K.insetPlan(PLATE, 4), PLATE_Z0, 0.1, { blur: 5 });
      {
        const slab = K.slabOf(PLATE, PLATE_Z0, PLATE_Z1 - PLATE_Z0, P, 8, 1);
        const ring = K.roundedPlan(WINDOW, 4);
        const hole = K.onTop(ring, PLATE_Z1, P, true);
        const [vx, vy] = K.towardViewer(P), cam = K.cameraOf(P), lx = -cam.sinA, ly = cam.cosA;
        const walls = [[], [], [], []], under = [];
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;                 // the ring is counter-clockwise: this points into the hole
          if (nx * vx + ny * vy <= 1e-9) continue;
          const shade = Math.min(3, Math.max(0, Math.floor(((nx * lx + ny * ly + 1) / 2) * 4)));
          walls[shade].push(K.pathOf([at([a[0], a[1], PLATE_Z1]), at([b[0], b[1], PLATE_Z1]), at([b[0], b[1], PLATE_Z0]), at([a[0], a[1], PLATE_Z0])], true));
          under.push(K.pathOf([at([a[0], a[1], PLATE_Z0]), at([b[0], b[1], PLATE_Z0])]));
        }
        const pscrews = K.corners(PLATE, 12);
        const inner = `<defs><clipPath id="td-window"><path d="${hole}"/></clipPath></defs><g clip-path="url(#td-window)">` +
          walls.map((l, s) => (l.length ? `<path class="iso-shade" data-shade="${s}" d="${l.join('')}"/>` : '')).join('') + K.lineSvg(under.join(''), { tone: 'lo' }) + '</g>' +
          K.lineSvg(K.planOutline(K.insetPlan(PLATE, 4), PLATE_Z1, P), { tone: 'faint' }) +
          K.lineSvg(pscrews.map(([x, y]) => K.ring(x, y, 2.4, PLATE_Z1, P, 18)).join(''), { tone: 'lo' }) +
          K.lineSvg(K.planOutline(K.insetPlan(WINDOW, -1.4), PLATE_Z1, P, 4), { tone: 'faint' });
        const part = f.solid({ ...slab, fill: slab.fill + hole, top: slab.top + hole, outline: slab.outline + hole }, [0, 0, (PLATE_Z0 + PLATE_Z1) / 2],
          { box: [PLATE.x, PLATE.y, PLATE_Z0, PLATE.x + PLATE.w, PLATE.y + PLATE.d, PLATE_Z1], tone: 'mid', crease: 'faint', inner });
        part.html = part.html.replace(/class="iso-(fill|top)"/g, 'class="iso-$1" fill-rule="evenodd"');
        f.dots(pscrews.map(([x, y]) => [x, y, PLATE_Z1]), { size: 0.5 });
      }
      {
        const c = Math.cos(INDEX_AT), s = Math.sin(INDEX_AT);
        const wedge = [[DIAL_R + 1.2, -0.7], [DIAL_R + 1.2, 0.7], [DIAL_R + 7.4, 2.6], [DIAL_R + 7.4, -2.6]].map(([r, t]) => [c * r - s * t, s * r + c * t]);
        f.prism(wedge, PLATE_Z1, 3, { tone: 'hi', lit: true, bevel: 0.35 });
      }

      // the dial: a knurled skirt, a bevel carrying the numbered face, and the hub the hand sits on. All turn by v.turn.
      f.stage('Dial').assembly('dial');
      const DF = frameT(R.dial, VERT(0, 0));
      f.lathe(roundM(PLATE_Z1, SKIRT_TOP, DIAL_R), DF, { tone: 'hi', crease: 'lo' });
      f.raw(faded(G.ribsOf(DF, PLATE_Z1 + 0.9, SKIRT_TOP - 0.7, DIAL_R, 150, P, { fade: [0.08, 0.5], seams: true }), 'lo'));
      f.lathe([[SKIRT_TOP, 0], [SKIRT_TOP, DIAL_R], [FACE_Z, FACE_R], [FACE_Z, 0]], DF, { tone: 'hi', crease: 'lo' });
      f.raw(`<g transform="${planeM(on(DF, FACE_Z, 0, 0), DF.u, DF.v)}">${DIAL_FACE}</g><g data-td="face"></g>`);
      f.lathe(roundM(FACE_Z, HUB_TOP, HUB_R), DF, { tone: 'mid' });
      f.raw(seam(DF, FACE_Z + 0.9, HUB_R));

      // the pawl clicks against the knurl: a hinge about its post, 4·sin(turn·π/18) degrees
      f.stage('Plate').assembly('plate');
      f.cyl(PAWL_AT[0], PAWL_AT[1], 2.4, PLATE_Z1, 1, { steps: 24 });
      {
        const ring = [];
        for (let j = 0; j <= 10; j++) ring.push([PAWL_AT[0] + 2.2 * Math.cos((j / 10) * Math.PI), PAWL_AT[1] + 2.2 * Math.sin((j / 10) * Math.PI)]);
        ring.push([PAWL_AT[0] - 0.6, DIAL_R + 0.4], [PAWL_AT[0], DIAL_R + 0.15], [PAWL_AT[0] + 0.6, DIAL_R + 0.4]);
        f.prism(ring.map(([x, y]) => { const q = ap(R.pawl, [x, y, 0]); return [q[0], q[1]]; }), PLATE_Z1 + 1, 1.6, { tone: 'hi', crease: 'lo', bevel: 0.3 });
      }
      f.cyl(PAWL_AT[0], PAWL_AT[1], 1.1, PLATE_Z1 + 2.6, 0.7, { steps: 16 });
      f.dots([[PAWL_AT[0], PAWL_AT[1], PLATE_Z1 + 3.3]], { size: 0.45 });

      // ================================================================ front layer: the hand, built in the dial's frame
      // Every piece: geometry for its silhouette and support (for the masks), its paths and details, in slot order.
      const GOLD = '#d8bb84';
      const pieces = [];
      const lathe = (stage, T, F, meridian, o = {}, det = {}) => pieces.push({ stage, kind: 'lathe', T, F, meridian, o, det });
      const round = (stage, T, F, s0, s1, r, o = {}, det = {}) => {
        const [r0, r1] = Array.isArray(r) ? r : [r, r];
        lathe(stage, T, F, roundM(s0, s1, r0, r1, o.ends || ['flat', 'flat']), { smooth: (o.ends || []).includes('dome'), ...o }, { ...det, radius: (s) => r0 + ((r1 - r0) * (s - s0)) / (s1 - s0 || 1), slope: (r1 - r0) / (s1 - s0 || 1) });
      };
      const bar = (stage, T, F, polygon, s0, s1, o = {}, det = {}) => pieces.push({ stage, kind: 'bar', T, F, polygon, s0, s1, o, det });
      const block = (stage, T, p, z, h, steps, o = {}, det = {}) => bar(stage, T, VERT(0, 0), plan(p, steps), z, z + h, o, det);
      const ball = (stage, T, c, r, o = {}) => pieces.push({ stage, kind: 'ball', T, c, r, o, det: {} });
      const tube = (stage, T, pts, r, o = {}) => pieces.push({ stage, kind: 'tube', T, pts, r, o, det: {} });
      const D = R.dial;

      // ---- the thumb (behind the palm at rest), the palm, cover and everything bolted to the cover
      const THUMB_F = frameOf([KNUCKLE[0], KNUCKLE[1] - KNUCKLE_D, KNUCKLE[2]], [0, -1, 0], Z);
      round('Hand', D, frameOf(G.pointOf(THUMB_F, 3 + THUMB_R, 0, 0), [0, -1, 0], Z), 0, 6.5, THUMB_R, { ends: ['dome', 'dome'], tone: 'hi', crease: 'lo', paint: GOLD }, { seams: [1.2, 5.3] });
      round('Hand', D, THUMB_F, 0, 3, [1.8, 1.25], { tone: 'mid' });
      lathe('Hand', D, frameOf(KNUCKLE, Y, Z), KNUCKLE_M, { tone: 'hi', smooth: true });
      const side = [];
      for (const [y, ny] of [[PALM.y, -1], [PALM.y + PALM.d, 1]]) for (const x of [-11, 3]) side.push({ p: [x, y, HUB_TOP + 5.2], n: [0, ny, 0], size: 0.45 });
      for (const y of [-7, 7]) side.push({ p: [PALM.x, y, HUB_TOP + 5.2], n: [-1, 0, 0], size: 0.45 });
      block('Hand', D, PALM, HUB_TOP, PALM_TOP - HUB_TOP, 4, { tone: 'hi', crease: 'lo', paint: GOLD }, { seams: [HUB_TOP + 2.6], bevel: 0.9, dots: side, rings: side.map((d) => ({ ...d, r: 0.95 })) });
      const cs = [[-13.7, -11.4], [-13.7, 11.4], [9.3, -11.4], [9.3, 11.4]].map(([x, y]) => ({ p: [x, y, COVER_TOP], n: Z, size: 0.48 }));
      block('Hand', D, COVER, PALM_TOP, COVER_TOP - PALM_TOP, 3, { tone: 'mid', paint: GOLD }, { bevel: 0.45, dots: cs, rings: cs.map((d) => ({ ...d, r: 1.1 })) });
      block('Hand', D, CONN, COVER_TOP, 5.2, 2, { tone: 'mid' }, { seams: [COVER_TOP + 1.2], bevel: 0.35 });
      for (const y of Object.values(PORTS)) round('Hand', D, frameOf([PORT_X, y, CABLE_Z], X, Z), 0, 0.7, 1.15, { tone: 'mid' });
      block('Hand', D, { x: CLAMP_X - 1.3, y: -10.4, w: 2.6, d: 6.6, r: 0.6 }, COVER_TOP, CABLE_Z - CLAMP_R - COVER_TOP, 2, { tone: 'mid' });
      block('Hand', D, { x: CLAMP_X - 1.3, y: 6.9, w: 2.6, d: 3.4, r: 0.6 }, COVER_TOP, CABLE_Z - CLAMP_R - COVER_TOP, 2, { tone: 'mid' });
      block('Hand', D, TERM, COVER_TOP, CABLE_Z + 1.8 - COVER_TOP, 2, { tone: 'mid' }, { bevel: 0.3 });
      for (const x of [-5.1, 0.1]) block('Hand', D, { x, y: -1.9, w: 2.4, d: 3.8, r: 0.5 }, COVER_TOP, SADDLE_H, 2, { tone: 'mid' });
      round('Hand', D, VERT(BALL[0], BALL[1]), COVER_TOP, BALL[2] - BALL_R, 1.3, { tone: 'mid' });
      ball('Hand', D, BALL, BALL_R, { tone: 'hi' });
      round('Hand', D, PIST_F, BODY[0], BODY[1], BODY_R, { tone: 'hi', crease: 'lo' }, { seams: [BODY[0] + 1.6, BODY[1] - 1.6] });
      lathe('Hand', D, PIST_F, GLAND_M, { tone: 'mid', smooth: true }, { dots: Array.from({ length: 6 }, (_, j) => ({ p: G.pointOf(PIST_F, GLAND[1], 1.75, 0.3 + (j / 6) * TAU), n: X, size: 0.34 })) });
      round('Hand', D, PIST_F, GLAND[1], ROD_END, 0.95, { tone: 'hi' });
      block('Hand', D, { x: ROD_END, y: -1.9, w: 2.4, d: 3.8, r: 0.5 }, COVER_TOP, PIST_Z + 2.4 - COVER_TOP, 2, { tone: 'mid' }, { bevel: 0.3, dots: [-1, 1].map((sd) => ({ p: [ROD_END + 1.2, sd * 1.9, PIST_Z], n: [0, sd, 0], size: 0.42 })) });
      block('Hand', D, VALVE, COVER_TOP, HOSE_Z + 1.9 - COVER_TOP, 2, { tone: 'mid' }, { seams: [COVER_TOP + 1.2], bevel: 0.3, dots: [[VALVE.x + 0.8, VALVE.y + 0.8], [VALVE.x + VALVE.w - 0.8, VALVE.y + VALVE.d - 0.8]].map(([x, y]) => ({ p: [x, y, HOSE_Z + 1.9], n: Z, size: 0.4 })) });
      const hoseFrom = [PORT_X, HOSE_Y, HOSE_Z], hoseTo = [VALVE.x, HOSE_Y, HOSE_Z], hoseL = len(sub(hoseTo, hoseFrom));
      round('Hand', D, frameOf(hoseFrom, X, Z), 0, FERRULE, 1.25, { tone: 'mid' }, { seams: [0.45] });
      tube('Hand', D, [add(hoseFrom, [FERRULE, 0, 0]), add(hoseFrom, [hoseL - FERRULE, 0, 0])], HOSE_R, { tone: 'hi', rings: { pitch: 1.5, twist: 1.6, cross: true, fade: [0.1, 0.55], tone: 'lo' } });
      round('Hand', D, frameOf(hoseTo, [-1, 0, 0], Z), 0, FERRULE, 1.25, { tone: 'mid' }, { seams: [0.45] });
      round('Hand', D, VERT(POD[0], POD[1]), COVER_TOP, POD_Z, 1.7, { tone: 'mid' });
      bar('Hand', R.pod, VERT(POD[0], POD[1]), HEX, POD_Z, POD_Z + 1.4, { tone: 'hi', crease: 'lo', mark: 'pod' });
      round('Hand', R.pod, VERT(POD[0], POD[1]), POD_Z + 1.4, POD_Z + 2.0, 0.9, { tone: 'mid' }, { dots: [{ p: [POD[0], POD[1], POD_Z + 2.0], n: Z, size: 0.4 }] });

      // ---- three fingers, back to front; the middle one is a hinge chain driven by v.lift
      for (const g of FINGERS) {
        const T1 = g.flex ? R.h1 : D, T2 = g.flex ? R.h2 : D, T3 = g.flex ? R.h3 : D;
        const discs = (J, r, T, sd) => {
          const c = add(J, mul(g.w, sd * (RL + DISC_T / 2))), n = mul(g.w, sd), F = frameOf(c, n, Z), face = on(F, DISC_T / 2, 0, 0);
          round('Fingers', T, F, -DISC_T / 2, DISC_T / 2, r, { tone: 'mid' }, { dots: [{ p: face, n, size: 0.42 }], rings: [{ p: face, n, r: 0.85 }] });
        };
        const link = (C, E, seams, T, mark) => round('Fingers', T, frameOf(C, sub(E, C), Z), 0, len(sub(E, C)), RL, { ends: ['dome', 'dome'], tone: 'hi', crease: 'lo', paint: GOLD, mark }, { seams });
        discs(g.C1, g.R0, D, -1); discs(g.J1, 3.5, T1, -1); discs(g.J2, 3.3, T2, -1);
        link(g.C1, g.E1, [1.2, LENGTHS[0] - 1.2], T1);
        link(g.C2, g.E2, [1.0, LENGTHS[1] - 1.0], T2);
        link(g.C3, g.E3, [0.9], T3, g.flex ? 'led' : null);
        if (g.port) {
          const M = mul(add(g.C1, g.E1), 0.5), z0 = M[2] + RL;
          const ring = [[-2.1, -1.7], [2.1, -1.7], [2.1, 1.7], [-2.1, 1.7]].map(([a, b]) => [M[0] + g.d1[0] * a + g.w[0] * b, M[1] + g.d1[1] * a + g.w[1] * b]);
          bar('Fingers', D, VERT(0, 0), ring, z0, z0 + JUNCTION_H, { tone: 'mid' }, { seams: [z0 + 1], bevel: 0.3 });
          round('Fingers', D, frameOf(PORT_FACE[g.id].face, mul(g.d1, -1), Z), 0, 0.6, 0.95, { tone: 'mid' });
        }
        if (g.guide) {
          const n = unit(cross(g.d2, g.w)), up = n[2] > 0 ? n : mul(n, -1);
          bar('Fingers', T2, { o: g.C2, a: g.d2, u: g.w, v: up }, [[-1.5, RL], [1.5, RL], [1.15, RL + 0.9], [-1.15, RL + 0.9]], 1.1, LENGTHS[1] - 1.1, { tone: 'mid' });
        }
        discs(g.C1, g.R0, D, 1); discs(g.J1, 3.5, T1, 1); discs(g.J2, 3.3, T2, 1);
      }
      // ---- the clamps over the cables, and the three cables (red to finger 1, green to the terminal, blue to finger 3)
      for (const y of Object.values(PORTS)) round('Cables', D, frameOf([CLAMP_X, y, CABLE_Z], X, Z), -CLAMP_T / 2, CLAMP_T / 2, CLAMP_R, { tone: 'mid' });
      for (const c of CABLES) for (const run of cableRuns(c)) tube('Cables', D, run.pts, CABLE_R, { tone: c.colour, caps: run.caps });

      // ---- world geometry, support, silhouettes and markup for every piece
      const LX = ad(D, X), LY = ad(D, Y);
      const built = pieces.map((p) => {
        const o = p.o, det = p.det;
        let paths = null, html = null, sil, circles = [], points = [], pad = 0, axes = [], F = null;
        if (p.kind === 'lathe') {
          F = frameT(p.T, p.F);
          paths = G.lathe(p.meridian, F, P, { smooth: o.smooth ? true : 'auto' });
          sil = [paths.fill];
          for (const [s, r] of p.meridian) { const c = on(F, s, 0, 0); if (r > 1e-9) circles.push({ c, a: F.a, r }); else points.push(c); }
          axes = [F.a];
        } else if (p.kind === 'bar') {
          F = frameT(p.T, p.F);
          paths = G.prismOf(F, p.polygon, p.s0, p.s1, P);
          sil = [paths.fill];
          for (const s of [p.s0, p.s1]) for (const [x, y] of p.polygon) points.push(on(F, s, x, y));
          axes = [F.a, F.u, F.v];
        } else if (p.kind === 'ball') {
          const c = ap(p.T, p.c);
          paths = G.sphereOf(c, p.r, P, { steps: 48 });
          sil = [paths.fill];
          points = [c]; pad = p.r;
          p.c = c;
        } else {
          const pts = p.pts.map((q) => ap(p.T, q));
          const tp = K.T.tubePieces(pts, p.r, P, { caps: o.caps ?? true, rings: o.rings || null });
          sil = tp.map((q) => q.body);
          points = G.resample(pts, 0.8); pad = p.r;
          axes = [unit(sub(pts[pts.length - 1], pts[0]))];
          p.world = pts;
        }
        // details on the surface (seams, a bevel line on the top face, dots, rings)
        let inner = '';
        if (F && det.seams) {
          if (p.kind === 'lathe') inner += det.seams.map((s) => seam(F, s, det.radius(s), det.slope, o.paint ? 'lo' : 'faint')).join('');
          else {
            const d = [];
            for (const s of det.seams) for (let j = 0; j < p.polygon.length; j++) {
              const [x0, y0] = p.polygon[j], [x1, y1] = p.polygon[(j + 1) % p.polygon.length];
              const n = unit(add(mul(F.u, y1 - y0), mul(F.v, -(x1 - x0))));
              if (dot(n, V) > 1e-6 === (polySign(p.polygon) > 0)) d.push(f.path3([on(F, s, x0, y0), on(F, s, x1, y1)]));
            }
            inner += K.lineSvg(d.join(''), { tone: o.paint ? 'lo' : 'faint' });
          }
        }
        if (F && det.bevel && p.kind === 'bar' && dot(F.a, V) > 0.02) {
          const ring = insetPoly(p.polygon, det.bevel);
          inner += K.lineSvg(f.path3(ring.map(([x, y]) => on(F, p.s1, x, y)), true), { tone: 'faint' });
        }
        const tr = (list) => list.map((d) => ({ ...d, p: ap(p.T, d.p), n: ad(p.T, d.n) }));
        if (det.rings) inner += ringsOf(tr(det.rings));
        if (det.dots) inner += dotsOf(tr(det.dots));
        if (o.mark) inner += `<g data-td="${o.mark}"></g>`;
        const g = { circles, points, pad, axes };
        const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        [X, Y, Z].forEach((n, i) => { const [lo, hi] = support(g, n); box[i] = lo; box[i + 3] = hi; });
        return { ...p, paths, sil, inner, g: { ...g, cen: [(box[0] + box[3]) / 2, (box[1] + box[4]) / 2, (box[2] + box[5]) / 2] }, box };
      });
      const HB = built.reduce((b, q) => [0, 1, 2].map((i) => Math.min(b[i], q.box[i])).concat([3, 4, 5].map((i) => Math.max(b[i], q.box[i]))), [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
      const anchor = [(HB[0] + HB[3]) / 2, (HB[1] + HB[4]) / 2, (HB[2] + HB[5]) / 2];

      // ---- emit, in slot order. One shared box and anchor: the runtime keeps this order in every pose and explode.
      f.layer('front');
      let stage = null;
      const parts = built.map((q) => {
        if (q.stage !== stage) { f.stage(q.stage).assembly('hand'); stage = q.stage; }
        const o = { box: HB, anchor, tone: q.o.tone || 'mid', crease: q.o.crease, lit: q.o.lit, paint: q.o.paint };
        if (q.kind === 'tube') {
          const part = f.tube(q.world, q.r, { ...o, caps: q.o.caps ?? true, rings: q.o.rings || null, tone: q.o.tone || 'hi' });
          return part;
        }
        return f.solid(q.paths, anchor, { ...o, inner: q.inner });
      });

      // ---- masks: a later slot is hidden wherever an earlier slot sits in front of it at this pose and these values
      const sx = [cam0(P).sinA, -cam0(P).cosA, 0], sy = [cam0(P).cosA * cam0(P).sinE, cam0(P).sinA * cam0(P).sinE, -cam0(P).cosE];
      const scr = built.map((q) => [support(q.g, sx), support(q.g, sy)]);
      const base = [Z, LX, LY];
      built.forEach((b, j) => {
        const hide = [];
        for (let i = 0; i < j; i++) {
          const a = built[i];
          if (scr[i][0][1] < scr[j][0][0] - 0.3 || scr[j][0][1] < scr[i][0][0] - 0.3 || scr[i][1][1] < scr[j][1][0] - 0.3 || scr[j][1][1] < scr[i][1][0] - 0.3) continue;
          if (frontOf(a.g, b.g, base, V) === 1) hide.push(...a.sil);
        }
        if (!hide.length) return;
        const id = `td-m${j}`;
        const part = parts[j];
        part.html = `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-4000" y="-4000" width="8000" height="8000"><rect x="-4000" y="-4000" width="8000" height="8000" fill="#fff"/>` +
          hide.map((d) => `<path d="${d}" fill="#000" stroke="#000" stroke-width="1.3" stroke-linejoin="round"/>`).join('') + `</mask></defs><g mask="url(#${id})">${part.html}</g>`;
      });
    },

    // ------------------------------------------------------------------ the LED's light on the face, the LED, the sparks
    shaders: {
      pool: {
        layer: 'between',
        frag: `
uniform vec3 uLed;uniform vec3 uLedDir;uniform vec4 uDial;uniform float uOn;uniform float uLight;
void main(){
  vec2 vb=vbOf(gl_FragCoord.xy);
  vec3 p=onFloor(vb,uDial.z);
  vec2 d=p.xy-uDial.xy;
  float c=cos(uDial.w),s=sin(uDial.w);
  vec2 q=vec2(c*d.x+s*d.y,-s*d.x+c*d.y);
  float r=length(q);
  float face=(1.-smoothstep(${FACE_R.toFixed(1)}-3.,${FACE_R.toFixed(1)}-1.,r))*smoothstep(${HUB_R.toFixed(1)}+.2,${HUB_R.toFixed(1)}+1.6,r);
  vec3 v=p-uLed;float d2=dot(v,v);float dd=sqrt(d2);
  float lens=.3+.7*pow(max(0.,dot(v/dd,uLedDir)),1.5);
  float lambert=max(0.,(uLed.z-uDial.z+.6)/dd);
  float grain=.84+.16*noise2(vec2(atan(q.y,q.x)*180.,r*.6));
  float lit=1.-exp(-420.*lens*lambert/(d2+10.)*grain*face);
  vec3 seen=mix(vec3(1.),vec3(.40,.84,.60),.7*lit);
  vec3 ab=1.-seen;float a=max(ab.r,max(ab.g,ab.b));
  vec4 light=vec4(vec3(a)-ab,a);
  vec3 glow=vec3(.25,1.,.58)*lit*.55;
  vec4 dark=vec4(glow,max(glow.r,max(glow.g,glow.b)));
  gl_FragColor=mix(dark,light,uLight)*uOn;
}`,
        uniforms: (ctx) => glState(ctx).pool,
      },
      led: {
        layer: 'over',
        frag: `
uniform vec3 uLedP;uniform float uLedFace;uniform float uOn;uniform float uLight;
uniform vec3 uSock;uniform float uTau;uniform float uFloor;uniform float uSparkOn;
vec4 over(vec4 t,vec4 u){return t+u*(1.-t.a);}
vec4 inkFor(vec3 seen,float cover){vec3 ab=1.-seen;float a=max(max(ab.r,max(ab.g,ab.b)),cover);return vec4(vec3(a)-ab,a);}
vec4 sparkInk(float heat,float along,float young){
  vec3 tail=mix(vec3(.78,.2,.04),vec3(1.,.55,.08),smoothstep(.35,.8,heat));
  vec3 head=mix(tail,vec3(1.,.74,.2),smoothstep(.55,.9,heat)*smoothstep(.5,1.,along));
  vec3 seen=mix(head,vec3(1.,.95,.82),young*smoothstep(.8,1.,along));
  float a=.88*smoothstep(0.,.3,along)*smoothstep(.12,.45,heat);
  vec4 light=vec4(seen*a,a);
  vec3 hot=mix(vec3(1.,.35,.05),vec3(1.,.9,.6),young*along)*(.4+.6*heat);
  return mix(vec4(hot*a,a),light,uLight);
}
void main(){
  vec2 vb=vbOf(gl_FragCoord.xy);
  float px=uView.x/uCanvas.x;
  vec2 c=project(uLedP);
  float R=.52*uK;
  float d=length(vb-c);
  float body=1.-smoothstep(R-.6*px,R+.6*px,d);
  float core=1.-smoothstep(R*.32,R*.55+.5*px,d);
  float rim=smoothstep(R*.55,R,d);
  vec3 seen=mix(mix(vec3(.18,.70,.43),vec3(.11,.52,.31),rim),vec3(.90,1.,.94),core);
  vec4 lightLed=inkFor(seen,.92)*body;
  vec3 hot=mix(vec3(.2,1.,.55),vec3(.92,1.,.95),core)*body;
  float halo=exp(-d*d/(R*R*4.))*.35;
  vec4 darkLed=over(vec4(hot,body),vec4(vec3(.25,1.,.58)*halo,halo));
  vec4 led=mix(darkLed,lightLed,uLight)*smoothstep(.02,.3,uLedFace)*uOn;
  vec4 sparks=vec4(0.);
  float w=max(.35+.6*px,1.25*px);
  for(int i=0;i<24;i++){
    float fi=float(i);
    float h1=hash12(vec2(fi*1.618+.31,3.7)),h2=hash12(vec2(fi*2.414+.17,9.1)),h3=hash12(vec2(fi*3.303+.53,15.3)),h4=hash12(vec2(fi*1.111+.71,21.9)),h5=hash12(vec2(fi*2.718+.29,27.4));
    float age=uTau-h4*.08;
    float life=.3+h5*.45;
    if(age<=0.||age>=life)continue;
    float a=h1*6.2831853;float tilt=.35+h2*.9;float speed=16.+h3*22.;
    vec3 v0=vec3(cos(a)*sin(tilt),sin(a)*sin(tilt),cos(tilt))*speed;
    vec3 p=uSock+v0*age+vec3(0.,0.,-49.)*age*age;
    if(p.z<uFloor)continue;
    vec3 vel=v0+vec3(0.,0.,-98.)*age;
    vec2 hd=project(p);vec2 tl=project(p-vel*.05);
    float heat=1.-age/life;
    vec2 ab=hd-tl;float l2=max(dot(ab,ab),1e-6);
    float t=clamp(dot(vb-tl,ab)/l2,0.,1.);
    float dist=length(vb-tl-ab*t);
    float cover=1.-smoothstep(w*.5-.5*px,w*.5+.5*px,dist);
    if(cover<=0.)continue;
    sparks=over(sparkInk(heat,t,step(.65,heat))*cover,sparks);
  }
  gl_FragColor=over(sparks*uSparkOn,led);
}`,
        uniforms: (ctx) => glState(ctx).led,
      },
    },
  });

  // ------------------------------------------------------------------ small helpers used above
  function cam0(P) { return figureK().cameraOf(P); }
  function polySign(poly) { let a = 0; for (let i = 0; i < poly.length; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length]; a += x0 * y1 - x1 * y0; } return a; }
  function insetPoly(poly, by) {
    const n = poly.length, s = polySign(poly) > 0 ? 1 : -1;
    const nrm = poly.map(([x0, y0], i) => { const [x1, y1] = poly[(i + 1) % n], l = Math.hypot(x1 - x0, y1 - y0) || 1; return [(-(y1 - y0) / l) * s, ((x1 - x0) / l) * s]; });
    return poly.map(([x, y], i) => { const a = nrm[(i + n - 1) % n], b = nrm[i], m = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(m[0], m[1]) || 1; return [x + (m[0] / l) * by, y + (m[1] / l) * by]; });
  }
  // the shaders' uniforms: the same rig the parts are drawn from, plus each assembly's offset this frame
  function glState(ctx) {
    const R = rig(ctx.v), hand = ctx.offset('hand'), dial = ctx.offset('dial');
    const fig = ctx.fig, P = ctx.P, c = cam0(P);
    const V = [c.cosA * c.cosE, c.sinA * c.cosE, c.sinE];
    const shown = (mark) => {
      if (!fig || !fig.parts) return 1;
      const i = fig.parts.findIndex((p) => p.html.includes(`data-td="${mark}"`));
      const F = fig.frame;
      return i >= 0 && F && F.drop && F.drop[i] ? F.drop[i].o : 1;
    };
    const light = fig && fig.el && fig.el.getAttribute('data-theme') === 'dark' ? 0 : 1;
    const ledOn = shown('led'), faceOn = shown('face');
    const led = add(R.led, hand);
    return {
      pool: { uLed: led, uLedDir: R.ledDir, uDial: [dial[0], dial[1], FACE_Z + dial[2], R.turn], uOn: Math.min(ledOn, faceOn), uLight: light },
      led: { uLedP: led, uLedFace: dot(R.ledDir, V), uOn: ledOn, uLight: light, uSock: add(R.socket, hand), uTau: R.tau, uFloor: FACE_Z + dial[2], uSparkOn: R.tau > 0 ? shown('pod') : 0 },
    };
  }
})();
