// Rocket engine hanging in a vertical test stand, ported from the anatomy skill's examples/raptor-engine for film. The engine gimbals on its thrust puck while the actuator rods stroke, eleven assemblies come apart, and the throttle lights a shader plume with shock diamonds.
// Full-flow staged combustion: an oxygen turbopump and an oxygen-rich preburner, a methane turbopump and a fuel-rich preburner, a
// 300-bar chamber with no igniter of its own, a regeneratively cooled bell, the ducts, sense lines and the controller's harness.
// Round parts are kit lathes (any axis), pipes and cables are kit tubes. Items are drawn in the settled painter's order the
// upstream build produced with its audit (kit/audit.mjs A.settle), baked below as ORDER. Every engine part is built in the
// engine's own frame and turned about the gimbal pivot by v.gimbal (f.turn / f.rot), so the gimbal is a rigid tilt; the
// stand stays put, the actuator rods and the flexible lines that bridge stand and engine are rebuilt between the two.
(() => {
  const DEG = Math.PI / 180;
  const TAU = Math.PI * 2;
  const W = 932, H = 900, AZIMUTH = 38, ELEVATION = 27;
  const Z_EXIT = 172, TOP = 310, BEAM_Z = Z_EXIT + TOP + 23, BEAM_H = 28;
  const DECK = { x: -150, y: -150, w: 300, d: 300, r: 10 }, DECK_H = 15, FOOT_H = 8;
  const COLUMN = 24, COLUMN_AT = [[-124, 124], [124, -124]];
  const CONE_TIP = 32, CHAMBER_BAR = 300, SEA_LEVEL_TF = 230, EXIT_M = 1.3;
  const BACK_TF = (101325 * Math.PI * (EXIT_M / 2) ** 2) / 9806.65;
  const VACUUM_TF = SEA_LEVEL_TF + BACK_TF;
  const PIVOT_S = 297.5;                                   // the thrust puck's centre: the gimbal pivot
  const PIVOT = [0, 0, Z_EXIT + PIVOT_S];
  const GIMBAL_AXIS = [Math.SQRT1_2, Math.SQRT1_2, 0];    // tilt about the 45° line: the bell swings toward the columns
  const EXIT_R = 64.6;

  // ---- pure local geometry (engine frame at gimbal 0), shared by every draw
  const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
  const unit3 = (a) => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const polar = (deg, r, s, centre = [0, 0]) => [centre[0] + r * Math.cos(deg * DEG), centre[1] + r * Math.sin(deg * DEG), Z_EXIT + s];
  const dir = (deg) => [Math.cos(deg * DEG), Math.sin(deg * DEG), 0];
  const out = (deg, r, z) => [r * Math.cos(deg * DEG), r * Math.sin(deg * DEG), z];
  const ENGINE = { o: [0, 0, Z_EXIT], a: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] };
  const FTP_DEG = -20;
  const FTP_AT = [72 * Math.cos(FTP_DEG * DEG), 72 * Math.sin(FTP_DEG * DEG)];
  const FTP = { o: [FTP_AT[0], FTP_AT[1], Z_EXIT], a: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] };
  const DECKF = { o: [0, 0, 0], a: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] };
  const pointOf = (F, s, r, angle) => { const c = Math.cos(angle), n = Math.sin(angle); return [0, 1, 2].map((i) => F.o[i] + F.a[i] * s + r * (c * F.u[i] + n * F.v[i])); };
  const ftp = (deg, r, s) => pointOf(FTP, s, r, deg * DEG);
  const LUGS = [[135, 185], [-45, -45]];
  const ex = (F, s) => [F.o[0], F.o[1], F.o[2] + s];

  // explode vectors (upstream PIECES moves) and the plumbing lines' own vectors
  const MOVE = {
    gimbal: [0, 0, 0], otp: [0, 0, -26], orpb: [0, 0, -52], lox: out(166, 52, -12), chamber: [0, 0, -80], nozzle: [0, 0, -120],
    ftp: out(FTP_DEG, 70, -46), hotgas: out(FTP_DEG, 36, -62), downcomer: out(40, 66, -84), plumbing: [0, 0, 0], controller: out(70, 70, -28), stand: [0, 0, 0],
  };
  const SUB = {
    'plumbing-jacket': out(-120, 50, -10), 'plumbing-lox': out(86, 50, -16), 'plumbing-press-lox': out(205, 30, -8), 'plumbing-press-ch4': out(-70, 46, -30),
    'plumbing-purge-chamber': out(-140, 45, -10), 'plumbing-purge-ftp': out(-80, 35, -15), 'plumbing-igniter': out(160, 40, -40),
  };
  const STAGE_OF = {
    stand: 'Test stand', gimbal: 'Gimbal and oxygen side', otp: 'Gimbal and oxygen side', orpb: 'Gimbal and oxygen side', lox: 'Gimbal and oxygen side',
    chamber: 'Main chamber', nozzle: 'Nozzle', ftp: 'Methane side', hotgas: 'Methane side', downcomer: 'Methane side', controller: 'Plumbing and harness',
  };

  const bell = (s) => 36 + 29 * (1 - Math.pow(s / 120, 1.6));
  const bellSlope = (s) => (-29 * 1.6 * Math.pow(s / 120, 0.6)) / 120;
  const BELL_AT = [3.2, 14, 28, 44, 60, 76, 92, 106, 116];
  const BELL_STEPS = 96, BELL_SKIRT = BELL_AT.length - 2;
  const MANIFOLD_S = 109, MANIFOLD_TUBE = 4.6, TEE = 6.6, DOWN_R = 4.6;
  const bellGap = (r) => Math.min(...Array.from({ length: 241 }, (_, i) => Math.hypot(i / 2 - MANIFOLD_S, bell(i / 2) - r)));
  let MANIFOLD_R = 40;
  while (bellGap(MANIFOLD_R) < TEE + 0.3) MANIFOLD_R += 0.05;
  const PORTS = [12, 132, 252];
  const OTP_REACH = 7, OTP_FLANGE_R = 9.4, FTP_REACH = 7.5, FTP_FLANGE_R = 8.6;
  const radiusOn = (profile, s) => {
    let i = 1;
    while (i < profile.length - 1 && profile[i][0] < s) i++;
    const [s0, r0] = profile[i - 1], [s1, r1] = profile[i];
    return r0 + ((r1 - r0) * (s - s0)) / (s1 - s0 || 1);
  };
  const slopeOn = (profile, s) => (radiusOn(profile, s + 0.01) - radiusOn(profile, s - 0.01)) / 0.02;
  const throat = (s) => Math.sqrt(24.2 ** 2 + ((s < 146 ? 0.997 : 0.95) * (s - 146)) ** 2);
  const throatSlope = (s) => ((s < 146 ? 0.994 : 0.9025) * (s - 146)) / throat(s);
  const THROAT = [...Array.from({ length: 15 }, (_, i) => 123.5 + (22.5 * i) / 15), ...Array.from({ length: 11 }, (_, i) => 146 + (16 * i) / 10)].map((s, i, all) => [s, throat(s), i && i < all.length - 1 ? 1 : 0]);
  const DOME_PROFILE = [[210, 34.4], [214, 34, 1], [218, 32, 1], [222, 27.5]];
  const FTP_LOW_PROFILE = [[166, 3.5], [168, 8, 1], [171, 10.6, 1], [175, 11.6], [194, 11.6]];
  const puck = (s) => 18.4 - (s < 297.5 ? 5 : 3.4) * (Math.abs(s - 297.5) / 5.5) ** 4;
  const puckSlope = (s) => ((s < 297.5 ? 5 : -3.4) * 4 * Math.abs(s - 297.5) ** 3) / 5.5 ** 4;
  const PUCK = Array.from({ length: 23 }, (_, i) => { const s = 292 + (11 * i) / 22; return [s, puck(s), i && i < 22 ? 1 : 0]; });
  const CONE_Q = 0.8;
  const coneShare = (s) => Math.max(1e-4, 1 - (s - 4) / (CONE_TIP - 4));
  const cone = (s) => 48 * coneShare(s) ** CONE_Q;
  const coneSlope = (s) => ((-48 * CONE_Q) / (CONE_TIP - 4)) * coneShare(s) ** (CONE_Q - 1);
  const CONE = Array.from({ length: 33 }, (_, i) => { const s = 4 + (CONE_TIP - 4) * (1 - (1 - i / 32) ** 2); return i === 32 ? [CONE_TIP, 0] : [s, cone(s), i ? 1 : 0]; });
  const CLAMP_HALF = 0.9;

  // Settled painter's order of the upstream build's items (front svg), by item id; "@n" marks the n-th item of a repeated name.
  const ORDER = 'nozzle.boss#2 nozzle.turned0 nozzle.bell0 nozzle.manifold:8 nozzle.blind@2 nozzle.manifold:9 nozzle.stub@2 nozzle.bell1 nozzle.manifold:7 nozzle.tee#3 nozzle.pad@2 nozzle.bell2 nozzle.pad#2 nozzle.manifold:6 nozzle.manifold:10 nozzle.bell3 nozzle.bell4 nozzle.manifold:5 nozzle.manifold:11 nozzle.bell5 nozzle.bell6 nozzle.blind nozzle.stub nozzle.tee#2 nozzle.sides plumbing.pigtail#2:0 plumbing.pigtail#2:1 nozzle.bell7 nozzle.pad@3 plumbing.pigtail#2.shell nozzle.manifold:12 plumbing.pigtail#2.end nozzle.lip plumbing.socket#2 plumbing.transducer#2 chamber.turned120 chamber.boss#3 nozzle.manifold:4 chamber.boss#4 nozzle.pad@4 plumbing.purge-chamber:3 chamber.turned124 plumbing.pigtail#3:1 plumbing.purge-chamber:2 nozzle.manifold:13 plumbing.pigtail#3.end plumbing.socket#3 nozzle.boss plumbing.pigtail#3:0 plumbing.purge-chamber.band plumbing.pigtail#3.shell nozzle.manifold:3 plumbing.transducer#3 plumbing.purge-chamber:1 chamber.jacket chamber.boss#5 plumbing.press-ch4:1 chamber.boss#6 chamber.ball-stud#4 chamber.ball-stud#3 plumbing.press-ch4:0 plumbing.press-ch4.flange chamber.ring nozzle.boss#3 plumbing.igniter-orpb:0 plumbing.igniter-orpb.flange nozzle.pad nozzle.manifold:14 orpb.boss#2 chamber.jacket#2 plumbing.press-ch4:2 plumbing.purge-chamber:0 plumbing.lox-to-frpb:1 plumbing.lox-to-frpb.band nozzle.manifold:2 plumbing.jacket-to-orpb:2 chamber.ring#2 plumbing.jacket-to-orpb.band plumbing.igniter-orpb:1 chamber.jacket#3 plumbing.jacket-to-orpb:1 plumbing.socket plumbing.press-lox:0 nozzle.tee ftp.strut#3 plumbing.jacket-to-orpb:3 plumbing.pigtail.end plumbing.lox-to-frpb:0 plumbing.press-ch4:3 plumbing.pigtail:1 plumbing.purge-chamber.flange plumbing.press-lox.flange plumbing.purge-ftp:0 stand.actuator.eye nozzle.sense-pad plumbing.lox-to-frpb:2 plumbing.sense1.flange nozzle.stub@3 chamber.boss#2 plumbing.igniter-orpb.flange#2 otp.boss#3 nozzle.manifold:1 otp.boss#2 chamber.turned194 nozzle.manifold:0 nozzle.port-flange lox.inlet-pad plumbing.lox-to-frpb.flange plumbing.press-lox:1 plumbing.purge-ftp:1 plumbing.transducer plumbing.press-ch4.band downcomer.duct.flange#2 plumbing.jacket-to-orpb.flange chamber.jacket-pad plumbing.jacket-to-frpb.flange plumbing.pigtail:0 plumbing.jacket-tee plumbing.pigtail.shell plumbing.jacket-to-frpb:0 orpb.jacket-pad otp.lug plumbing.purge-ftp.band plumbing.sense1:0 plumbing.jacket-to-frpb:1 plumbing.purge-ftp.flange lox.tap-pad lox.duct:4 plumbing.jacket-to-orpb:0 plumbing.press-lox.band plumbing.press-ch4:4 lox.duct:5 otp.boss#4 lox.duct:3 plumbing.purge-ftp:2 downcomer.duct:12 plumbing.jacket-to-frpb:2 plumbing.jacket-to-frpb.band plumbing.press-lox:2 ftp.ball-stud#6 plumbing.jacket-to-frpb:3 plumbing.lox-to-frpb:3 plumbing.sense1:1 ftp.ball-stud#5 otp.volute:0 plumbing.press-ch4:5 lox.duct.valve plumbing.purge-ftp:3 chamber.boss plumbing.jacket-to-frpb:4 plumbing.press-lox:3 stand.actuator.rod orpb.boss lox.duct.valve.neck chamber.hot-pad otp.volute:1 controller.cable-block:3 chamber.sense-port plumbing.purge-ftp.band#2 hotgas.duct.flange#2 chamber.turned205 lox.duct.valve.actuator downcomer.duct:11 plumbing.purge-ftp:5 plumbing.jacket-to-frpb.flange#2 chamber.sense-tee hotgas.duct:1 plumbing.press-ch4:6 ftp.jacket-pad plumbing.purge-ftp:4 plumbing.press-lox.band#2 controller.cable-mov.shell plumbing.purge-chamber.flange#2 chamber.turned210 plumbing.sense1:2 orpb.turned222 lox.duct:2 lox.duct.flange#2 orpb.lox-pad orpb.turned226 plumbing.sense0.flange orpb.turned242 plumbing.lox-to-frpb:4 hotgas.duct.band controller.cable-mov:3 controller.harness-mfv:3 hotgas.duct:0 controller.cable-block:2 plumbing.purge-ftp.flange#2 orpb.exciter plumbing.press-lox:4 lox.duct:1 otp.turned246 controller.cable-orpb.shell hotgas.duct.flange plumbing.lox-to-frpb.band#2 ftp.hot-pad ftp.turned166 ftp.feed-pad plumbing.lox-to-frpb.flange#2 plumbing.press-ch4:7 controller.harness-pickup:3 controller.harness-mfv:4 controller.cable-block:4 plumbing.lox-to-frpb:12 lox.duct:0 plumbing.sense1:3 chamber.clamp-stud stand.actuator.motor otp.lug@2 plumbing.lox-to-frpb:11 plumbing.sense0:0 controller.cable-orpb:5 stand.actuator#2.eye controller.jbox ftp.balance:0 ftp.balance.flange#2 otp.volute:2 plumbing.lox-to-frpb.band#4 plumbing.lox-to-frpb:10 controller.cable-mov:2 plumbing.press-ch4.band#2 stand.cable-press.shell controller.harness-mfv:2 plumbing.lox-to-frpb:5 downcomer.duct:10 lox.duct.flange controller.harness-frpb:3 controller.clamp controller.cable-block:1 controller.cable-jbox.end plumbing.lox-to-frpb:9 controller.harness-pickup:2 plumbing.press-lox:5 stand.cable-press:0 controller.jbox-bracket controller.harness-frpb:4 gimbal.boss#3 gimbal.boss#4 ftp.turned194 otp.outlet otp.housing plumbing.press-ch4:8 ftp.exciter chamber.ball-stud controller.harness-pickup:4 chamber.clamp-stud#2 controller.cable-jbox:0 plumbing.sense1:4 controller.cable-orpb:4 controller.harness-mfv:5 plumbing.lox-to-frpb:6 controller.harness-frpb.shell chamber.ball-stud#2 otp.ball-stud orpb.boss#3 plumbing.lox-to-frpb:8 controller.cable-block:5 downcomer.duct.band#3 ftp.balance.flange stand.actuator.barrel controller.harness-mfv:1 otp.ball-stud#2 plumbing.press-lox.band#3 ftp.boss plumbing.lox-to-frpb.band#3 plumbing.lox-to-frpb:7 orpb.sense-boss controller.cable-block.end chamber.sense-boss ftp.volute:0 controller.cable-mov:1 chamber.boss#7 controller.harness-frpb:2 chamber.clamp-stud#4 controller.clamp#2 controller.harness-frpb:8 stand.cable-press:1 ftp.turned198 ftp.strut ftp.strut#2 controller.harness-frpb:5 chamber.clamp-stud#3 otp.turned283 chamber.sense-elbow controller.harness-pickup:1 controller.bracket controller.harness-pickup:8 ftp.ball-stud#2 orpb.sense-elbow downcomer.duct:9 ftp.igniter-plug controller.harness-frpb:14 controller.harness-frpb:7 ftp.ball-stud#3 plumbing.sense1:5 controller.harness-frpb:6 controller.harness-pickup:5 otp.volute:7 plumbing.sense0:1 ftp.ball-stud#4 plumbing.press-ch4:9 otp.turned286 plumbing.sense2.flange controller.cable-jbox.end@2 stand.actuator.gearbox plumbing.press-lox:6 controller.clamp#4 ftp.ball-stud controller.harness-frpb:13 controller.harness-pickup:7 controller.harness-frpb:12 controller.harness-frpb:9 plumbing.sense5.flange ftp.igniter-elbow controller.harness-pickup:6 controller.harness-mfv:6 otp.volute:3 controller.cable-block:6 controller.harness-mfv:9 controller.clamp#3 stand.actuator.head controller.harness-mfv:8 stand.cable-press:2 controller.harness-mfv:7 otp.boss downcomer.duct.band#2 controller.cable-orpb:3 controller.box controller.connector controller.harness-mfv.end controller.cable-jbox:1 controller.connector#2 controller.cable-block:0 controller.harness-mfv:0 controller.connector#5 ftp.turned216 plumbing.sense1:6 plumbing.igniter-frpb.flange plumbing.sense4.flange controller.harness-frpb:1 controller.connector#3 controller.harness-frpb:10 gimbal.turned292 stand.actuator#2.rod controller.cable-mov.end ftp.volute:1 stand.actuator.clevis controller.harness-pickup:9 controller.harness-pickup.end controller.cable-block.shell controller.cable-mov:0 plumbing.sense0:2 ftp.boss#2 plumbing.igniter-frpb.flange#2 plumbing.sense2:0 controller.harness-frpb:11 controller.harness-pickup:0 plumbing.sense3.flange downcomer.duct:8 stand.actuator.pivot controller.harness-mfv:10 plumbing.sense5:0 plumbing.press-ch4:10 stand.cable-press:3 controller.connector#4 gimbal.turned303 plumbing.sense3:4 plumbing.igniter-frpb:0 plumbing.sense3:0 controller.harness-frpb.end plumbing.sense3:3 stand.actuator.mount plumbing.sense4:0 plumbing.press-lox:7 controller.harness-frpb:0 controller.connector#6 plumbing.igniter-frpb:1 downcomer.duct.band ftp.housing otp.volute:6 controller.cable-orpb.end controller.cable-orpb:2 plumbing.block plumbing.port4 otp.volute:4 plumbing.sense3:2 controller.harness-pickup:10 controller.harness-mfv:11 plumbing.press-lox.coupling ftp.boss#3 stand.cable-press:4 plumbing.sense3:1 plumbing.sense6.flange ftp.pickup plumbing.press-ch4:11 plumbing.sense4:2 plumbing.port5 controller.cable-orpb:0 stand.quick-disconnect downcomer.duct:7 plumbing.sense4:1 plumbing.sense5:1 otp.volute:5 ftp.volute:2 controller.harness-pickup.shell stand.actuator#2.barrel plumbing.sense6:0 gimbal.boss gimbal.boss#2 plumbing.port6 controller.harness-mfv:12 controller.cable-orpb:1 stand.cable-press:5 controller.harness-pickup:11 ftp.turned250 plumbing.sense6:5 plumbing.press-ch4:12 controller.harness-pickup:12 downcomer.duct:6 plumbing.sense6:1 stand.cable-press.shell@2 ftp.turned262 plumbing.press-ch4.coupling plumbing.sense6:2 plumbing.sense6:4 controller.harness-mfv:13 plumbing.sense6:3 stand.feed.flange downcomer.duct.bellows#5 stand.feed:0 stand.quick-disconnect#2 ftp.volute:3 downcomer.duct:5 downcomer.duct.bellows#4 stand.actuator#2.motor stand.actuator#2.gearbox stand.actuator#2.head stand.actuator#2.clevis stand.feed.bellows stand.actuator#2.pivot downcomer.duct:4 downcomer.duct.bellows#3 stand.feed.bellows#2 downcomer.duct:3 downcomer.duct.bellows#2 stand.feed.bellows#3 downcomer.duct:2 stand.actuator#2.mount stand.feed.bellows#4 downcomer.duct.bellows ftp.volute:4 stand.feed.bellows#5 ftp.outlet downcomer.duct.flange downcomer.duct:0 stand.feed.bellows#6 controller.harness-mfv:14 downcomer.duct.valve stand.feed.bellows#7 downcomer.duct:1 stand.feed:1 downcomer.duct.valve.neck stand.feed:2 downcomer.duct.valve.actuator controller.harness-mfv:15 stand.feed.band controller.harness-mfv.shell stand.feed:3 controller.harness-mfv:16 stand.feed:4 stand.feed.flange#2 stand.feed-bracket stand.loadcell stand.gland stand.loadcell-cable:0 stand.crosshead stand.beam'.split(' ');
  const RANK = new Map(ORDER.map((id, i) => [id, i]));

  // honest world boxes
  const boxOf = (pts, pad = 0) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const p of pts) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], p[i] - pad); b[i + 3] = Math.max(b[i + 3], p[i] + pad); }
    return b;
  };
  /** box of the turned solid on frame F between s0 and s1, radius r (a circle's exact extent per world axis) */
  const frameBox = (F, s0, s1, r) => {
    const e = [0, 1, 2].map((i) => r * Math.sqrt(Math.max(0, 1 - F.a[i] * F.a[i])));
    const c0 = add3(F.o, mul3(F.a, s0)), c1 = add3(F.o, mul3(F.a, s1));
    return [0, 1, 2].map((i) => Math.min(c0[i], c1[i]) - e[i]).concat([0, 1, 2].map((i) => Math.max(c0[i], c1[i]) + e[i]));
  };
  const ballBox = (c, r) => [c[0] - r, c[1] - r, c[2] - r, c[0] + r, c[1] + r, c[2] + r];
  const EMPTY = { fill: '', shades: [], top: '', outline: '' };

  figure({
    name: 'raptor-engine',
    width: W, height: H,
    bounds: [
      ...[[DECK.x, DECK.y], [DECK.x + DECK.w, DECK.y], [DECK.x + DECK.w, DECK.y + DECK.d], [DECK.x, DECK.y + DECK.d]].flatMap(([x, y]) => [[x, y, -DECK_H - FOOT_H], [x, y, 0]]),
      [COLUMN_AT[0][0] - COLUMN, COLUMN_AT[0][1] + COLUMN, BEAM_Z + BEAM_H],
      [COLUMN_AT[1][0] + COLUMN, COLUMN_AT[1][1] - COLUMN, BEAM_Z + BEAM_H],
      [-190 / Math.SQRT2, 190 / Math.SQRT2, BEAM_Z + BEAM_H],
      [190 / Math.SQRT2, -190 / Math.SQRT2, BEAM_Z + BEAM_H],
    ],
    pivot: [0, 0, 250],
    camera: { azimuth: AZIMUTH, elevation: ELEVATION, pad: 26 },
    stages: ['Test stand', 'Gimbal and oxygen side', 'Main chamber', 'Nozzle', 'Methane side', 'Plumbing and harness'],
    assemblies: {
      stand: { move: MOVE.stand }, gimbal: { move: MOVE.gimbal }, otp: { move: MOVE.otp }, orpb: { move: MOVE.orpb }, lox: { move: MOVE.lox },
      chamber: { move: MOVE.chamber }, nozzle: { move: MOVE.nozzle }, ftp: { move: MOVE.ftp }, hotgas: { move: MOVE.hotgas },
      downcomer: { move: MOVE.downcomer }, controller: { move: MOVE.controller },
      ...Object.fromEntries(Object.entries(SUB).map(([name, move]) => [name, { move }])),
    },
    // upstream stagger: nozzle first, the gimbal last; the plumbing lines leave together where the plumbing did
    explodeOrder: ['nozzle', 'downcomer', 'controller', ...Object.keys(SUB), 'lox', 'ftp', 'hotgas', 'chamber', 'orpb', 'otp', 'gimbal', 'stand'],
    controls: {
      throttle: { value: 0, min: 0, max: 1 },     // 0 cold → 1 full thrust: chamber pressure is throttle × 300 bar
      gimbal: { value: 0, min: -8, max: 8 },      // degrees about the 45° line through the thrust puck
    },
    focus: {
      pipework: [24, -8, Z_EXIT + 214],           // hot-gas manifold, downcomer, struts and sense lines
      exit: [0, 0, Z_EXIT],                       // nozzle exit, where the plume starts
      gimbal: [0, 0, Z_EXIT + PIVOT_S],           // thrust puck, actuator eyes and the load cell
      controller: [-11, 52, Z_EXIT + 244],        // engine controller and harness connectors
    },
    meta: {
      chamberBar: CHAMBER_BAR, vacuumTf: VACUUM_TF, backTf: BACK_TF,
      readout(v) {
        const pc = Math.max(0, Math.min(1, v.throttle || 0));
        const g = v.gimbal || 0;
        const tilt = Math.abs(g) >= 0.05 ? ` · gimbal ${g > 0 ? '+' : '−'}${Math.abs(g).toFixed(1)}°` : '';
        if (pc < 0.005) return `1,630 kg · cold${tilt}`;
        const fmt = (x) => Math.round(x).toLocaleString('en-US');
        return `Pc ${fmt(pc * CHAMBER_BAR)} bar · ${fmt(Math.max(0, VACUUM_TF * pc - BACK_TF))} tf${tilt}`;
      },
      caption: 'A full-flow staged-combustion methane engine hangs from its test stand: all the oxygen drives the oxygen pump through an oxygen-rich preburner, all the methane drives the methane pump through a fuel-rich preburner, and the two hot gases meet in a 300-bar chamber that has no igniter of its own.',
    },

    draw(f, v) {
      const { k, P } = f;
      const G = k.G, T = k.T;
      const V = G.viewOf(P), KS = G.scaleOf(P);
      const P0 = { azimuth: AZIMUTH, elevation: ELEVATION, scale: P.scale, origin: P.origin };   // rest view: route geometry never depends on the camera
      const V0 = G.viewOf(P0);
      const at = (p) => k.iso(p, P);
      const S = (paths, style) => k.solidSvg(paths, style);
      const Ln = (d, style) => k.lineSvg(d, style);
      const Dots = (points, style) => k.dotsSvg(points, style);
      const Faded = (list, style) => k.fadedSvg(list, style);
      const FADE = [0.04, 0.42];

      // ---- the gimbal: a rigid turn of every engine part about the puck
      const ga = Math.max(-15, Math.min(15, v.gimbal || 0)) * DEG;
      const Wp = (p) => (ga ? f.rot(p, GIMBAL_AXIS, ga, PIVOT) : p);
      const Wd = (d) => (ga ? f.rot(d, GIMBAL_AXIS, ga) : d);
      const WF = (F) => (ga ? f.turn(F, GIMBAL_AXIS, ga, PIVOT) : F);
      const ENG = { p: Wp, d: Wd, F: WF }, FIX = { p: (p) => p, d: (d) => d, F: (F) => F };
      const spaceOf = (piece) => (piece === 'stand' ? FIX : ENG);
      const EW = WF(ENGINE), FW = WF(FTP);

      // ---- items, in creation order like the upstream recorder; emitted later in ORDER
      const items = [];
      const counts = new Map();
      const seen = new Map();
      const nameFor = (base) => { const c = (counts.get(base) ?? 0) + 1; counts.set(base, c); return c === 1 ? base : `${base}#${c}`; };
      const rideOf = (piece, move) => (move ? Object.keys(MOVE).find((id) => MOVE[id] === move) ?? piece : piece);
      function put(piece, ref, svg, { bias = 0, move, ride, name, box } = {}) {
        const mv = move ?? MOVE[piece];
        const rd = ride ?? rideOf(piece, move);
        const nm = name ?? nameFor(`${piece}.item`);
        const n = (seen.get(nm) ?? 0) + 1;
        seen.set(nm, n);
        const asm = MOVE[rd] === mv ? rd : Object.keys(SUB).find((a) => SUB[a] === mv);
        if (!asm) throw new Error(`raptor-engine: no assembly for ${nm}`);
        items.push({ id: n === 1 ? nm : `${nm}@${n}`, piece, asm, stage: STAGE_OF[asm] ?? 'Plumbing and harness', at: ref, bias, svg, box });
      }

      // chunk plan for a route whose shape changes with the gimbal: the rest layout's chunk counts, re-spread on this layout
      const runsOf = (total, gaps) => {
        const cuts = gaps.map(([a, b]) => [Math.max(0, Math.min(a, b)), Math.min(total, Math.max(a, b))]).filter(([a, b]) => b - a > 1e-6).sort((x, y) => x[0] - y[0]);
        const runs = [];
        let pos = 0;
        for (const [a, b] of cuts) { if (a > pos + 1e-6) runs.push([pos, a]); pos = Math.max(pos, b); }
        if (total > pos + 1e-6) runs.push([pos, total]);
        return runs;
      };
      const breaksFor = (rest, cur, maxLength) => {
        const r0 = runsOf(rest.total, rest.gaps), r1 = runsOf(cur.total, cur.gaps);
        // more runs than the rest layout has chunks: close the narrowest gaps until every run can hold a chunk
        const restChunks = r0.reduce((s, [a, b]) => s + Math.max(1, Math.ceil((b - a) / maxLength - 1e-9)), 0);
        while (r1.length > restChunks && r1.length > 1) {
          let k = 0;
          for (let i = 1; i < r1.length - 1; i++) if (r1[i + 1][0] - r1[i][1] < r1[k + 1][0] - r1[k][1]) k = i;
          r1.splice(k, 2, [r1[k][0], r1[k + 1][1]]);
          // the caller cuts the tube by cur.gaps too: keep only the gaps still between runs, and the ends
          cur.gaps = [...(r1[0][0] > 1e-6 ? [[0, r1[0][0]]] : []), ...r1.slice(1).map((run, i) => [r1[i][1], run[0]]),
            ...(cur.total - r1[r1.length - 1][1] > 1e-6 ? [[r1[r1.length - 1][1], cur.total]] : [])];
        }
        const chunks = (x) => Math.max(1, Math.ceil(x / maxLength - 1e-9));
        let plan = r0.map(([a, b]) => chunks(b - a));
        if (r0.length !== r1.length) {
          // The gimbal opened or closed a gap, so the line has a different number of runs here. Keep the rest layout's
          // chunk total (the part list must not change between poses) and share it over this pose's runs by length.
          const total = plan.reduce((s, n) => s + n, 0);
          if (total < r1.length) throw new Error('raptor-engine: a flexible line has more runs than chunks');
          const lens = r1.map(([a, b]) => b - a), sum = lens.reduce((s, l) => s + l, 0) || 1;
          const want = lens.map((l) => 1 + ((total - r1.length) * l) / sum);
          plan = want.map(Math.floor);
          const order = want.map((w, i) => [w - Math.floor(w), i]).sort((x, y) => y[0] - x[0]);
          for (let k = 0, left = total - plan.reduce((s, n) => s + n, 0); k < left; k++) plan[order[k % order.length][1]]++;
        }
        return r1.flatMap(([a, b], i) => {
          const n = plan[i];
          return Array.from({ length: n - 1 }, (_, c) => a + ((b - a) * (c + 1)) / n);
        });
      };

      // A tube in chunks, one item per chunk like the upstream build. tubePieces walks the whole route for every sample
      // (O(n²) on long lines), so each chunk is cut first and laid out on its own: the same spans, caps, lead overlaps and stripes.
      const LEAD = 0.5;
      const spansOf = (total, gaps, breaks, maxLength) => {
        const cuts = gaps.map(([a, b]) => [Math.max(0, Math.min(a, b)), Math.min(total, Math.max(a, b))]).filter(([a, b]) => b - a > 1e-6).sort((x, y) => x[0] - y[0]);
        const runs = [];
        let pos = 0;
        for (const [a, b] of cuts) { if (a > pos + 1e-6) runs.push([pos, a, pos > 0, true]); pos = Math.max(pos, b); }
        if (total > pos + 1e-6) runs.push([pos, total, pos > 0, cuts.length > 0 && cuts[cuts.length - 1][1] >= total - 1e-6]);
        const pieces = [];
        for (const [from, to, gapStart, gapEnd] of runs) {
          const stops = [from, ...breaks.filter((b) => b > from + 1e-6 && b < to - 1e-6).sort((x, y) => x - y), to];
          for (let i = 0; i < stops.length - 1; i++) {
            const a = stops[i], b = stops[i + 1];
            const count = Math.max(1, Math.ceil((b - a) / maxLength - 1e-9));
            for (let c = 0; c < count; c++) pieces.push({ from: a + ((b - a) * c) / count, to: a + ((b - a) * (c + 1)) / count, open0: !(i === 0 && c === 0), open1: !(i === stops.length - 2 && c === count - 1), gap0: i === 0 && c === 0 && gapStart, gap1: i === stops.length - 2 && c === count - 1 && gapEnd });
          }
        }
        return pieces;
      };
      function tubeItems(piece, route, r, { name, tone = 'hi', bias = 0, move, maxLength = 30, spacing = 2.2, breaks = [], gaps = [], caps = true } = {}) {
        const id = nameFor(name ?? `${piece}.tube`);
        const total = G.pathLength(route);
        const radiusAt = typeof r === 'function' ? r : () => r;
        const wide = Math.max(...Array.from({ length: 33 }, (_, i) => radiusAt(i / 32))) * KS > 1.3;
        const capOpt = [caps].flat();
        spansOf(total, gaps, breaks, maxLength).forEach((pc, index) => {
          const openStart = pc.open0 && pc.from > 0, openEnd = pc.open1 && pc.to < total;
          const a = openStart ? pc.from - LEAD : pc.from, b = openEnd ? pc.to + LEAD : pc.to;
          const ends = [!pc.open0 && (pc.from <= 1e-6 || pc.gap0), !pc.open1 && (pc.to >= total - 1e-6 || pc.gap1)];
          const capped = [ends[0] && (pc.gap0 || capOpt[0]), ends[1] && (pc.gap1 || capOpt[capOpt.length - 1])];
          const rr = typeof r === 'function' ? (u) => radiusAt(Math.min(1, Math.max(0, (a + u * (b - a)) / total))) : r;
          const [part] = T.tubePieces(G.cut(route, a, b), rr, P, { maxLength: 1e9, spacing, caps: capped, stripes: wide });
          const most = typeof r === 'function' ? Math.max(rr(0), rr(0.5), rr(1)) : r;
          put(piece, G.pointAlong(route, (pc.from + pc.to) / 2), T.tubeSvg(part, { tone }), { bias, move, name: `${id}:${index}`, box: boxOf(part.points, most) });
        });
        return id;
      }

      // host shapes for seated pads, in the engine's local frame
      const curveOf = (profile, radius) => {
        if (radius) return radius;
        const rising = profile.every((p, i) => !i || p[0] - profile[i - 1][0] > 1e-9);
        return rising ? G.profileCurve(profile).radius : (s) => radiusOn(profile, s);
      };
      const lathHost = (piece, F, profile, radius) => {
        const ss = profile.map((p) => p[0]);
        const s0 = Math.min(...ss), s1 = Math.max(...ss), curve = curveOf(profile, radius), N = 160;
        const table = Array.from({ length: N + 1 }, (_, i) => curve(s0 + ((s1 - s0) * i) / N));
        const r = (s) => { const x = ((s - s0) / (s1 - s0 || 1)) * N, i = Math.max(0, Math.min(N - 1, Math.floor(x))); return table[i] + (table[i + 1] - table[i]) * (x - i); };
        return { kind: 'lathe', piece, F, s0, s1, r };
      };
      const tubeHost = (piece, points, r) => ({ kind: 'tube', piece, points, r });
      const insideOf = (host, p) => {
        if (host.kind === 'lathe') {
          const q = sub3(p, host.F.o), s = dot3(q, host.F.a);
          if (s < host.s0 || s > host.s1) return false;
          return len3(sub3(q, mul3(host.F.a, s))) < host.r(s);
        }
        const pts = host.points;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], d = sub3(pts[i], a), l2 = dot3(d, d) || 1;
          const t = Math.max(0, Math.min(1, dot3(sub3(p, a), d) / l2));
          if (len3(sub3(p, add3(a, mul3(d, t)))) < host.r) return true;
        }
        return false;
      };

      function turned(piece, F, profile, style = {}, { extra = '', inner = '', bias = 0, move, rims, bevel = 0, steps, name, radius, fill, smooth = profile.some((point) => point[2]) } = {}) {
        const sp = spaceOf(piece), Fw = sp.F(F);
        const paths = G.solidOf(profile, Fw, P, { bevel, smooth: smooth === true ? { rows: Math.max(...profile.map(([, r]) => r)) < 20 ? 3 : 5 } : smooth, ...(rims ? { rims } : {}), ...(steps ? { steps } : {}), ...(fill ? { fill } : {}) });
        const mid = (profile[0][0] + profile[profile.length - 1][0]) / 2;
        const id = nameFor(name ?? `${piece}.turned${Math.round(profile[0][0])}`);
        const ss = profile.map((p) => p[0]);
        put(piece, sp.p(add3(F.o, mul3(F.a, mid))), S(paths, { tone: 'hi', ...style, inner: inner ? Ln(inner, { tone: 'faint' }) : '' }) + extra,
          { bias, move, name: id, box: frameBox(Fw, Math.min(...ss), Math.max(...ss), Math.max(...profile.map(([, r]) => r))) });
        return lathHost(piece, F, profile, radius);
      }
      const band = (piece, F, s0, s1, r, style = {}, options = {}) => turned(piece, F, [[s0, r], [s1, r]], style, options);

      function flangeAt(piece, centre, axis, r, thick, { bolts = 8, tone = 'hi', move, bias = 0, boltR, name, sp = spaceOf(piece) } = {}) {
        const Fw = sp.F(G.frameAlong(centre, axis));
        const id = nameFor(name ?? `${piece}.flange`);
        const paths = G.disc(-thick / 2, thick / 2, r, Fw, P);
        const faces = [];
        const towards = dot3(Fw.a, V) > 0 ? thick / 2 : -thick / 2;
        if (Math.abs(dot3(Fw.a, V)) > 0.12 && bolts) faces.push(Dots(G.dotsOf(Fw, towards, boltR ?? r * 0.74, bolts, P, { all: true }), { size: 0.42, tone: 'mid' }));
        put(piece, sp.p(centre), S(paths, { tone }) + faces.join(''), { bias, move, name: id, box: frameBox(Fw, -thick / 2, thick / 2, r) });
      }

      function pipeLayout(control, r, { bend = 2.6, flanges = [true, true], flangeR = 1.55, coupling = false, bands = [], bellows = null, valve = null, gaps: extra = [] }) {
        const flangeRs = [flangeR].flat().length > 1 ? [flangeR].flat() : [flangeR, flangeR].flat();
        if (coupling) flanges = [flanges[0], false];
        const line = G.fillet(control, Math.max(r * bend, 3), r > 3 ? 24 : 12, { P: P0, tube: r });
        const total = G.pathLength(line);
        const collars = [];
        [[0, -1], [total, 1]].forEach(([along, sign], index) => {
          if (!flanges[index]) return;
          const thick = Math.max(0.9, r * 0.55);
          const tangent = G.tangentAlong(line, along);
          collars.push({ kind: 'flange', centre: add3(G.pointAlong(line, along), mul3(tangent, (-sign * thick) / 2)), tangent, radius: r * flangeRs[index], thick, gap: sign < 0 ? [0, thick] : [total - thick, total] });
        });
        if (coupling) {
          const thick = Math.max(1.6, r * 1.4);
          collars.push({ kind: 'coupling', centre: G.pointAlong(line, total - thick / 2), tangent: G.tangentAlong(line, total), radius: r * 1.5, thick, gap: [total - thick, total] });
        }
        const ring = (along, radius, thick, kind) => collars.push({ kind, centre: G.pointAlong(line, along), tangent: G.tangentAlong(line, along), radius, thick, gap: [along - thick / 2, along + thick / 2] });
        for (const share of bands) ring(total * share, r * 1.18, Math.max(0.8, r * 0.7), 'band');
        if (bellows) {
          const [from, to, count] = bellows;
          for (let i = 0; i < count; i++) ring(total * (from + ((to - from) * i) / (count - 1)), r * 1.26, Math.max(0.6, r * 0.3), 'bellows');
        }
        const gaps = [...collars.map(({ gap }) => gap), ...extra];
        if (valve) {
          const along = valve[0] > 1 ? valve[0] : total * valve[0];
          gaps.push([along - valve[1] * 2.4, along + valve[1] * 2.4]);
        }
        return { line, total, collars, gaps };
      }
      /** a pipe through local control points; `fixed` trailing points belong to the stand and stay put while the engine turns */
      function pipe(piece, control, r, opts = {}) {
        const { tone = 'hi', move, bias = 0, maxLength = 26, spacing, name, breaks = [], fixed = 0 } = opts;
        const sp = spaceOf(piece);
        let L, lineW, breaksW = breaks, maxW = maxLength, csp = sp;
        if (!fixed) {
          L = pipeLayout(control, r, opts);
          lineW = L.line.map(sp.p);
        } else {
          const world = control.map((p, i) => (i < control.length - fixed ? ENG.p(p) : p));
          L = pipeLayout(world, r, opts);
          breaksW = breaksFor(pipeLayout(control, r, opts), L, maxLength);
          maxW = 1e9;
          lineW = L.line;
          csp = FIX;
        }
        const owner = tubeItems(piece, lineW, r, { name: name ?? `${piece}.pipe`, tone, bias, move, maxLength: maxW, spacing: spacing ?? Math.max(0.8, Math.min(2.4, r * 0.18)), gaps: L.gaps, breaks: breaksW });
        for (const { kind, centre, tangent, radius, thick } of L.collars)
          flangeAt(piece, centre, tangent, radius, thick, { bolts: kind === 'flange' && r > 3 ? 8 : 0, tone: kind === 'flange' || kind === 'coupling' ? tone : 'mid', move, bias, name: `${owner}.${kind}`, sp: csp });
        L.line.owner = owner;
        return L.line;
      }

      // a rounded box on an engine part: the kit's extrude, built in the engine frame so it turns with the gimbal
      const signedArea = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; a += ax * by - bx * ay; } return a / 2; };
      const oriented = (pts) => (signedArea(pts) < 0 ? [...pts].reverse() : pts);
      const cycRuns = (flags, want) => {
        const n = flags.length, runs = [];
        const start = flags.findIndex((flag, i) => flag !== flags[(i + n - 1) % n]);
        if (start < 0) return flags[0] === want ? [Array.from({ length: n + 1 }, (_, i) => i % n)] : [];
        let run = null;
        for (let step = 0; step < n; step++) {
          const i = (start + step) % n;
          if (flags[i] === want) { if (!run) run = [i]; run.push((i + 1) % n); } else if (run) { runs.push(run); run = null; }
        }
        if (run) runs.push(run);
        return runs;
      };
      function extrudeIn(sp, ring, z, height, bevel = 0) {
        const n = ring.length, counter = signedArea(ring) > 0;
        const { sinA, cosA } = k.cameraOf(P);
        const up = sp.d([0, 0, 1]), fromAbove = dot3(up, V) >= 0;
        const normals = ring.map(([ax, ay], i) => {
          const [bx, by] = ring[(i + 1) % n], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
          return counter ? [dy / l, -dx / l] : [-dy / l, dx / l];
        });
        const worldN = normals.map(([nx, ny]) => sp.d([nx, ny, 0]));
        const facing = worldN.map((nw) => dot3(nw, V) > 1e-9);
        const capZ = fromAbove ? z + height : z, baseZ = fromAbove ? z : z + height;
        const top = ring.map(([x, y]) => at(sp.p([x, y, capZ])));
        const bottom = ring.map(([x, y]) => at(sp.p([x, y, baseZ])));
        const outline = [], crease = [];
        for (const run of cycRuns(facing, false)) outline.push(k.pathOf(run.map((i) => top[i])));
        for (const run of cycRuns(facing, true)) { crease.push(k.pathOf(run.map((i) => top[i]))); outline.push(k.pathOf(run.map((i) => bottom[i]))); }
        for (let i = 0; i < n; i++) if (facing[(i + n - 1) % n] !== facing[i]) outline.push(k.pathOf([top[i], bottom[i]]));
        const fill = k.pathOf(G.hullOf([...top, ...bottom]), true);
        const buckets = [[], [], [], []];
        const [lx, ly] = [-sinA, cosA];
        for (let i = 0; i < n; i++) {
          if (!facing[i]) continue;
          const lit = (worldN[i][0] * lx + worldN[i][1] * ly + 1) / 2;
          buckets[Math.min(3, Math.max(0, Math.floor(lit * 4)))].push(k.pathOf(oriented([top[i], top[(i + 1) % n], bottom[(i + 1) % n], bottom[i]]), true));
        }
        let bevelD;
        if (bevel > 0) {
          const inset = ring.map(([x, y], i) => {
            const [ax, ay] = normals[(i + n - 1) % n], [bx, by] = normals[i];
            const mx = ax + bx, my = ay + by, l = Math.hypot(mx, my) || 1;
            return [x - (mx / l) * bevel, y - (my / l) * bevel];
          });
          const insetTop = inset.map(([x, y]) => at(sp.p([x, y, capZ])));
          bevelD = cycRuns(facing, true).map((run) => k.pathOf([top[run[0]], ...run.slice(1, -1).map((i) => insetTop[i]), top[run[run.length - 1]]])).join('');
        }
        return { fill, outline: outline.join(''), crease: crease.join(''), top: k.pathOf(oriented(top), true), shades: buckets.map((p) => p.join('')), bevel: bevelD };
      }
      const outlineIn = (sp, plan, z, steps = 8) => k.pathOf(k.roundedPlan(plan, steps).map(([x, y]) => at(sp.p([x, y, z]))), true);
      const onTopIn = (sp, points, z) => k.pathOf(points.map(([x, y]) => at(sp.p([x, y, z]))));
      const seamIn = (sp, plan, z, steps = 8) => {
        const ring = k.roundedPlan(plan, steps), n = ring.length, counter = signedArea(ring) > 0;
        const facing = ring.map(([ax, ay], i) => { const [bx, by] = ring[(i + 1) % n], dx = bx - ax, dy = by - ay; const [nx, ny] = counter ? [dy, -dx] : [-dy, dx]; return dot3(sp.d([nx, ny, 0]), V) > 1e-9; });
        return cycRuns(facing, true).map((run) => k.pathOf(run.map((i) => at(sp.p([ring[i][0], ring[i][1], z]))))).join('');
      };
      const corner3 = (plan, inset, z) => k.corners(plan, inset).map(([x, y]) => [x, y, z]);

      function boxAt(piece, plan, z, h, style = {}, { extra = '', bias = 0, move, bevel = 0.5, steps = 3, name } = {}) {
        const sp = spaceOf(piece);
        const centre = [plan.x + plan.w / 2, plan.y + plan.d / 2, z + h / 2];
        const id = nameFor(name ?? `${piece}.box`);
        const paths = sp === FIX ? k.slabOf(plan, z, h, P, steps, bevel) : extrudeIn(sp, k.roundedPlan(plan, steps), z, h, bevel);
        const corners = [[plan.x, plan.y], [plan.x + plan.w, plan.y], [plan.x + plan.w, plan.y + plan.d], [plan.x, plan.y + plan.d]].flatMap(([x, y]) => [[x, y, z], [x, y, z + h]]).map(sp.p);
        put(piece, sp.p(centre), S(paths, { tone: 'hi', ...style }) + extra, { bias, move, name: id, box: boxOf(corners) });
      }

      function valveOn(piece, line, share, r, { move, tone = 'hi', name, side = [0, 0, 1] } = {}) {
        const sp = spaceOf(piece);
        const total = G.pathLength(line);
        const along = share > 1 ? share : total * share;
        const centre = G.pointAlong(line, along);
        const tangent = G.tangentAlong(line, along);
        const Fw = sp.F(G.frameAlong(centre, tangent));
        const body = r * 1.85;
        const id = nameFor(name ?? `${line.owner}.valve`);
        const crown = body * 1.08;
        const bulge = (x) => r * 1.45 + (crown - r * 1.45) * Math.sqrt(Math.max(0, 1 - (x / (r * 1.6)) ** 2));
        const bulgeSlope = (x) => {
          if (Math.abs(x) >= r * 1.6 - 1e-9) return 0;
          const t = Math.max(-0.995, Math.min(0.995, x / (r * 1.6)));
          return (-(crown - r * 1.45) * t) / (r * 1.6 * Math.sqrt(1 - t * t));
        };
        const meridian = [[-r * 2.4, 0], [-r * 2.4, r * 1.45], ...Array.from({ length: 17 }, (_, i) => { const x = r * 1.6 * Math.sin(((i - 8) / 8) * (Math.PI / 2)); return [x, bulge(x), i && i < 16 ? 1 : 0]; }), [r * 2.4, r * 1.45], [r * 2.4, 0]];
        put(piece, sp.p(centre),
          S(G.lathe(meridian, Fw, P, { steps: 36, fill: 'hull', smooth: { slope: bulgeSlope, rows: 3 } }), { tone }) + Dots([...G.dotsOf(Fw, -r * 2.4, r * 1.2, 8, P, { all: true }), ...G.dotsOf(Fw, r * 2.4, r * 1.2, 8, P, { all: true })].filter((_, i) => i % 2 === 0), { size: 0.4, tone: 'mid' }),
          { move, name: id, box: frameBox(Fw, -r * 2.4, r * 2.4, crown) });
        const up = unit3(side);
        const NFw = sp.F(G.frameAlong(centre, up));
        const s0 = body * 1.08 - 0.25, s1 = body * 1.08 + body * 0.45;
        put(piece, sp.p(add3(centre, mul3(up, (s0 + s1) / 2))), S(G.disc(s0, s1, r * 0.5, NFw, P), { tone }), { move, bias: 0.2, name: `${id}.neck`, box: frameBox(NFw, s0, s1, r * 0.5) });
        if (up[2] > 0.99) {
          const top = add3(centre, [0, 0, s1]);
          const plan = { x: top[0] - r * 1.5, y: top[1] - r * 1.5, w: r * 3, d: r * 3, r: 0.8 };
          const lid = top[2] + r * 2.2;
          boxAt(piece, plan, top[2], r * 2.2, { tone }, {
            move, bias: 0.3, name: `${id}.actuator`,
            extra: Ln(outlineIn(sp, k.insetPlan(plan, 0.8), lid, 2), { tone: 'faint' }) + Dots([at(sp.p([plan.x + 1.2, plan.y + 1.2, lid])), at(sp.p([plan.x + plan.w - 1.2, plan.y + plan.d - 1.2, lid]))], { size: 0.4 }),
          });
          const port = [top[0], top[1], lid];
          return { port, approach: add3(port, [0, 0, 5]), lid };
        }
        const can = [[s1, 0], [s1, r * 1.5], [s1 + r * 2.2, r * 1.5], [s1 + r * 2.2, 0]];
        const end = s1 + r * 2.2;
        put(piece, sp.p(add3(centre, mul3(up, (s1 + end) / 2))),
          S(G.lathe(can, NFw, P, { steps: 32, bevel: 0.6 }), { tone }) + Ln(G.circleOf(NFw, end, r * 1.1, P, 24), { tone: 'faint' }) + Dots(G.dotsOf(NFw, end, r * 1.25, 4, P, { all: true, phase: Math.PI / 4 }), { size: 0.4 }),
          { move, bias: 0.3, name: `${id}.actuator`, box: frameBox(NFw, s1, end, r * 1.5) });
        const port = add3(centre, mul3(up, end));
        return { port, approach: add3(port, mul3(up, 5)) };
      }

      function ballAt(piece, centre, r, { move, tone = 'mid', bias = 0, name, sp = spaceOf(piece) } = {}) {
        const id = nameFor(name ?? `${piece}.ball`);
        const c = sp.p(centre);
        put(piece, c, S(G.sphereOf(c, r, P, { steps: G.stepsFor(r, 32) }), { tone }), { move, bias, name: id, box: ballBox(c, r) });
      }

      function elbow(piece, face, normal, faceR, toward, ball, rim, { name } = {}) {
        const centre = add3(face, mul3(normal, Math.sqrt(ball ** 2 - faceR ** 2)));
        ballAt(piece, centre, ball, { tone: 'hi', name });
        const axis = unit3(sub3(toward, centre));
        return add3(centre, mul3(axis, Math.sqrt(ball ** 2 - rim ** 2)));
      }

      const sideOn = (d) => unit3(cross3(unit3(sub3(V0, mul3(d, dot3(V0, d)))), d));

      function boss(piece, centre, outward, r, length, { move, tone = 'hi', bias = 0.1, name, host, ring = true } = {}) {
        if (host) return padOn(piece, host, centre, outward, r, length, { move, tone, bias, name: name ?? `${piece}.boss`, ring });
        const sp = spaceOf(piece);
        const F = G.frameAlong(centre, outward), Fw = sp.F(F);
        const id = nameFor(name ?? `${piece}.boss`);
        put(piece, sp.p(add3(centre, mul3(F.a, length / 2))), S(G.disc(0, length, r, Fw, P), { tone }) + (ring && dot3(Fw.a, V) > 0.15 ? Ln(G.circleOf(Fw, length, r * 0.55, P, 16), { tone: 'faint' }) : ''),
          { bias, move, name: id, box: frameBox(Fw, 0, length, r) });
        return add3(centre, mul3(F.a, length));
      }

      function padOn(piece, host, point, outward, a, h, { move, name, tone = 'hi', bias = 0.1, ring = false } = {}) {
        const sp = spaceOf(piece);
        const hosts = [host].flat();
        const inside = (p) => hosts.some((shape) => insideOf(shape, p));
        const axis = unit3(outward);
        const F = G.frameAlong(point, axis), Fw = sp.F(F);
        const start = (angle) => {
          let lo = -2.5 * a, hi = h;
          if (!inside(pointOf(F, lo, a, angle))) return 0;
          for (let step = 0; step < 26; step++) { const mid = (lo + hi) / 2; if (inside(pointOf(F, mid, a, angle))) lo = mid; else hi = mid; }
          return hi;
        };
        const n = G.stepsFor(a, 24);
        const starts = Array.from({ length: n }, (_, j) => start((j / n) * TAU));
        const lookup = (angle) => starts[((Math.round((angle / TAU) * n) % n) + n) % n];
        const id = nameFor(name ?? `${piece}.pad`);
        const face = ring && dot3(Fw.a, V) > 0.15 ? Ln(G.circleOf(Fw, h, a * 0.55, P, 16), { tone: 'faint' }) : '';
        put(piece, sp.p(add3(point, mul3(axis, h / 2))), S(G.saddleOf(Fw, a, lookup, h, P, { steps: n }), { tone }) + face,
          { bias, move, name: id, box: frameBox(Fw, Math.min(0, ...starts), h, a) });
        return add3(point, mul3(axis, h));
      }

      const CABLES = [];
      /** a cable through local points; `fixed` trailing points belong to the stand */
      function cable(piece, points, { move, bias = 0.2, r = 0.62, bend = 6, name, clamps = [], shells = [false, false], fixed = 0 } = {}) {
        const sp = fixed ? FIX : spaceOf(piece);
        const layout = (pts) => {
          const route = G.fillet(pts, bend, 12, { P: P0, tube: r });
          const total = G.pathLength(route);
          const SHELL = 2.2;
          const gaps = [...clamps.flatMap(({ centre, axis, radius }) => T.crossingsOf(route, centre, axis, radius).map((x) => [x - CLAMP_HALF - 0.05, x + CLAMP_HALF + 0.05])), ...(shells[0] ? [[0, SHELL]] : []), ...(shells[1] ? [[total - SHELL, total]] : [])];
          return { route, total, gaps };
        };
        const world = fixed ? points.map((p, i) => (i < points.length - fixed ? ENG.p(p) : p)) : points;
        const L = layout(world);
        const route = L.route, total = L.total;
        CABLES.push({ piece, route });
        const breaks = fixed ? breaksFor(layout(points), L, 14) : [];
        const id = tubeItems(piece, fixed ? route : route.map(sp.p), r, { name: name ?? `${piece}.cable`, tone: 'mid', bias, move, maxLength: fixed ? 1e9 : 14, spacing: 1, gaps: L.gaps, breaks });
        [0, 1].forEach((index) => {
          const end = index ? route[route.length - 1] : route[0];
          const endW = sp.p(end);
          if (!shells[index]) {
            put(piece, endW, Dots([at(endW)], { size: 0.5, tone: 'hi' }), { bias: bias + 0.15, move, name: `${id}.end`, box: ballBox(endW, 0.5 / KS) });
            return;
          }
          const tangent = G.tangentAlong(route, index ? total : 0);
          const Fw = sp.F(G.frameAlong(end, tangent));
          const SHELL = 2.2;
          const [s0, s1] = index ? [-SHELL, 0] : [0, SHELL];
          const outer = index ? s0 : s1;
          put(piece, sp.p(add3(end, mul3(tangent, (s0 + s1) / 2))),
            S(G.disc(s0, s1, r * 2, Fw, P, { bevel: 0.25 }), { tone: 'mid' }) + (dot3(mul3(Fw.a, index ? -1 : 1), V) > 0.2 ? Ln(G.circleOf(Fw, outer, r * 1.1, P, 12), { tone: 'faint' }) : ''),
            { bias: bias + 0.1, move, name: `${id}.shell`, box: frameBox(Fw, s0, s1, r * 2) });
        });
        return route;
      }

      function clampAt(piece, centre, axis, r, { move, bias = 0.3, name = `${piece}.clamp` } = {}) {
        const sp = spaceOf(piece);
        const Fw = sp.F(G.frameAlong(centre, axis));
        const id = nameFor(name);
        put(piece, sp.p(centre), S(G.disc(-CLAMP_HALF, CLAMP_HALF, r, Fw, P), { tone: 'mid' }), { bias, move, name: id, box: frameBox(Fw, -CLAMP_HALF, CLAMP_HALF, r) });
      }

      // ================================================================ the stand's floor: deck, cone, deluge (back layer, under the plume)
      const back = [];       // { svg, at, box, layer }
      const bk = (svg, ref, box, layer = 'back') => back.push({ svg, at: ref, box, layer });
      const bkAdd = (svg) => { back[back.length - 1].svg += svg; };
      const FEET = [[-132, -132], [132, -132], [-132, 132], [132, 132], [0, -132], [0, 132], [-132, 0], [132, 0]].sort((a, b) => k.depthOf([a[0], a[1], 0], P0) - k.depthOf([b[0], b[1], 0], P0));
      for (const [x, y] of FEET) {
        bk(S(k.cylinder(x, y, 10, -DECK_H - FOOT_H, 2, P, 28), { tone: 'lo' }), [x, y, -DECK_H - FOOT_H + 1], [x - 10, y - 10, -DECK_H - FOOT_H, x + 10, y + 10, -DECK_H - FOOT_H + 2]);
        bk(S(k.cylinder(x, y, 7.5, -DECK_H - FOOT_H + 2, FOOT_H - 2, P, 28), { tone: 'mid' }), [x, y, -DECK_H - FOOT_H / 2], [x - 7.5, y - 7.5, -DECK_H - FOOT_H + 2, x + 7.5, y + 7.5, -DECK_H]);
      }
      bk(S(k.slabOf(DECK, -DECK_H, DECK_H, P, 8, 1.6), { tone: 'mid' }), [0, 0, -DECK_H / 2], [DECK.x, DECK.y, -DECK_H, DECK.x + DECK.w, DECK.y + DECK.d, 0]);
      bkAdd(Ln(k.planOutline(k.insetPlan(DECK, 7), 0, P), { tone: 'lo' }));
      const DECK_SCREWS = k.corners(DECK, 15);
      bkAdd(Ln(DECK_SCREWS.map(([x, y]) => k.ring(x, y, 3, 0, P, 18)).join(''), { tone: 'lo' }));
      bkAdd(Dots(DECK_SCREWS.map(([x, y]) => at([x, y, 0])), { size: 0.55 }));
      const SIDE = k.sideTicks(DECK.x + 20, DECK.x + DECK.w - 20, 10, 5, DECK.x + DECK.w, 0, [2.4, 4.6], P, 'y');
      bkAdd(Ln(SIDE.minor, { tone: 'lo' }) + Ln(SIDE.major, { tone: 'mid' }));
      const GRATE = { x: -98, y: -98, w: 196, d: 196, r: 6 };
      bkAdd(Ln(k.planOutline(GRATE, 0, P), { tone: 'lo' }));
      for (let x = GRATE.x + 14; x < GRATE.x + GRATE.w - 4; x += 14) bkAdd(Ln(k.lineOnTop([x, GRATE.y], [x, GRATE.y + GRATE.d], 0, P), { tone: 'faint' }));
      const STRIP = { x: -128, y: DECK.y + DECK.d - 15, w: 196, d: 8, r: 1 };
      bk(S(k.slabOf(STRIP, 0, 0.8, P, 3), { tone: 'lo', crease: 'none' }), [STRIP.x + STRIP.w / 2, STRIP.y + STRIP.d / 2, 0.4], [STRIP.x, STRIP.y, 0, STRIP.x + STRIP.w, STRIP.y + STRIP.d, 0.8]);
      const TICKS = k.topTicks(STRIP.x + 4, STRIP.x + STRIP.w - 4, 4, 5, STRIP.y + 1, 0.8, [2.2, 4.4], P);
      bkAdd(Ln(TICKS.minor, { tone: 'lo' }) + Ln(TICKS.major, { tone: 'mid' }));
      bkAdd(Dots([at([STRIP.x + 2.2, STRIP.y + 4, 0.8]), at([STRIP.x + STRIP.w - 2.2, STRIP.y + 4, 0.8])], { size: 0.45 }));
      const LABEL = { x: DECK.x + DECK.w - 21, y: -94, w: 12, d: 60, r: 1.5 };
      bk(S(k.slabOf(LABEL, 0, 1, P, 3), { tone: 'mid' }), [LABEL.x + LABEL.w / 2, LABEL.y + LABEL.d / 2, 0.5], [LABEL.x, LABEL.y, 0, LABEL.x + LABEL.w, LABEL.y + LABEL.d, 1]);
      bkAdd(Ln(k.planOutline(k.insetPlan(LABEL, 1.8), 1, P), { tone: 'faint' }));
      bkAdd(k.faceTextSvg(k.topMatrix([LABEL.x + 7.4, LABEL.y + LABEL.d - 5], 1, P, 'y'), 'FFSC-230', { size: 4.2, tone: 'lo' }));
      bkAdd(Ln([0, 1].map((row) => k.onTop([[LABEL.x + 3 + row * 2.2, LABEL.y + 5], [LABEL.x + 3 + row * 2.2, LABEL.y + (row ? 16 : 21)]], 1, P)).join(''), { tone: 'lo', free: true }));
      bkAdd(Dots([at([LABEL.x + LABEL.w / 2, LABEL.y + 2.6, 1]), at([LABEL.x + LABEL.w / 2, LABEL.y + LABEL.d - 2.6, 1])], { size: 0.45 }));
      // the cone plate with its soft shadow, the flame cone, the deluge ring and its feed
      bk(`<path class="iso-halo" style="opacity:.45" d="${k.haloOf({ x: -56, y: -56, w: 112, d: 112, r: 56 }, 0, 0.1, P)}"/>` + S(G.disc(0, 4, 56, DECKF, P, { bevel: 1.2 }), { tone: 'mid' }) + Dots(G.dotsOf(DECKF, 4, 52, 28, P, { all: true }), { size: 0.45, tone: 'mid' }),
        [0, 0, 2], [-56, -56, 0, 56, 56, 4]);
      bk(S(G.solidOf(CONE, DECKF, P, { fill: 'hull', smooth: { slope: coneSlope, rows: 5 } }), { tone: 'hi', inner: Ln([13, 22].map((s) => G.arcOf(DECKF, s, cone(s), P, { slope: coneSlope(s) })).join(''), { tone: 'faint' }) }),
        [0, 0, 14], [-48, -48, 4, 48, 48, CONE_TIP]);
      const DELUGE = G.arcPoints(DECKF, 6.4, 68, 0, TAU, 72);
      bk(T.tubePieces(DELUGE, 2.1, P, { maxLength: 400, spacing: 2, closed: true }).map((part) => T.tubeSvg(part, { tone: 'mid' })).join('') + Dots(G.dotsOf(DECKF, 8.6, 68, 36, P, { all: true }), { size: 0.5, tone: 'hi' }),
        [0, 0, 6.4], [-70.1, -70.1, 4.3, 70.1, 70.1, 8.5]);
      const TEE_DEG = -12, TEE_R = 2.9;
      const TEE_F = G.frameAlong(G.pointOf(DECKF, 6.4, 68, TEE_DEG * DEG), G.tangentOf(DECKF, TEE_DEG * DEG));
      bk(S(G.disc(-2.4, 2.4, TEE_R, TEE_F, P, { bevel: 0.3 }), { tone: 'mid' }), TEE_F.o, frameBox(TEE_F, -2.4, 2.4, TEE_R));
      const FEED = G.fillet([G.pointOf(DECKF, 6.4, 68 + TEE_R - 0.2, TEE_DEG * DEG), [100, -14, 6.4], [139, -14, 6.4], [139, -14, 1.5]], 6);
      bk(T.tubePieces(FEED, 2.1, P, { maxLength: 400, caps: [false, true] }).map((part) => T.tubeSvg(part, { tone: 'mid' })).join(''), [110, -14, 5], boxOf(FEED, 2.1));
      bk(S(k.slabOf({ x: 132, y: -22, w: 13, d: 16, r: 2 }, 0, 4, P, 3, 0.6), { tone: 'mid' }) + Dots([at([135, -19, 4]), at([142, -9, 4])], { size: 0.45 }), [138.5, -14, 2], [132, -22, 0, 145, -6, 4]);

      // columns, splices, cable tray and ladder: drawn first in the front layer so a turned camera can put them before the engine
      for (const [cx, cy] of COLUMN_AT) {
        const base = { x: cx - 23, y: cy - 23, w: 46, d: 46, r: 3 };
        bk(S(k.slabOf(base, 0, 5, P, 3, 0.8), { tone: 'mid' }) + Dots(k.corners(base, 6).map(([x, y]) => at([x, y, 5])), { size: 0.55 }) + Ln(k.corners(base, 6).map(([x, y]) => k.ring(x, y, 2.4, 5, P, 14)).join(''), { tone: 'lo' }),
          [cx, cy, 2.5], [base.x, base.y, 0, base.x + base.w, base.y + base.d, 5], 'front');
        const column = { x: cx - COLUMN / 2, y: cy - COLUMN / 2, w: COLUMN, d: COLUMN, r: 1.5 };
        const edge = [cx + COLUMN / 2 - 1.5 + 1.5 * Math.SQRT1_2, cy + COLUMN / 2 - 1.5 + 1.5 * Math.SQRT1_2];
        bk(S(k.slabOf(column, 5, BEAM_Z - 5, P, 3, 0.8), { tone: 'mid' }) + Ln(k.segment([...edge, 5], [...edge, BEAM_Z], P), { tone: 'faint' }),
          [cx, cy, BEAM_Z / 2], [column.x, column.y, 5, column.x + column.w, column.y + column.d, BEAM_Z], 'front');
        for (const z of [124, 248, 372]) {
          const splice = k.insetPlan(column, -2.2);
          bk(S(k.slabOf(splice, z, 13, P, 3, 0.5), { tone: 'mid' }) + Dots([at([splice.x + splice.w, cy - 6, z + 4]), at([splice.x + splice.w, cy + 6, z + 4]), at([splice.x + splice.w, cy - 6, z + 9]), at([splice.x + splice.w, cy + 6, z + 9]), at([cx - 6, splice.y + splice.d, z + 4]), at([cx + 6, splice.y + splice.d, z + 4]), at([cx - 6, splice.y + splice.d, z + 9]), at([cx + 6, splice.y + splice.d, z + 9])], { size: 0.42 }),
            [cx, cy, z + 6.5], [splice.x, splice.y, z, splice.x + splice.w, splice.y + splice.d, z + 13], 'front');
        }
      }
      const TRAY_X = COLUMN_AT[1][0] - COLUMN / 2 - 6;
      bk(S(k.slabOf({ x: TRAY_X, y: COLUMN_AT[1][1] + 2, w: 6, d: 9, r: 0.6 }, 28, BEAM_Z - 36, P, 2), { tone: 'mid' }), [TRAY_X + 3, COLUMN_AT[1][1] + 6.5, BEAM_Z / 2], [TRAY_X, COLUMN_AT[1][1] + 2, 28, TRAY_X + 6, COLUMN_AT[1][1] + 11, BEAM_Z - 8], 'front');
      for (let z = 52; z < BEAM_Z - 20; z += 40) bk(S(k.slabOf({ x: TRAY_X - 0.8, y: COLUMN_AT[1][1] + 1, w: 7.6, d: 11, r: 0.6 }, z, 3, P, 2), { tone: 'mid' }), [TRAY_X + 3, COLUMN_AT[1][1] + 6.5, z + 1.5], [TRAY_X - 0.8, COLUMN_AT[1][1] + 1, z, TRAY_X + 6.8, COLUMN_AT[1][1] + 12, z + 3], 'front');
      const LADDER_Y = COLUMN_AT[0][1] + COLUMN / 2;
      const rails = [COLUMN_AT[0][0] - 9, COLUMN_AT[0][0] + 9];
      rails.forEach((x, i) => {
        bk(S(k.slabOf({ x: x - 1.3, y: LADDER_Y + 8, w: 2.6, d: 2.6, r: 0.6 }, 18, BEAM_Z - 52, P, 2), { tone: 'mid', crease: 'none' }), [x, LADDER_Y + 9.3, BEAM_Z / 2], [x - 1.3, LADDER_Y + 8, 18, x + 1.3, LADDER_Y + 10.6, BEAM_Z - 34], 'front');
        if (i === rails.length - 1) for (let z = 40; z < BEAM_Z - 38; z += 28) bkAdd(Ln(k.segment([rails[0], LADDER_Y + 10.6, z], [rails[1], LADDER_Y + 10.6, z], P), { tone: 'mid' }));
      });
      for (const z of [52, BEAM_Z - 56]) for (const x of rails) bk(S(k.slabOf({ x: x - 1, y: LADDER_Y, w: 2, d: 9, r: 0.4 }, z, 2, P, 2), { tone: 'mid', crease: 'none' }), [x, LADDER_Y + 4.5, z + 1], [x - 1, LADDER_Y, z, x + 1, LADDER_Y + 9, z + 2], 'front');

      // ================================================================ nozzle
      turned('nozzle', ENGINE, [[0, 66.4], [3.2, 66.4]], {}, { bevel: 0.6, steps: BELL_STEPS });
      const BELL = G.bandsOf([[BELL_AT[0], bell(BELL_AT[0])], [BELL_AT[BELL_AT.length - 1], bell(BELL_AT[BELL_AT.length - 1])]], BELL_AT.slice(1, -1), EW, P, { radius: bell, slope: bellSlope, steps: BELL_STEPS, rows: 8, fill: 'hull' });
      BELL.bands.forEach((b, index) => {
        const seam = index === 2 || index === 5 ? Ln(b.seam, { tone: 'faint' }) : '';
        put('nozzle', Wp(ex(ENGINE, (b.s0 + b.s1) / 2)), S(index < BELL_SKIRT ? b.paths : { ...b.paths, outline: b.outline }, { tone: 'hi', inner: seam }), { name: `nozzle.bell${index}`, box: frameBox(EW, b.s0, b.s1, bell(b.s0)) });
      });
      const BELL_SIDES = BELL.sidesOf(BELL_AT[0], BELL_AT[BELL_SKIRT], { ends: 'first', count: 72 });
      put('nozzle', Wp(ex(ENGINE, BELL_AT[BELL_SKIRT] - 1)), Ln(BELL_SIDES.d, { tone: 'hi' }), { bias: 0.2, name: 'nozzle.sides', box: frameBox(EW, BELL_AT[0], BELL_AT[BELL_SKIRT], bell(BELL_AT[0]) + 0.4) });
      put('nozzle', Wp(ex(ENGINE, 118)),
        S(G.ringBand(116, 120, 30.5, 38, EW, P), { tone: 'hi' }) + `<path style="fill:var(--anatomy-shade-0);stroke:none" d="${G.circleOf(EW, 120, 30.5, P)}"/>` + Ln(G.arcOf(EW, 120, 30.5, P, { inward: true, least: -1 }), { tone: 'lo' }) + Dots(G.dotsOf(EW, 120, 36.4, 40, P, { all: true }), { size: 0.38, tone: 'mid' }),
        { name: 'nozzle.lip', box: frameBox(EW, 116, 120, 38) });
      const bellHost = lathHost('nozzle', ENGINE, [[BELL_AT[0], 0], [BELL_AT[BELL_AT.length - 1], 0]], bell);
      const MANIFOLD = G.arcPoints(ENGINE, MANIFOLD_S, MANIFOLD_R, PORTS[0] * DEG, (PORTS[0] + 360) * DEG, 120);
      const MANIFOLD_LENGTH = G.pathLength(MANIFOLD);
      const teeGap = Math.sqrt(TEE ** 2 - MANIFOLD_TUBE ** 2);
      const portAt = (deg) => ((deg - PORTS[0]) / 360) * MANIFOLD_LENGTH;
      tubeItems('nozzle', MANIFOLD.map(Wp), MANIFOLD_TUBE, { name: 'nozzle.manifold', maxLength: 22, spacing: 1.2, closed: true, gaps: [[0, teeGap], [MANIFOLD_LENGTH - teeGap, MANIFOLD_LENGTH], ...PORTS.slice(1).map((deg) => [portAt(deg) - teeGap, portAt(deg) + teeGap])] });
      for (const deg of PORTS) ballAt('nozzle', polar(deg, MANIFOLD_R, MANIFOLD_S), TEE, { tone: 'hi', name: 'nozzle.tee' });
      for (const deg of PORTS.slice(1)) {
        const Fw = WF(G.frameAlong(polar(deg, MANIFOLD_R, MANIFOLD_S), dir(deg)));
        const s0 = Math.sqrt(TEE ** 2 - 2.6 ** 2);
        put('nozzle', G.pointOf(Fw, 7, 0, 0), S(G.disc(s0, 7.6, 2.6, Fw, P), { tone: 'hi' }), { name: 'nozzle.stub', box: frameBox(Fw, s0, 7.6, 2.6) });
        put('nozzle', G.pointOf(Fw, 8.5, 0, 0), S(G.disc(7.6, 9.4, 4.4, Fw, P), { tone: 'hi' }) + Dots(G.dotsOf(Fw, 9.4, 3.4, 6, P, { all: true }), { size: 0.38, tone: 'mid' }), { name: 'nozzle.blind', box: frameBox(Fw, 7.6, 9.4, 4.4) });
      }
      for (const deg of [72, 192, 312]) {
        const base = polar(deg, bell(MANIFOLD_S) - 0.1, MANIFOLD_S);
        const Fw = WF(G.frameAlong(base, dir(deg)));
        const reach = MANIFOLD_R - MANIFOLD_TUBE + 0.12 - (bell(MANIFOLD_S) - 0.1);
        put('nozzle', G.pointOf(Fw, reach / 2, 0, 0), S(G.disc(0, reach, 0.9, Fw, P), { tone: 'mid' }), { name: 'nozzle.pad', box: frameBox(Fw, 0, reach, 0.9) });
      }
      for (const deg of [60, 200]) boss('nozzle', polar(deg, bell(40), 40), dir(deg), 1.8, 2.6);
      boss('nozzle', polar(30, bell(70), 70), dir(30), 1.6, 2.2);
      for (const deg of [96, 156]) boss('nozzle', polar(deg, bell(88) - 0.15, 88), unit3(sub3(dir(deg), [0, 0, bellSlope(88)])), 2.4, 3.2, { name: 'nozzle.pad' });
      void bellHost;

      // ================================================================ injector and main chamber
      const onBody = (F, profile, deg, s) => ({ at: pointOf(F, s, radiusOn(profile, s), deg * DEG), normal: unit3(sub3(G.radialOf(F, deg * DEG), mul3(F.a, slopeOn(profile, s)))) });
      turned('chamber', ENGINE, [[120, 38], [123.5, 38]], {}, { extra: Dots(G.dotsOf(EW, 123.5, 36.4, 40, P, { all: true }), { size: 0.38, tone: 'mid' }), bevel: 0.5 });
      turned('chamber', ENGINE, THROAT, {}, { smooth: { slope: throatSlope, rows: 5 }, inner: G.arcOf(EW, 146, throat(146), P) });
      const JACKETS = [[162, 171, 167], [174.2, 186, 180], [189.2, 194, 191.6]].map(([s0, s1, seam]) => band('chamber', ENGINE, s0, s1, 29.4, {}, { name: 'chamber.jacket', inner: G.arcOf(EW, seam, 29.4, P) }));
      const RINGS = [171, 186].map((s) => band('chamber', ENGINE, s, s + 3.2, 31.6, {}, { name: 'chamber.ring', extra: Dots(G.dotsOf(EW, s + 3.2, 30.4, 24, P, { all: true, least: 0 }), { size: 0.34, tone: 'lo' }) }));
      const HEAD = band('chamber', ENGINE, 194, 205, 33.4, {}, { bias: 0.4, extra: Dots(G.dotsOf(EW, 200.5, 33.4, 30, P, { fade: FADE }), { size: 0.4, tone: 'mid' }) });
      const INJECTOR = turned('chamber', ENGINE, [[205, 37.5], [210, 37.5]], {}, { bevel: 0.6, extra: Dots(G.dotsOf(EW, 210, 35.6, 36, P, { all: true }), { size: 0.42, tone: 'mid' }) });
      const DOME = turned('chamber', ENGINE, DOME_PROFILE, {}, { fill: 'hull', extra: Ln(G.circleOf(EW, 222, 23.5, P), { tone: 'faint' }) });
      const domeAt = (deg, s) => onBody(ENGINE, DOME_PROFILE, deg, s);
      const JACKET_BOSS = Object.fromEntries([70, 110, 250].map((deg) => [deg, boss('chamber', polar(deg, 29.4, 180), dir(deg), 1.7, 3, { host: JACKETS[1] })]));
      boss('chamber', polar(-150, 33.4, 200), dir(-150), 2.4, 3.6, { host: HEAD });
      const DOME_BOSS = Object.fromEntries([-100, 175].map((deg) => {
        const { at: point, normal } = domeAt(deg, 216);
        return [deg, { face: boss('chamber', point, normal, 1.5, 2.6, { host: DOME }), normal }];
      }));
      boss('chamber', domeAt(28, 219).at, domeAt(28, 219).normal, 1.5, 2.4, { host: DOME });

      // ================================================================ oxygen-rich preburner
      turned('orpb', ENGINE, [[222, 25.5], [225.5, 25.5]], {}, { extra: Dots(G.dotsOf(EW, 225.5, 24, 24, P, { all: true }), { size: 0.4, tone: 'mid' }) });
      const ORPB_BODY = band('orpb', ENGINE, 225.5, 242, 22.2, {}, { inner: [230, 236].map((s) => G.arcOf(EW, s, 22.2, P)).join('') });
      turned('orpb', ENGINE, [[242, 25.5], [246, 25.5]], {}, { extra: Dots(G.dotsOf(EW, 246, 24, 24, P, { all: true }), { size: 0.4, tone: 'mid' }) });
      const IGNITER_DEG = 200;
      const ORPB_IGNITER = boss('orpb', polar(IGNITER_DEG, 22.2, 233), dir(IGNITER_DEG), 2.6, 4.4, { host: ORPB_BODY, ring: false });
      const ORPB_PLUG = boss('orpb', ORPB_IGNITER, dir(IGNITER_DEG), 2, 4);
      const ORPB_EXCITER = boss('orpb', polar(100, 22.2, 228.5), dir(100), 1.3, 2.4, { host: ORPB_BODY, name: 'orpb.exciter' });
      const ORPB_SENSE = boss('orpb', polar(20, 22.2, 236), dir(20), 2, 3.2, { host: ORPB_BODY, name: 'orpb.sense-boss' });
      boss('orpb', polar(70, 22.2, 238), dir(70), 1.5, 2.6, { host: ORPB_BODY });

      // ================================================================ oxygen turbopump
      const OTP_RING = turned('otp', ENGINE, [[246, 25], [248, 27.4], [257, 27.4], [259, 24.5]], {}, { fill: 'hull',
        extra: Dots(G.dotsOf(EW, 257, 27.4, 36, P, { fade: FADE }), { size: 0.4, tone: 'mid' }),
        inner: G.arcOf(EW, 252.5, 27.4, P),
      });
      band('otp', ENGINE, 259, 283, 20.6, {}, { name: 'otp.housing', inner: [263, 279].map((s) => G.arcOf(EW, s, 20.6, P)).join('') });
      const VOLUTE = G.spiral(ENGINE, 271, 20.6 + 2.4 + 0.3, 20.6 + 6.6 + 0.3, -160 * DEG, 112 * DEG, 64);
      const VOLUTE_END = VOLUTE[VOLUTE.length - 1];
      const voluteTan = unit3(sub3(VOLUTE_END, VOLUTE[VOLUTE.length - 2]));
      const OTP_OUTLET = add3(VOLUTE_END, mul3(voluteTan, OTP_REACH));
      tubeItems('otp', [...VOLUTE, OTP_OUTLET].map(Wp), (t) => 2.4 + 4.2 * t, { name: 'otp.volute', maxLength: 18, spacing: 1, bias: 0.3 });
      const OTP_FLANGE_T = 2.6;
      flangeAt('otp', add3(OTP_OUTLET, mul3(voluteTan, OTP_FLANGE_T / 2)), voluteTan, OTP_FLANGE_R, OTP_FLANGE_T, { bolts: 8, bias: 0.4, name: 'otp.outlet' });
      const LOX_START = add3(OTP_OUTLET, mul3(voluteTan, OTP_FLANGE_T));
      turned('otp', ENGINE, [[283, 16.5], [286, 16.5]], {}, { extra: Dots(G.dotsOf(EW, 286, 15, 16, P, { all: true }), { size: 0.38, tone: 'mid' }) });
      band('otp', ENGINE, 286, 292, 12.6);
      const LUG_BALL = 3.6;
      const lugBall = (foot) => polar(foot, 29.6 + LUG_BALL, 252.5);
      for (const [, deg] of LUGS) {
        const Fw = WF(G.frameAlong(polar(deg, 0, 252.5), dir(deg)));
        const start = Math.sqrt(27.4 ** 2 - 2 ** 2);
        put('otp', Wp(polar(deg, 28.5, 252.5)), S(G.disc(start, 29.6, 2, Fw, P), { tone: 'mid' }), { bias: 0.1, name: 'otp.lug', box: frameBox(Fw, start, 29.6, 2) });
      }
      const OTP_SENSE = boss('otp', polar(80, 27.4, 252.5), dir(80), 1.7, 2.4, { host: OTP_RING });
      const PURGE_C = boss('otp', polar(-120, 27.4, 252.5), dir(-120), 2.2, 3, { host: OTP_RING });
      const PRESS_LOX = boss('otp', polar(200, 27.4, 252.5), dir(200), 2.7, 2, { host: OTP_RING });
      const PURGE_F = boss('otp', polar(-100, 27.4, 252.5), dir(-100), 2, 2.4, { host: OTP_RING });

      // ================================================================ gimbal and thrust puck
      const GIMBAL = turned('gimbal', ENGINE, PUCK, {}, { fill: 'hull', smooth: { slope: puckSlope, rows: 3 }, inner: G.arcOf(EW, 297.5, 18.4, P) });
      for (const deg of [AZIMUTH - 45, AZIMUTH + 45, AZIMUTH + 135, AZIMUTH - 135]) boss('gimbal', polar(deg, 18.4, 297.5), dir(deg), 1.9, 2.8, { bias: 0.3, host: GIMBAL });
      turned('gimbal', ENGINE, [[303, 24], [310, 24]], {}, { bevel: 0.8, extra: Dots(G.dotsOf(EW, 310, 21.2, 18, P, { all: true }), { size: 0.45, tone: 'mid' }) + Ln(G.circleOf(EW, 310, 15, P), { tone: 'faint' }) });

      // ================================================================ methane turbopump and fuel-rich preburner
      const FTP_LOW = turned('ftp', FTP, FTP_LOW_PROFILE, {}, { fill: 'hull', inner: [180, 188].map((s) => G.arcOf(FW, s, 11.6, P)).join('') });
      const FTP_RING = turned('ftp', FTP, [[194, 15], [198, 15]], {}, { extra: Dots(G.dotsOf(FW, 198, 13.6, 18, P, { all: true }), { size: 0.4, tone: 'mid' }) });
      const FTP_TURBINE = turned('ftp', FTP, [[198, 16], [200, 18.4], [214, 18.4], [216, 16]], {}, { fill: 'hull', extra: Dots(G.dotsOf(FW, 200, 18.4, 28, P, { fade: FADE }), { size: 0.4, tone: 'mid' }), inner: G.arcOf(FW, 207, 18.4, P) });
      const FTP_NECK = band('ftp', FTP, 216, 226, 11.6, {}, { extra: Faded(G.ribsOf(FW, 216, 226, 11.6, 18, P, { fade: [0.1, 0.55] }), { tone: 'faint' }) });
      const FTP_HOUSING = band('ftp', FTP, 226, 250, 15.2, {}, { name: 'ftp.housing', inner: [230, 246].map((s) => G.arcOf(FW, s, 15.2, P)).join('') });
      const FVOLUTE = G.spiral(FTP, 238, 15.2 + 2 + 0.3, 15.2 + 5.6 + 0.3, -140 * DEG, 36 * DEG, 48);
      const FVOLUTE_END = FVOLUTE[FVOLUTE.length - 1];
      const fvTan = unit3(sub3(FVOLUTE_END, FVOLUTE[FVOLUTE.length - 2]));
      const FTP_OUTLET = add3(FVOLUTE_END, mul3(fvTan, FTP_REACH));
      tubeItems('ftp', [...FVOLUTE, FTP_OUTLET].map(Wp), (t) => 2 + 3.6 * t, { name: 'ftp.volute', maxLength: 16, spacing: 1, bias: 0.3 });
      const FTP_FLANGE_T = 2.4;
      flangeAt('ftp', add3(FTP_OUTLET, mul3(fvTan, FTP_FLANGE_T / 2)), fvTan, FTP_FLANGE_R, FTP_FLANGE_T, { bolts: 8, bias: 0.4, name: 'ftp.outlet' });
      const FUEL_START = add3(FTP_OUTLET, mul3(fvTan, FTP_FLANGE_T));
      band('ftp', FTP, 250, 262, 10.2, {}, { inner: G.arcOf(FW, 256, 10.2, P) });
      turned('ftp', FTP, [[262, 13.6], [265, 13.6]], {}, { bevel: 0.5, extra: Dots(G.dotsOf(FW, 265, 12, 12, P, { all: true }), { size: 0.4, tone: 'mid' }) });
      const FRPB_IGNITER = boss('ftp', ftp(70, 11.6, 182), dir(70), 2.4, 4, { host: FTP_LOW, ring: false });
      const FRPB_PLUG = boss('ftp', FRPB_IGNITER, dir(70), 1.9, 3.6, { name: 'ftp.igniter-plug' });
      const FRPB_EXCITER_AT = onBody(FTP, FTP_LOW_PROFILE, 40, 173);
      const FRPB_EXCITER = boss('ftp', FRPB_EXCITER_AT.at, FRPB_EXCITER_AT.normal, 1.3, 2.4, { host: FTP_LOW, name: 'ftp.exciter' });
      const FTP_SENSE = boss('ftp', ftp(100, 18.4, 207), dir(100), 1.7, 2.6, { host: FTP_TURBINE });
      const FTP_PUMP_SENSE = boss('ftp', ftp(110, 15.2, 233), dir(110), 1.7, 2.4, { host: FTP_HOUSING });
      const PICKUP_DEG = 60;
      const FTP_PICKUP = boss('ftp', ftp(PICKUP_DEG, 11.6, 221), dir(PICKUP_DEG), 1.4, 2.4, { name: 'ftp.pickup', host: FTP_NECK });
      const balance = [ftp(250, 15.2, 229), ftp(250, 19, 229), ftp(250, 21, 221), ftp(250, 22, 212), ftp(250, 18.4, 212)];
      pipe('ftp', balance, 1.2, { flangeR: 1.6, bend: 3, name: 'ftp.balance' });

      function strut(piece, [hostA, a, na], [hostB, b, nb], { move, r = 1.1, ball = 2.2, stem = 1.3, lift = 1.2 } = {}) {
        const id = nameFor(`${piece}.strut`);
        const reach = Math.sqrt(ball ** 2 - stem ** 2);
        const [ca, cb] = [[hostA, a, na], [hostB, b, nb]].map(([host, point, normal]) => {
          const own = host.piece ?? piece;
          const face = boss(own, point, normal, stem, lift, { host, move: own === piece ? move : undefined, name: `${own}.ball-stud`, ring: false });
          const centre = add3(face, mul3(normal, reach));
          ballAt(own, centre, ball, { move: own === piece ? move : undefined, tone: 'hi', name: `${own}.ball-stud` });
          return centre;
        });
        const axis = unit3(sub3(cb, ca));
        const length = len3(sub3(cb, ca));
        const Fw = WF(G.frameAlong(ca, axis));
        const end = Math.sqrt(ball ** 2 - r ** 2);
        put(piece, Wp(G.lerp3(ca, cb, 0.5)), S(G.disc(end, length - end, r, Fw, P), { tone: 'hi', inner: Ln(G.arcOf(Fw, length * 0.5, r, P), { tone: 'faint' }) }), { move, name: id, box: frameBox(Fw, end, length - end, r) });
      }
      const STRUT_LOW = onBody(FTP, FTP_LOW_PROFILE, 214, 172.4);
      strut('ftp', [FTP_HOUSING, ftp(196, 15.2, 244), dir(196)], [OTP_RING, polar(-24, 27.4, 250.6), dir(-24)]);
      strut('ftp', [FTP_TURBINE, ftp(116, 18.4, 205), dir(116)], [INJECTOR, polar(8, 37.5, 207.5), dir(8)]);
      strut('ftp', [FTP_LOW, STRUT_LOW.at, STRUT_LOW.normal], [RINGS[0], polar(-56, 31.6, 172.6), dir(-56)]);

      // ================================================================ hot-gas manifold
      const HOT_S = 199.4, HOT_R = 3.6, HOT_PAD = 5.2;
      const HOT_A = boss('ftp', ftp(160, 18.4, HOT_S), dir(160), HOT_PAD, 1, { host: [FTP_TURBINE, FTP_RING], ring: false, name: 'ftp.hot-pad' });
      const HOT_B = boss('chamber', polar(FTP_DEG, 33.4, HOT_S), dir(FTP_DEG), HOT_PAD, 1, { host: HEAD, ring: false, name: 'chamber.hot-pad' });
      pipe('hotgas', [HOT_A, HOT_B], HOT_R, { flangeR: 1.3, bands: [0.5], maxLength: 12, name: 'hotgas.duct' });

      // ================================================================ downcomer and main fuel valve
      const DOWN_ELBOW = add3(FUEL_START, mul3(fvTan, 30));
      const DOWN_STUB = [MANIFOLD_S + Math.sqrt(TEE ** 2 - DOWN_R ** 2), MANIFOLD_S + 7.6, MANIFOLD_S + 8.8];
      {
        const Fw = WF(G.frameAlong(polar(PORTS[0], MANIFOLD_R, 0), [0, 0, 1]));
        put('nozzle', Wp(polar(PORTS[0], MANIFOLD_R, (DOWN_STUB[0] + DOWN_STUB[1]) / 2)), S(G.disc(DOWN_STUB[0], DOWN_STUB[1], DOWN_R, Fw, P), { tone: 'hi' }), { name: 'nozzle.stub', box: frameBox(Fw, DOWN_STUB[0], DOWN_STUB[1], DOWN_R) });
        put('nozzle', Wp(polar(PORTS[0], MANIFOLD_R, (DOWN_STUB[1] + DOWN_STUB[2]) / 2)), S(G.disc(DOWN_STUB[1], DOWN_STUB[2], DOWN_R * 1.4, Fw, P), { tone: 'hi' }) + Dots(G.dotsOf(Fw, DOWN_STUB[2], DOWN_R * 1.2, 8, P, { all: true }), { size: 0.38, tone: 'mid' }), { name: 'nozzle.port-flange', box: frameBox(Fw, DOWN_STUB[1], DOWN_STUB[2], DOWN_R * 1.4) });
      }
      const DOWN_ROUTE = [FUEL_START, DOWN_ELBOW, [DOWN_ELBOW[0], DOWN_ELBOW[1], Z_EXIT + 196], polar(12, 60, 152), polar(12, MANIFOLD_R, 130), polar(12, MANIFOLD_R, DOWN_STUB[2])];
      const DOWN = pipe('downcomer', DOWN_ROUTE, DOWN_R, { bend: 1.6, flangeR: [FTP_FLANGE_R / DOWN_R, 1.4], bands: [0.5, 0.58, 0.66], bellows: [0.24, 0.3, 5], valve: [12.4, 3.6], maxLength: 18, name: 'downcomer.duct' });
      const MFV = valveOn('downcomer', DOWN, 12.4, 3.6);

      // ================================================================ oxygen duct and main oxidiser valve
      const LOX_S = 233.75, LOX_DEG = 150;
      const LOX_FACE = boss('orpb', polar(LOX_DEG, 22.2, LOX_S), dir(LOX_DEG), 7, 1.2, { host: ORPB_BODY, ring: false, name: 'orpb.lox-pad' });
      const LOX = pipe('lox', [LOX_START, add3(LOX_START, mul3(voluteTan, 6)), polar(140, 52, 270), polar(140, 52, LOX_S), polar(LOX_DEG, 40, LOX_S), LOX_FACE], 5.6, { bend: 1.5, flangeR: [OTP_FLANGE_R / 5.6, 1.2], valve: [0.5, 4.2], maxLength: 14, name: 'lox.duct' });
      const LOX_HOST = tubeHost('lox', LOX, 5.6);
      const MOV = valveOn('lox', LOX, 0.5, 4.2, { side: dir(110) });

      // ================================================================ plumbing: feed, purge, igniter and sense lines
      const LINES = [];
      const line = (points, r, move, options = {}) => { LINES.push(points); return pipe('plumbing', points, r, { move, flangeR: 1.7, maxLength: 16, name: 'plumbing.line', ...options }); };
      const ringAt = (s, r, from, to, steps = 0) => {
        const count = steps || Math.max(2, Math.ceil(Math.abs(to - from) / 12));
        return Array.from({ length: count + 1 }, (_, i) => polar(from + ((to - from) * i) / count, r, s));
      };
      const JACKET_MOVE = SUB['plumbing-jacket'];
      const JACKET_S = 199;
      const JACKET_FROM = boss('chamber', polar(-48, 33.4, JACKET_S), dir(-48), 4.4, 1, { host: HEAD, ring: false, name: 'chamber.jacket-pad' });
      const JACKET_TO = boss('ftp', ftp(168, 11.6, 181), dir(168), 4.4, 1, { host: FTP_LOW, ring: false, name: 'ftp.jacket-pad' });
      const JACKET_TEE = polar(-48, 41, JACKET_S);
      const JACKET_BALL = 4.2;
      const jacketAt = len3(sub3(JACKET_TEE, JACKET_FROM));
      line([JACKET_FROM, polar(-48, 50, JACKET_S), add3(JACKET_TO, mul3(dir(168), 13)), JACKET_TO], 3, JACKET_MOVE, { name: 'plumbing.jacket-to-frpb', bands: [0.55], flangeR: [1.3, 1.4], gaps: [[jacketAt - Math.sqrt(JACKET_BALL ** 2 - 9), jacketAt + Math.sqrt(JACKET_BALL ** 2 - 9)]] });
      ballAt('plumbing', JACKET_TEE, JACKET_BALL, { move: JACKET_MOVE, tone: 'hi', name: 'plumbing.jacket-tee' });
      const ORPB_FEED = boss('orpb', polar(-96, 22.2, 236), dir(-96), 3.2, 0.8, { host: ORPB_BODY, ring: false, name: 'orpb.jacket-pad' });
      line([add3(JACKET_TEE, [0, 0, Math.sqrt(JACKET_BALL ** 2 - 2.1 ** 2)]), add3(JACKET_TEE, [0, 0, 6]), polar(-52, 41, 209), polar(-70, 42, 216), polar(-92, 36, 230), polar(-96, 31, 236), ORPB_FEED], 2.1, JACKET_MOVE, { name: 'plumbing.jacket-to-orpb', bands: [0.5], flanges: [false, true], flangeR: 1.4 });

      const TAP_S = 199.5, TAP_R = 41.5;
      const TAP_AT = polar(LOX_DEG, 34, LOX_S - 5.6);
      const LOX_FRPB_MOVE = SUB['plumbing-lox'];
      const LOX_TAP = boss('lox', TAP_AT, [0, 0, -1], 3.1, 1, { host: LOX_HOST, ring: false, name: 'lox.tap-pad' });
      const FRPB_FEED_AT = onBody(FTP, FTP_LOW_PROFILE, 112, 172.6);
      const FRPB_FEED = boss('ftp', FRPB_FEED_AT.at, FRPB_FEED_AT.normal, 3.1, 0.8, { host: FTP_LOW, ring: false, name: 'ftp.feed-pad' });
      line([LOX_TAP, polar(LOX_DEG, 34, 222), polar(LOX_DEG - 4, TAP_R, 210.5), ...ringAt(TAP_S, TAP_R, LOX_DEG - 8, 2), polar(-6, 50, 192), add3(FRPB_FEED, mul3(FRPB_FEED_AT.normal, 11)), FRPB_FEED], 2.1, LOX_FRPB_MOVE, { name: 'plumbing.lox-to-frpb', bands: [0.18, 0.4, 0.62, 0.84], flangeR: 1.4 });

      // the two pressurisation lines end in quick-disconnects on the stand: their last run stays with the stand
      line([PRESS_LOX, polar(200, 33, 252.5), polar(198, 36, 262), polar(188, 37, 285), polar(150, 46, 310), polar(135, 50, TOP + 13), polar(135, 50, TOP + 21)], 1.5, SUB['plumbing-press-lox'], { name: 'plumbing.press-lox', bands: [0.25, 0.5, 0.75], coupling: true, fixed: 2 });
      line([polar(-62, 29.4, 182.5), polar(-62, 49.5, 182.5), polar(-58, 49.5, 222), polar(-52, 50, 270), polar(-46, 49, 300), polar(-45, 46, TOP + 13), polar(-45, 46, TOP + 21)], 1.5, SUB['plumbing-press-ch4'], { name: 'plumbing.press-ch4', bands: [0.3, 0.6], coupling: true, flangeR: [1.5, 1.7], fixed: 2 });
      line([PURGE_C, polar(-120, 34, 252.5), polar(-120, 38, 250), polar(-140, 40, 228), add3(domeAt(-150, 212).at, mul3(domeAt(-150, 212).normal, 4)), domeAt(-150, 212).at], 1.1, SUB['plumbing-purge-chamber'], { name: 'plumbing.purge-chamber', bands: [0.5] });
      line([PURGE_F, polar(-100, 40, 252.5), polar(-72, 44, 238), polar(-52, 44.5, 229), polar(-40, 52, 222), add3(ftp(200, 18.4, 210), mul3(dir(200), 8)), ftp(200, 18.4, 210)], 1.1, SUB['plumbing-purge-ftp'], { name: 'plumbing.purge-ftp', bands: [0.35, 0.7] });
      const INLET_AT = add3(polar(LOX_DEG, 30, LOX_S), mul3(dir(LOX_DEG + 90), 5.6));
      const LOX_INLET = boss('lox', INLET_AT, dir(LOX_DEG + 90), 2, 0.8, { host: LOX_HOST, ring: false, name: 'lox.inlet-pad' });
      line([ORPB_PLUG, add3(ORPB_PLUG, mul3(dir(IGNITER_DEG), 3)), add3(LOX_INLET, mul3(dir(LOX_DEG + 90), 3)), LOX_INLET], 0.9, SUB['plumbing-igniter'], { name: 'plumbing.igniter-orpb', flangeR: 2, bend: 3 });
      const IGNITER_FRPB_TURN = ftp(62, 26.5, 189);
      const IGNITER_FRPB_TIP = elbow('ftp', FRPB_PLUG, dir(70), 1.9, IGNITER_FRPB_TURN, 2.3, 0.9 * 1.3, { name: 'ftp.igniter-elbow' });
      line([IGNITER_FRPB_TIP, IGNITER_FRPB_TURN, ftp(52, 24, 196), ftp(52, 15, 196)], 0.9, MOVE.ftp, { name: 'plumbing.igniter-frpb', flangeR: [1.3, 2], bend: 4 });

      const BLOCK_C = polar(52, 45, 228);
      const BLOCK = { x: BLOCK_C[0] - 6, y: BLOCK_C[1] - 4, w: 12, d: 8, r: 1 };
      const BLOCK_MOVE = MOVE.controller;
      boxAt('plumbing', BLOCK, BLOCK_C[2] - 6, 12, {}, {
        name: 'plumbing.block', move: BLOCK_MOVE, bias: 0.5,
        extra: Ln(outlineIn(ENG, k.insetPlan(BLOCK, 1.2), BLOCK_C[2] + 6, 2), { tone: 'faint' }) + Dots([0, 1, 2, 3].map((i) => at(Wp([BLOCK.x + 2 + i * 2.6, BLOCK.y + BLOCK.d, BLOCK_C[2] + 2]))), { size: 0.5, tone: 'hi' }),
      });
      const BLOCK_LOW = BLOCK_C[2] - 6, BLOCK_TOP = BLOCK_C[2] + 6;
      const below = (x) => [[x, BLOCK.y + 10.5, BLOCK_LOW - 15], [x, BLOCK.y + 6, BLOCK_LOW - 7], [x, BLOCK.y + 6, BLOCK_LOW]];
      const above = (x) => [[x, BLOCK.y + 4, BLOCK_TOP + 6], [x, BLOCK.y + 4, BLOCK_TOP]];
      const SENSE_DEG = 40;
      const SENSE_BOSS = boss('chamber', domeAt(SENSE_DEG, 219).at, domeAt(SENSE_DEG, 219).normal, 1.7, 1.2, { name: 'chamber.sense-boss', host: DOME });
      const MANIFOLD_TOP = polar(64, MANIFOLD_R, MANIFOLD_S + MANIFOLD_TUBE);
      const MANIFOLD_SENSE = boss('nozzle', MANIFOLD_TOP, [0, 0, 1], 1.8, 0.8, { host: tubeHost('nozzle', MANIFOLD, MANIFOLD_TUBE), ring: false, name: 'nozzle.sense-pad' });
      const SENSE0_FACE = boss('chamber', polar(56, 29.4, 180), dir(56), 1.3, 1.4, { host: JACKETS[1], name: 'chamber.sense-port' });
      const SENSE0_TEE = add3(SENSE0_FACE, mul3(dir(56), Math.sqrt(1.7 ** 2 - 1.3 ** 2)));
      ballAt('chamber', SENSE0_TEE, 1.7, { tone: 'hi', name: 'chamber.sense-tee' });
      const SENSE0_OUT = unit3(add3(dir(56), [0, 0, 1]));
      const SENSE0_TIP = add3(SENSE0_TEE, mul3(SENSE0_OUT, Math.sqrt(1.7 ** 2 - (0.75 * 1.3) ** 2)));
      const senses = [
        [SENSE0_TIP, add3(SENSE0_TIP, mul3(SENSE0_OUT, 20)), ...below(BLOCK.x + 4)],
        [MANIFOLD_SENSE, polar(64, MANIFOLD_R, 124), polar(64, 50, 150), polar(62, 50, 190), ...below(BLOCK.x + 1.5)],
        [elbow('chamber', SENSE_BOSS, domeAt(SENSE_DEG, 219).normal, 1.7, [BLOCK.x + 6, BLOCK.y - 6, BLOCK_LOW + 5], 2.1, 0.75 * 1.3, { name: 'chamber.sense-elbow' }), [BLOCK.x + 6, BLOCK.y - 6, BLOCK_LOW + 5], [BLOCK.x + 6, BLOCK.y, BLOCK_LOW + 5]],
        [FTP_SENSE, add3(FTP_SENSE, mul3(dir(100), 6)), polar(20, 62, 205), ...below(BLOCK.x + 9)],
        [OTP_SENSE, add3(OTP_SENSE, mul3(dir(80), 3)), polar(78, 44, 258), ...above(BLOCK.x + 2.5)],
        [elbow('orpb', ORPB_SENSE, dir(20), 2, polar(34, 36, 239), 2.4, 0.75 * 1.3, { name: 'orpb.sense-elbow' }), polar(34, 36, 239), ...above(BLOCK.x + 6)],
        [FTP_PUMP_SENSE, add3(FTP_PUMP_SENSE, mul3(dir(110), 4)), polar(-5, 58, 258), polar(40, 44, 256), ...above(BLOCK.x + 9.5)],
      ];
      senses.forEach((points, index) => {
        line(points, 0.75, BLOCK_MOVE, { name: `plumbing.sense${index}`, flangeR: [0, 2, 5].includes(index) ? [1.3, 2.2] : 2.2, bend: 4, flanges: [true, false] });
        const end = points[points.length - 1];
        if (end[2] > BLOCK_C[2]) put('plumbing', Wp(end), Dots([at(Wp(end))], { size: 0.5, tone: 'hi' }), { move: BLOCK_MOVE, bias: 0.4, name: `plumbing.port${index}`, box: ballBox(Wp(end), 0.5 / KS) });
      });

      const TRANSDUCERS = [
        { face: JACKET_BOSS[110], axis: dir(110), to: { host: RINGS[0], deg: 110, s: 172.6, r: 31.6 } },
        { face: JACKET_BOSS[250], axis: dir(250), to: { host: RINGS[0], deg: 250, s: 172.6, r: 31.6 } },
        { face: DOME_BOSS[-100].face, axis: DOME_BOSS[-100].normal, to: { host: INJECTOR, deg: -100, s: 207.5, r: 37.5 } },
      ];
      TRANSDUCERS.forEach(({ face, axis, to }) => {
        const Fw = WF(G.frameAlong(face, axis));
        const meridian = [[0, 0], [0, 1.9], [1.2, 2.2], [5.2, 2.2], [6, 1.5], [6, 0]];
        const id = nameFor('plumbing.transducer');
        put('plumbing', Wp(add3(face, mul3(axis, 3))), S(G.lathe(meridian, Fw, P, { steps: 20, fill: 'hull', smooth: { rows: 3 } }), { tone: 'hi' }), { move: MOVE.chamber, bias: 0.3, name: id, box: frameBox(Fw, 0, 6, 2.2) });
        const tip = add3(face, mul3(axis, 6));
        const socket = boss('plumbing', polar(to.deg, to.r, to.s), dir(to.deg), 1.2, 2, { host: to.host, move: MOVE.chamber, name: 'plumbing.socket' });
        const out1 = add3(tip, mul3(axis, 3));
        const near = add3(socket, mul3(dir(to.deg), 3));
        const reach = Math.max(Math.hypot(out1[0], out1[1]), Math.hypot(near[0], near[1])) + 2;
        cable('plumbing', [tip, out1, polar(to.deg, reach, out1[2] - Z_EXIT), polar(to.deg, reach, to.s), near, socket], { move: MOVE.chamber, r: 0.5, bend: 1.6, name: 'plumbing.pigtail', shells: [true, false] });
      });

      // ================================================================ engine controller and harness
      const BOX = { x: -24, y: 46, w: 26, d: 12, r: 1.6 };
      const BOX_Z = Z_EXIT + 230, BOX_H = 28;
      const CTRL = MOVE.controller;
      boxAt('controller', BOX, BOX_Z, BOX_H, { inner: Ln(seamIn(ENG, BOX, BOX_Z + BOX_H - 6, 3), { tone: 'faint' }) }, {
        name: 'controller.box', bevel: 0.8,
        extra: Ln(outlineIn(ENG, k.insetPlan(BOX, 2), BOX_Z + BOX_H, 3), { tone: 'faint' }) +
          Ln([0, 1, 2].map((row) => onTopIn(ENG, [[BOX.x + 4, BOX.y + 3.4 + row * 2.4], [BOX.x + (row === 1 ? 14 : 19), BOX.y + 3.4 + row * 2.4]], BOX_Z + BOX_H)).join(''), { tone: 'lo', free: true }) +
          Dots(corner3(BOX, 2.2, BOX_Z + BOX_H).map((p) => at(Wp(p))), { size: 0.45 }),
      });
      const ARM = { x: -2, w: 4, z: Z_EXIT + 242.5, h: 3 };
      const ARM_Y = Math.sqrt(25.5 ** 2 - (ARM.w / 2) ** 2);
      boxAt('controller', { x: ARM.x, y: ARM_Y, w: ARM.w, d: BOX.y - ARM_Y, r: 0.4 }, ARM.z, ARM.h, {}, { bias: -1, bevel: 0.3, name: 'controller.bracket' });
      const JBOX = { x: -38, y: 46, w: 10, d: 10, r: 1.2 };
      boxAt('controller', JBOX, Z_EXIT + 244, 12, {}, { name: 'controller.jbox', extra: Ln(outlineIn(ENG, k.insetPlan(JBOX, 1.4), Z_EXIT + 256, 2), { tone: 'faint' }) + Dots(corner3(JBOX, 1.8, Z_EXIT + 256).map((p) => at(Wp(p))), { size: 0.4 }) });
      boxAt('controller', { x: JBOX.x + JBOX.w, y: JBOX.y + 3, w: BOX.x - JBOX.x - JBOX.w, d: 4, r: 0.3 }, Z_EXIT + 248, 4, {}, { bias: -0.5, bevel: 0.2, name: 'controller.jbox-bracket' });
      const CONNECTORS = [[BOX.x + 4, BOX_Z + 6], [BOX.x + 10, BOX_Z + 6], [BOX.x + 16, BOX_Z + 6], [BOX.x + 22, BOX_Z + 6], [BOX.x + 8, BOX_Z + 17], [BOX.x + 18, BOX_Z + 17]];
      const CONNECT_Y = BOX.y + BOX.d;
      for (const [x, z] of CONNECTORS) {
        const Fw = WF({ o: [x, CONNECT_Y, z], a: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] });
        const id = nameFor('controller.connector');
        put('controller', Wp([x, CONNECT_Y + 2, z]), S(G.disc(0, 4, 2.4, Fw, P), { tone: 'hi' }) + Ln(G.circleOf(Fw, 4, 1.2, P, 14), { tone: 'faint' }), { bias: 0.4, name: id, box: frameBox(Fw, 0, 4, 2.4) });
      }
      const plug = (index) => [CONNECTORS[index][0], CONNECT_Y + 4, CONNECTORS[index][1]];
      const HARNESS_S = 214.6, UNDER = Z_EXIT + 222, DROP_Y = CONNECT_Y + 8.5;
      const laneR = (lane) => 37.6 + lane * 1.4;
      const laneS = (lane) => HARNESS_S + lane * 0.2;
      const harnessRoute = (index, lane, to) => {
        const start = plug(index);
        const x = start[0];
        const entry = Math.acos(x / laneR(lane)) / DEG;
        const ring = ringAt(laneS(lane), laneR(lane), entry - 5, to.end, Math.max(2, Math.round((entry - 5 - to.end) / 10)));
        return [start, [x, DROP_Y, start[2]], [x, DROP_Y, UNDER], [x, Math.sqrt(laneR(lane) ** 2 - x * x), UNDER], ...ring, ...to.points];
      };
      const PICKUP_ROUTE = [polar(0, 58, 228), add3(FTP_PICKUP, add3(mul3(dir(PICKUP_DEG), 8), mul3(sideOn(dir(PICKUP_DEG)), 9))), add3(FTP_PICKUP, mul3(dir(PICKUP_DEG), 8)), FTP_PICKUP];
      const HARNESS = [
        { name: 'harness-frpb', index: 3, lane: 0, to: { end: 8, points: [polar(5, 50, 212), polar(2, 66, 196), ftp(96, 28, 186), ftp(56, 22, 174), add3(FRPB_EXCITER, mul3(FRPB_EXCITER_AT.normal, 7)), FRPB_EXCITER] } },
        { name: 'harness-pickup', index: 2, lane: 1, to: { end: 12, points: PICKUP_ROUTE } },
        { name: 'harness-mfv', index: 1, lane: 2, to: { end: 16, points: [polar(16, laneR(2), 268), [MFV.approach[0], MFV.approach[1], Z_EXIT + 268], MFV.approach, MFV.port] } },
        { name: 'cable-block', index: 0, lane: 3, to: { end: 55, points: [[BLOCK.x + 2, BLOCK.y + 2.5, BLOCK_LOW]] } },
      ];
      const CLAMPS = [88, 70, 34, 24].map((deg) => {
        const lanes = deg > 55 ? 4 : 3;
        return { deg, centre: polar(deg, (laneR(0) + laneR(lanes - 1)) / 2, (laneS(0) + laneS(lanes - 1)) / 2), axis: unit3(cross3(dir(deg), [0, 0, 1])), radius: (laneR(lanes - 1) - laneR(0)) / 2 + 1.25 };
      });
      for (const { name, index, lane, to } of HARNESS) cable('controller', harnessRoute(index, lane, to), { move: CTRL, bend: 4, name: `controller.${name}`, clamps: CLAMPS, shells: [false, true] });
      for (const { deg, centre, axis, radius } of CLAMPS) {
        clampAt('controller', centre, axis, radius, { move: CTRL });
        const s = centre[2] - Z_EXIT;
        const inner = Math.hypot(centre[0], centre[1]) - radius;
        const root = polar(deg, radiusOn(DOME_PROFILE, s), s);
        boss('chamber', root, dir(deg), 0.9, inner - radiusOn(DOME_PROFILE, s), { host: DOME, ring: false, name: 'chamber.clamp-stud' });
      }
      const OVER = BOX_Z + BOX_H + 4;
      cable('controller', [plug(5), [plug(5)[0], DROP_Y, plug(5)[2]], [plug(5)[0], DROP_Y, OVER], [plug(5)[0], BOX.y - 4, OVER], polar(104, 36, 240), polar(100, 30, 228.5), ORPB_EXCITER], { move: CTRL, name: 'controller.cable-orpb', shells: [false, true] });
      const MOV_IN = add3(MOV.port, mul3(dir(110), 9));
      cable('controller', [plug(4), [plug(4)[0], DROP_Y, plug(4)[2]], [MOV_IN[0], DROP_Y, MOV_IN[2]], MOV_IN, MOV.port], { move: CTRL, name: 'controller.cable-mov', shells: [false, true] });
      cable('controller', [[JBOX.x + JBOX.w / 2, JBOX.y + JBOX.d / 2, Z_EXIT + 256], [JBOX.x + JBOX.w / 2, JBOX.y + JBOX.d / 2, Z_EXIT + 265], [BOX.x + 3, BOX.y + BOX.d / 2, Z_EXIT + 265], [BOX.x + 3, BOX.y + BOX.d / 2, BOX_Z + BOX_H]], { move: CTRL, name: 'controller.cable-jbox', bend: 3 });
      cable('stand', [[JBOX.x + 3, JBOX.y + 3, Z_EXIT + 256], [JBOX.x + 3, JBOX.y + 3, BEAM_Z]], { name: 'stand.cable-press', shells: [true, true], fixed: 1 });

      // ================================================================ stand: propellant feed, quick-disconnects, gimbal actuators, crosshead
      const FEED_TOP = BEAM_Z - 6;
      pipe('stand', [ex(FTP, 265), ex(FTP, 290), [FTP_AT[0], FTP_AT[1], FEED_TOP]], 7.2, { bend: 2, bellows: [0.12, 0.32, 7], bands: [0.62], maxLength: 14, name: 'stand.feed', fixed: 1 });
      const BRACKET = { x: FTP_AT[0] - 13, y: FTP_AT[1] - 13, w: 26, d: 26, r: 2 };
      boxAt('stand', BRACKET, FEED_TOP, 6, {}, { bias: 2, name: 'stand.feed-bracket', extra: Dots(k.corners(BRACKET, 3).map(([x, y]) => at([x, y, FEED_TOP + 6])), { size: 0.45 }) });
      for (const [deg, reach] of [[135, 50], [-45, 46]]) {
        const quick = polar(deg, reach, TOP + 21);
        boxAt('stand', { x: quick[0] - 4, y: quick[1] - 4, w: 8, d: 8, r: 1 }, quick[2], BEAM_Z - quick[2], {}, { bias: 1, name: 'stand.quick-disconnect' });
      }
      const CLEVIS_BALL = 4.6;
      for (const [deg, foot] of LUGS) {
        const lug = Wp(lugBall(foot));             // the eye rides the engine's lug: the rod strokes with the gimbal
        const top = [Math.cos(deg * DEG) * 92, Math.sin(deg * DEG) * 92, BEAM_Z];
        const id = nameFor('stand.actuator');
        boxAt('stand', { x: top[0] - 5, y: top[1] - 5, w: 10, d: 10, r: 1 }, BEAM_Z - 3, 3, {}, { name: `${id}.mount`, bevel: 0.4 });
        const pivot = add3(top, [0, 0, -3 - CLEVIS_BALL]);
        ballAt('stand', pivot, CLEVIS_BALL, { tone: 'hi', name: `${id}.pivot` });
        const axis = unit3(sub3(lug, pivot));
        const span = len3(sub3(lug, pivot));
        const F = G.frameAlong(pivot, axis);
        const clevisFrom = Math.sqrt(CLEVIS_BALL ** 2 - 3 ** 2);
        put('stand', add3(pivot, mul3(axis, 5)), S(G.disc(clevisFrom, 9, 3, F, P), { tone: 'mid' }), { name: `${id}.clevis`, box: frameBox(F, clevisFrom, 9, 3) });
        const side = unit3(cross3(axis, [0, 0, 1]));
        const SF = { o: pivot, a: axis, u: side, v: cross3(axis, side) };
        const head = [[9, 0], [9, 6.2], [11, 6.6], [13, 6.6], [13, 0]];
        const barrel = [[15, 0], [15, 6.6], [35, 6.6], [37, 6.2], [39, 4], [39, 0]];
        put('stand', add3(pivot, mul3(axis, 11)), S(G.lathe(head, F, P, { steps: 40, fill: 'hull' }), { tone: 'hi' }), { name: `${id}.head`, box: frameBox(F, 9, 13, 6.6) });
        const gearbox = G.stadium(7.4, 5, 10.9);
        put('stand', add3(pivot, mul3(axis, 14)), S(G.prismOf(SF, gearbox, 13, 15, P), { tone: 'mid' }) + Dots([G.pointOf(SF, 15, 0, 0), add3(G.pointOf(SF, 15, 0, 0), mul3(side, 10.9))].map((p) => at(p)), { size: 0.42 }),
          { name: `${id}.gearbox`, box: boxOf([13, 15].flatMap((s) => gearbox.map(([x, y]) => add3(add3(pivot, mul3(axis, s)), add3(mul3(side, x), mul3(SF.v, y))))) ) });
        put('stand', add3(pivot, mul3(axis, 25)), S(G.lathe(barrel, F, P, { steps: 40, fill: 'hull' }), { tone: 'hi', inner: Ln([21, 27, 32].map((s) => G.arcOf(F, s, 6.6, P)).join(''), { tone: 'faint' }) }), { name: `${id}.barrel`, box: frameBox(F, 15, 39, 6.6) });
        const MF = G.frameAlong(add3(pivot, mul3(side, 10.9)), axis);
        put('stand', G.pointOf(MF, 22, 0, 0), S(G.disc(15, 29, 4.2, MF, P), { tone: 'mid' }) + Faded(G.ribsOf(MF, 15, 29, 4.2, 14, P, { fade: [0.1, 0.55] }), { tone: 'lo' }), { bias: -0.5, name: `${id}.motor`, box: frameBox(MF, 15, 29, 4.2) });
        const rodEnd = span - Math.sqrt(LUG_BALL ** 2 - 2.1 ** 2);
        put('stand', add3(pivot, mul3(axis, (39 + rodEnd) / 2)), S(G.disc(39, rodEnd, 2.1, F, P), { tone: 'hi' }), { name: `${id}.rod`, box: frameBox(F, 39, rodEnd, 2.1) });
        ballAt('stand', lug, LUG_BALL, { name: `${id}.eye` });
      }

      const BEAM_HALF = 14, along = unit3([1, -1, 0]), across = unit3([1, 1, 0]), beamEnd = 196;
      const beamRing = [
        add3(mul3(along, -beamEnd), mul3(across, -BEAM_HALF)), add3(mul3(along, beamEnd), mul3(across, -BEAM_HALF)),
        add3(mul3(along, beamEnd), mul3(across, BEAM_HALF)), add3(mul3(along, -beamEnd), mul3(across, BEAM_HALF)),
      ].map(([x, y]) => [x, y]);
      const beamTop = BEAM_Z + BEAM_H;
      const beamLine = (offset, z) => k.onTop([add3(mul3(along, -beamEnd), mul3(across, offset)), add3(mul3(along, beamEnd), mul3(across, offset))].map(([x, y]) => [x, y]), z, P);
      const beamBolts = [];
      for (let t = -176; t <= 176; t += 32) for (const sgn of [-1, 1]) beamBolts.push(at([...add3(mul3(along, t), mul3(across, sgn * 8.5)).slice(0, 2), beamTop]));
      const beamFace = [];
      for (let t = -168; t <= 168; t += 56) {
        const p = add3(mul3(along, t), mul3(across, BEAM_HALF));
        beamFace.push(k.segment([p[0], p[1], BEAM_Z], [p[0], p[1], beamTop], P));
      }
      put('stand', [0, 0, BEAM_Z - 13], S(k.cylinder(0, 0, 12.6, Z_EXIT + TOP, BEAM_Z - 8 - Z_EXIT - TOP, P, 40), { tone: 'mid' }) + Ln(k.knurl(0, 0, 12.6, Z_EXIT + TOP + 4, Z_EXIT + TOP + 10, 40, P), { tone: 'lo' }) + Ln(k.sideArc(0, 0, 12.6, Z_EXIT + TOP + 11.5, P, 24), { tone: 'faint' }),
        { bias: 50, name: 'stand.loadcell', box: [-12.6, -12.6, Z_EXIT + TOP, 12.6, 12.6, BEAM_Z - 8] });
      put('stand', [0, 0, BEAM_Z - 4], S(k.cylinder(0, 0, 34, BEAM_Z - 8, 8, P, 72, 0.8), { tone: 'mid' }) + Dots(G.dotsOf(DECKF, BEAM_Z, 29.5, 16, P, { fade: FADE }), { size: 0.4 }),
        { bias: 60, name: 'stand.crosshead', box: [-34, -34, BEAM_Z - 8, 34, 34, BEAM_Z] });
      const GLAND_DEG = AZIMUTH - 90;
      const gland = [Math.cos(GLAND_DEG * DEG) * 12.6, Math.sin(GLAND_DEG * DEG) * 12.6, Z_EXIT + TOP + 7];
      const GF = G.frameAlong(gland, dir(GLAND_DEG));
      put('stand', gland, S(G.disc(0, 4, 2, GF, P), { tone: 'mid' }), { bias: 61, name: 'stand.gland', box: frameBox(GF, 0, 4, 2) });
      tubeItems('stand', G.fillet([add3(gland, mul3(dir(GLAND_DEG), 4)), add3(gland, mul3(dir(GLAND_DEG), 11)), [...add3(gland, mul3(dir(GLAND_DEG), 11)).slice(0, 2), BEAM_Z - 8]], 4), 0.62, { name: 'stand.loadcell-cable', tone: 'mid', bias: 61, maxLength: 60, spacing: 1 });
      put('stand', [0, 0, BEAM_Z + BEAM_H / 2],
        S(k.extrude(beamRing, BEAM_Z, BEAM_H, P, { bevel: 0.9 }), { tone: 'mid' }) + Ln(beamLine(-BEAM_HALF + 5, beamTop) + beamLine(BEAM_HALF - 5, beamTop), { tone: 'lo' }) + Ln(beamFace.join(''), { tone: 'faint' }) + Dots(beamBolts, { size: 0.45 }),
        { bias: 200, name: 'stand.beam', box: boxOf(beamRing.flatMap(([x, y]) => [[x, y, BEAM_Z], [x, y, beamTop]])) });

      // ================================================================ emit: floor (back), columns, then the settled engine and stand (front)
      const shadow = f.halo(DECK, -DECK_H - FOOT_H, DECK_H);
      void shadow;
      for (const b of back) {
        f.stage('Test stand').assembly('stand').layer(b.layer);
        const p = f.solid(EMPTY, b.at, { box: b.box });
        p.html = b.svg;
      }
      f.layer('front');
      const sorted = items.map((it, i) => {
        const r = RANK.get(it.id);
        if (r == null) throw new Error(`raptor-engine: item ${it.id} is not in the settled order`);
        return [r, i];
      }).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      for (const [, i] of sorted) {
        const it = items[i];
        f.stage(it.stage).assembly(it.asm);
        const p = f.solid(EMPTY, it.at, { box: it.box, bias: it.bias });
        p.html = it.svg;
      }
    },
  });
})();
