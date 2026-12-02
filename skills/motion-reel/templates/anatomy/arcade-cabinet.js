// Upright arcade cabinet, side panel off, ported from the anatomy skill's examples/arcade-cabinet for film. A quarter rolls down the 30° chute, trips the coin-switch wire and drops into the cash box; the stick tilts onto a microswitch; the CRT warms up, self-tests and plays its attract mode.
// Controls: coin 0..1 is the quarter's whole journey (slot → mech → rolling-disc chute → switch → cash box) on a linear clock,
// stick -1..1 tilts the joystick about its pivot (±12°, a microswitch closes past ±0.57), screen 0..1 is the cabinet's clock from
// power-on: heater warm-up and self-test (0–0.55), then attract mode (0.55–1). The upstream build's settled painter's order is
// baked in as ORDER (dumped from its audit at the rest pose); every live thing upstream (coin, wire, pulses, stick, raster) is
// re-expressed as a pure function of the three controls.
(() => {
  const W = 600, H = 760, AZ = 146, EL = 24, PAD = 30;
  const PLATE = { x: -98, y: -18, w: 184, d: 236, r: 10 }, PLATE_H = 10, FOOT_H = 5;
  const XI = 60, XW = 64, TOPZ = 358;
  const BOUNDS = [
    [PLATE.x, PLATE.y, -PLATE_H - FOOT_H], [PLATE.x + PLATE.w, PLATE.y, -PLATE_H - FOOT_H], [PLATE.x, PLATE.y + PLATE.d, -PLATE_H - FOOT_H], [PLATE.x + PLATE.w, PLATE.y + PLATE.d, -PLATE_H - FOOT_H],
    [PLATE.x, PLATE.y, 0], [PLATE.x + PLATE.w, PLATE.y, 0], [PLATE.x, PLATE.y + PLATE.d, 0], [PLATE.x + PLATE.w, PLATE.y + PLATE.d, 0],
    [-XW, 0, TOPZ], [XW, 0, TOPZ], [XW, 126, TOPZ], [-XW, 126, TOPZ], [-XW, 178, 184], [XW, 178, 184],
  ];
  const ORDER = 'wall#0 back#0 leveler#0 pw.plate#0 pw.strip#0 pw.filter#0 cable.mains:1#0 cable.mains.end0#0 relay#0 cable.mains:0#0 fuse.holder#0 fuse.holder#1 cable.power:5#0 fuse.cap#0 wire.service:1#0 fuse.cap#1 cable.power:6#0 wire.service:2#0 wire.service.end0#0 wire.coin:15#0 service.plate#0 service.toggle#0 wire.service:0#0 wire.service:3#0 cable.power:7#0 service.button.ring#0 service.button#0 wire.coin:16#0 service.pot#0 cable.power:8#0 service.knob#0 wire.coin:17#0 cable.power:9#0 cable.power:13#0 cleat.back#0 wire.coin:23#0 wire.coin:24#0 cable.power:14#0 cable.power:15#0 wire.service:4#0 loom:15#0 leveler#1 wire.coin:18#0 wire.coin:22#0 wire.service:5#0 cord.grip#0 cord.ac.end0#0 loom:16#0 cord.ac:0#0 cable.power:10#0 wire.coin:25#0 cord.ac.end1#0 wire.coin:19#0 loom:14#0 cable.power:12#0 cable.power:16#0 wire.coin:21#0 cable.power:11#0 wire.service:6#0 loom:17#0 wire.coin.shell1#0 pcb.standoff#1 wire.coin:20#0 cable.power.shell1#0 loom:13#0 leveler#2 wire.service.shell1#0 loom.shell1#0 cable.speaker:16#0 loom:12#0 cable.speaker.end1#0 pcb.edge#0 cable.speaker:15#0 loom:11#0 cable.speaker:14#0 pcb.standoff#3 loom:10#0 cable.speaker:13#0 cable.speaker:12#0 loom:9#0 mon.cleat#0 cable.speaker:11#0 pcb.standoff#0 loom:8#0 cable.speaker:10#0 loom:7#0 cable.speaker:9#0 loom:6#0 pcb.standoff#2 pcb.board#0 pcb.traces#0 pcb.cpu#0 pcb.rom#0 pcb.rom#3 pcb.ram#0 pcb.ram#1 pcb.logic#0 pcb.logic#1 pcb.logic#2 pcb.logic#3 pcb.logic#4 pcb.logic#5 pcb.logic#6 pcb.logic#7 pcb.logic#8 pcb.logic#9 pcb.logic#10 pcb.logic#11 pcb.logic#12 pcb.logic#13 pcb.logic#14 pcb.logic#15 pcb.logic#16 pcb.logic#17 pcb.sound#0 pcb.video#0 pcb.crystal#0 pcb.dips#0 pcb.heatsink#0 pcb.cap#0 pcb.cap#1 pcb.cap#2 pcb.cap#3 pcb.led#0 pcb.vplug#0 pcb.rom#2 pcb.ram#2 cable.video.end0#0 pcb.rom#1 cable.video:0#0 back.vents#0 cable.speaker:8#0 cable.neck.end0#0 cable.speaker:7#0 cable.neck:0#0 crt.neckboard#0 crt.socket#0 crt.neck#2 leveler#3 floor#0 loom:5#0 cleat.floor#0 cash.floor#0 psu.base#0 wire.coin:3#0 wire.coin:4#0 wire.coin:5#0 wire.coin:6#0 wire.coin:7#0 wire.coin:8#0 cable.power:1#0 cable.power:2#0 cleat.front#0 xfmr.coil.back#0 wire.coin:9#0 wire.coin:10#0 wire.coin:11#0 wire.coin:12#0 cable.power:3#0 cable.power:4#0 cable.mains:2#0 cable.mains:3#0 wire.coin:13#0 wire.coin:14#0 cable.mains.end1#0 chute.far#0 chute.leg#1 psu.case#0 chute.floor#0 xfmr.core#0 psu.strip#0 xfmr.coil#0 xfmr.terminals#0 cable.power:0#0 cable.power.end0#0 cash.back#0 cash.far#0 cash.near#0 cash.front#0 chute.leg#0 cash.handle#0 wire.coin:2#0 wire.meter.end0#0 meter.foot#0 wire.meter:1#0 meter#0 meter.face#0 wire.meter:0#0 cable.speaker:6#0 crt.ring#1 crt.neck#1 wire.coin:1#0 cable.neck:1#0 crt.ring#0 cable.video:1#0 wire.meter:2#0 crt.neck#0 fan.frame#0 fan.rotor#0 cable.speaker:5#0 wire.coin:0#0 mech#1 loom:4#0 mon.shelf#0 mon.rail#1 mon.angle#1 mon.crossbar#0 crt.ear#3 wire.meter:3#0 coin.switch.bracket#0 crt.yoke#0 wire.coin.end0#0 mech.pivot#1 cable.neck:2#0 wire.meter.end1#0 chute.lip#0 coin.switch#0 chute.tab#0 mech.lever#1 cleat.top#0 mech.magnet#1 cable.video:2#0 cable.speaker:4#0 door.socket#1 loom:3#0 crt.ear#1 cable.speaker:3#0 mon.post#0 button.p1.switch#0 button.p2.switch#0 button.p1.housing#0 button.p2.housing#0 button.p1.nut#0 button.p2.nut#0 cable.neck:3#0 cable.video:3#0 mech#0 crt.funnel#0 mech.pivot#0 mech.lever#0 cable.speaker:2#0 loom:2#0 mech.magnet#0 door.socket#0 door.back#0 front#0 kick#0 cp.bottom#0 door.hinge#0 door.hinge#1 door.frame#0 door.plate#0 door.entry#1 door.lock#0 door.return#0 door.return.mouth#0 door.price#0 door.slot#1 door.entry#0 marquee.socket#1 door.slot#0 outlet#0 cable.speaker:1#0 crt.anode#0 crt.band#0 mon.rail#0 button.jump.switch#0 lead.anode.end1#0 marquee.bracket#1 lead.anode:3#0 button.jump.housing#0 crt.face#0 cp.front#0 chassis.board#0 chassis.pot#0 chassis.pot#1 chassis.cap#2 chassis.cap#3 chassis.plug.video#0 chassis.plug.neck#0 cable.neck.end1#0 chassis.flyback#0 cable.video.end1#0 cable.neck:4#0 cable.video:4#0 lead.anode:2#0 button.jump.nut#0 loom:1#0 lead.anode.end0#0 lead.anode:1#0 lead.anode:0#0 chassis.flyback.coil#0 button.fire.switch#0 chassis.cap#1 cable.speaker:0#0 button.fire.housing#0 button.fire.nut#0 cable.speaker.end0#0 chassis.cap#0 chassis.heatsink#0 loom:0#0 crt.ear#2 loom.end0#0 wire.stick.right.end1#0 wire.stick.right:0#0 loom.plug#0 wire.stick.up.end1#0 wire.stick.right.end0#0 wire.stick.down.end1#0 wire.stick.up:0#0 stick.bracket#1 wire.stick.up.end0#0 loom.plug.bracket#0 wire.stick.left.end1#0 wire.stick.down:0#0 stick.bracket#2 wire.stick.left:0#0 stick.lower#0 wire.stick.down.end0#0 wire.stick.left.end0#0 stick.bushing#0 stick.bracket#3 stick.bracket#0 stick.plate#0 cp.top#0 stick.bolts#0 button.fire.bezel#0 button.jump.bezel#0 button.p1.bezel#0 button.p2.bezel#0 button.fire#0 button.jump#0 button.p1#0 button.p2#0 crt.ear#0 mon.angle#0 bezel#0 speaker.board#0 speaker.basket#0 speaker.magnet#0 marquee.shelf#0 marquee.starter#0 marquee.ballast#0 marquee.tube#0 stick.upper#0 marquee.socket#0 marquee.plexi#0 marquee.bracket#0 top#0'.split(' ');

  // ------------------------------------------------------------------ pure geometry and kinematics (no kit needed)
  const D2R = Math.PI / 180;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const ENTRIES = [-42, -18], FY = 156, SLOT_Z = [100.5, 107.5];
  const MECH = (cx) => ({ x0: cx - 6.5, x1: cx + 6.5, y0: 141, y1: 150, z0: 84, z1: 106 });
  const CHUTE = { x0: -50, x1: -10, y0: 148, y1: 104, z0: 82, slope: Math.tan(30 * D2R) };
  const chuteZ = (y) => CHUTE.z0 - CHUTE.slope * (CHUTE.y0 - y);
  const BOX = { x0: -58, x1: -16, y0: 62, y1: 104, z0: 8, z1: 30 };
  const SW_Y = 124;
  const SWITCH = { x0: -54.4, x1: -50.7, y0: SW_Y - 2.6, y1: SW_Y + 2.6, z0: chuteZ(SW_Y) - 2.4, z1: chuteZ(SW_Y) + 3 };
  const WIRE = { from: [SWITCH.x1, SW_Y, chuteZ(SW_Y) + 1.4], length: 13 };
  const COIN_R = 2.426, COIN_T = 0.35;
  const SLOT = { x: ENTRIES[0], y: FY + 3.8, z: (SLOT_Z[0] + SLOT_Z[1]) / 2 };
  const M0 = MECH(ENTRIES[0]);
  const GRAV = 1962, INSERT = 0.34, MECH_T = 0.42, SN = 0.5, CS = Math.sqrt(3) / 2;
  const FLOOR = BOX.z0 + 0.7 + COIN_T / 2;
  const SLOT_OUT = [SLOT.x, SLOT.y + 9, SLOT.z], SLOT_IN = [SLOT.x, SLOT.y - 12, SLOT.z];
  const ROLL_FROM = M0.y0;
  const ROLL_A = (2 / 3) * GRAV * SN;                       // a rolling disc on a 30° slope: a = (2/3) g sin θ
  const ROLL_LEN = (ROLL_FROM - CHUTE.y1) / CS;
  const T_ROLL = Math.sqrt((2 * ROLL_LEN) / ROLL_A);
  const V_END = ROLL_A * T_ROLL;
  const END = [SLOT.x, CHUTE.y1 - COIN_R * SN, chuteZ(CHUTE.y1) + COIN_R * CS];
  const EDGE_Z = FLOOR + COIN_R;
  const T_DROP = (-V_END * SN + Math.sqrt((V_END * SN) ** 2 + 2 * GRAV * (END[2] - EDGE_Z))) / GRAV;
  const LAND_Y = END[1] - V_END * CS * T_DROP;
  const T_LIE = 0.24;
  const TOTAL = INSERT + MECH_T + T_ROLL + T_DROP + T_LIE;   // seconds of the coin's journey: coin = τ / TOTAL
  const PILE = 5;                                           // quarters already in the cash box
  const pileSpot = (i) => {
    const a = i * 2.39996, r = Math.min(5, 1.1 * Math.sqrt(i));
    const lo = BOX.y0 + 0.7 + COIN_R + 0.3, hi = BOX.y1 - 0.7 - COIN_R - 0.3;
    return [SLOT.x + Math.cos(a) * r * 1.2, Math.max(lo, Math.min(hi, LAND_Y + Math.sin(a) * r)), FLOOR + Math.floor(i / 12) * COIN_T];
  };
  const LAND = pileSpot(PILE);
  function coinPose(c) {
    let t = Math.min(1, Math.max(0, c)) * TOTAL;
    if (t < INSERT) return { layer: 'fly', clip: 'door', p: lerp3(SLOT_OUT, SLOT_IN, smooth(0, 1, t / INSERT)), axis: [1, 0, 0], spin: 7, stage: 'insert', t };
    t -= INSERT;
    if (t < MECH_T) return { layer: 'chute', clip: 'mech', p: [SLOT.x, 145.6, 96], axis: [1, 0, 0], spin: 7, stage: 'mech', t };
    t -= MECH_T;
    if (t < T_ROLL) {
      const s = 0.5 * ROLL_A * t * t, y = ROLL_FROM - s * CS;
      const p = [SLOT.x, y - COIN_R * SN, chuteZ(y) + COIN_R * CS];
      return { layer: 'chute', clip: p[1] + COIN_R > M0.y0 ? 'mech' : null, p, axis: [1, 0, 0], spin: 7 + s / COIN_R, stage: 'roll', t, s };
    }
    t -= T_ROLL;
    if (t < T_DROP) {
      const share = t / T_DROP;
      const p = [END[0] + (LAND[0] - END[0]) * share, END[1] + (LAND[1] - END[1]) * share, END[2] - V_END * SN * t - 0.5 * GRAV * t * t];
      return { layer: 'box', p, axis: [1, 0, 0], spin: 7 + ROLL_LEN / COIN_R + t * 20, stage: 'drop', t };
    }
    const tl = t - T_DROP, tip = smooth(0, 0.16, tl);
    return { layer: 'box', p: [LAND[0], LAND[1], LAND[2] + COIN_R * (1 - tip)], axis: norm(lerp3([1, 0, 0], [0, 0, 1], tip)), spin: 7, stage: tl > 0.2 ? 'landed' : 'drop', t };
  }
  // the coin's push on the switch wire (geometric contact), in wire-tip units
  const pushOf = (pose) => {
    if (pose.stage !== 'roll') return 0;
    const wz = WIRE.from[2], dy = WIRE.from[1] - pose.p[1];
    if (Math.abs(dy) >= COIN_R) return 0;
    const low = pose.p[2] - Math.sqrt(COIN_R ** 2 - dy * dy);
    return Math.max(0, Math.min(1.2, wz - low)) * (WIRE.length / (SLOT.x - WIRE.from[0]));
  };
  // measured once on the coin clock: when the coin trips the switch, and the wire's peak (after which it rings free)
  const SAMPLES = 4000;
  let C_SWITCH = 1, C_PEAK = 0, X_PEAK = 0;
  for (let i = 0; i <= SAMPLES; i++) {
    const c = i / SAMPLES, pose = coinPose(c);
    if (C_SWITCH === 1 && pose.stage === 'roll' && pose.p[1] < WIRE.from[1]) C_SWITCH = c;
    const x = pushOf(pose);
    if (x > X_PEAK) { X_PEAK = x; C_PEAK = c; }
  }
  // the wire as a one-sided contact: pushed by the coin, then a free damped spring (k 900, c 9) from its peak
  const ZETA = 4.5, WD = Math.sqrt(900 - ZETA * ZETA);
  function wireOf(c) {
    const pose = coinPose(c), push = pushOf(pose);
    const dt = (c - C_PEAK) * TOTAL;
    const free = dt > 0 ? X_PEAK * Math.exp(-ZETA * dt) * (Math.cos(WD * dt) + (ZETA / WD) * Math.sin(WD * dt)) : 0;
    return dt > 0 ? Math.max(push, free) : push;
  }
  const creditsOf = (v) => (v.coin >= C_SWITCH ? 1 : 0);
  const METER0 = 4127;

  // the cabinet's clock from power-on, from the screen control: warm-up and self-test, then attract mode
  const HEATER = 2.2, TEST = [1.0, 1.7, 2.3, 2.8], ATTRACT_AT = 3.68, SPLIT = 0.55, ATTRACT_SPAN = 7.2, HKHZ = 15.734;
  const clockOf = (s) => (s <= 0 ? -1 : s < SPLIT ? (s / SPLIT) * ATTRACT_AT : ATTRACT_AT + ((s - SPLIT) / (1 - SPLIT)) * ATTRACT_SPAN);
  const marqueeLevel = (t) => (t < 0 ? 0 : t < 0.06 ? 0 : t < 0.12 ? 1 : t < 0.24 ? 0 : t < 0.3 ? 1 : t < 0.42 ? 0.2 : 1);
  const TILT = 0.21, CLOSE = 0.12;

  // ------------------------------------------------------------------ the CRT picture (224 × 288, a vertical game), as paths
  const SW = 224, SH = 288;
  const FONT = {
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
    D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'], E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'], H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'], K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'], M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'], O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'], Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
    0: ['01110', '10011', '10101', '10101', '10101', '11001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'], 3: ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
    4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], 9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'], '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  };
  const SPRITES = {
    jellyA: ['0001111000', '0011111100', '0110110110', '1111111111', '1111111111', '0010110100', '0100000010', '0010000100'],
    jellyB: ['0001111000', '0011111100', '0110110110', '1111111111', '1111111111', '0010110100', '0001001000', '0010000100'],
    eyeA: ['00111100', '01111110', '11011011', '11111111', '01100110', '11000011'],
    eyeB: ['00111100', '01111110', '11011011', '11111111', '01100110', '00111100'],
    ship: ['00000100000', '00001110000', '00001110000', '01111111110', '11111111111', '11011111011', '10000100001'],
    boom: ['1000100010', '0100100100', '0010001000', '1100000011', '0010001000', '0100100100', '1000100010'],
  };
  const n2 = (x) => Math.round(x * 100) / 100;
  function bitmap(rows, x, y, s = 1) {
    let d = '';
    rows.forEach((row, r) => {
      let c = 0;
      while (c < row.length) {
        if (row[c] === '1') { let e = c; while (e < row.length && row[e] === '1') e++; d += `M${n2(x + c * s)} ${n2(y + r * s)}h${n2((e - c) * s)}v${n2(s)}h${n2(-(e - c) * s)}z`; c = e; } else c++;
      }
    });
    return d;
  }
  const text = (str, x, y, s = 1, adv = 8) => [...String(str)].map((ch, i) => bitmap(FONT[ch] || FONT[' '], x + i * adv * s, y, s)).join('');
  const centred = (str, s = 1, adv = 8) => n2((SW - (String(str).length * adv - (adv - 5)) * s) / 2);
  const FORMATION = [];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) FORMATION.push({ x: 34 + col * 26, y: 92 + row * 18, kind: row === 0 ? 'eye' : 'jelly' });
  const SHIP_Y = 250, STEP = 0.32, SHOT_SPEED = 220, SHOT_EVERY = 1.3, SHOT_FIRST = 0.7;
  const offsetAt = (a) => { const k = Math.floor(Math.max(0, a) / STEP), m = k % 16; return 2 * (m <= 8 ? m : 16 - m) - 8; };   // ±8 px back and forth, 2 px per step
  const shipAt = (a, stick) => Math.max(14, Math.min(210, 112 + 62 * Math.sin(a * 0.9 + 0.4) + stick * 44));
  // attract mode at clock a (s since it began): the formation marches, the demo ship fires every 1.3 s, a hit scores
  function attract(a, stick) {
    const alive = FORMATION.map(() => true);
    let score = 0, shot = null, boom = null;
    for (let k = 0; SHOT_FIRST + k * SHOT_EVERY <= a; k++) {
      const tf = SHOT_FIRST + k * SHOT_EVERY, x = Math.round(shipAt(tf, stick));
      let hit = -1, th = 0;
      for (let tt = tf; tt <= a && hit < 0; tt += 1 / 120) {
        const y = SHIP_Y - 6 - SHOT_SPEED * (tt - tf);
        if (y < 30) break;
        FORMATION.forEach((al, i) => { if (hit >= 0 || !alive[i]) return; const ax = al.x + offsetAt(tt); if (x >= ax && x <= ax + 10 && y <= al.y + 8 && y + 5 >= al.y) { hit = i; th = tt; } });
        if (hit < 0 && tt + 1 / 120 > a) shot = { x, y };
      }
      if (hit >= 0) { alive[hit] = false; score += FORMATION[hit].kind === 'eye' ? 30 : 10; if (a - th < 0.22) boom = { x: FORMATION[hit].x + offsetAt(th), y: FORMATION[hit].y }; shot = null; }
    }
    return { alive, score, shot, boom, offset: offsetAt(a), frame: Math.floor(Math.max(0, a) / STEP) % 2, ship: shipAt(a, stick) };
  }
  const PX = 'fill:var(--anatomy-lit)';
  function pictureOf(v) {
    const t = clockOf(v.screen), credits = creditsOf(v);
    if (t < 0) return { bright: 0, mode: 'off', t, svg: '' };
    const bright = smooth(0.9, HEATER + 0.4, t);
    const mode = t < 0.9 ? 'warm' : t < ATTRACT_AT ? 'test' : t < ATTRACT_AT + 0.08 ? 'blank' : 'attract';
    const out = [];
    const px = (d, extra = '') => (d ? `<path style="${PX}"${extra} d="${d}"/>` : '');
    if (mode === 'test') {
      const hatch = [];
      for (let x = 0; x <= SW; x += 16) hatch.push(`M${Math.min(x, SW - 1)} 0h1v${SH}h-1z`);
      for (let y = 0; y <= SH; y += 16) hatch.push(`M0 ${Math.min(y, SH - 1)}h${SW}v1h${-SW}z`);
      out.push(px(hatch.join(''), ' opacity=".35"'));
      const lines = [['SELF TEST', centred('SELF TEST'), 56], ['RAM OK', 56, 104], ['ROM OK', 56, 120], ['Z80 3.072 MHZ', 56, 152]];
      out.push(px(lines.filter((_, i) => t > TEST[i]).map(([s, x, y]) => text(s, x, y)).join('')));
    } else if (mode === 'attract') {
      const a = t - ATTRACT_AT - 0.08, g = attract(a, v.stick || 0);
      out.push(px(text('1UP', 24, 8) + text('HI-SCORE', 80, 8) + text('2UP', 176, 8) + text(String(g.score).padStart(5, '0'), 16, 20) + text('12500', 92, 20)));
      out.push(px(text('ANATOMY', centred('ANATOMY', 2), 44, 2)));
      out.push(px(FORMATION.map((al, i) => {
        if (!g.alive[i]) return '';
        const sp = al.kind === 'eye' ? (g.frame ? SPRITES.eyeB : SPRITES.eyeA) : (g.frame ? SPRITES.jellyB : SPRITES.jellyA);
        return bitmap(sp, al.x + (al.kind === 'eye' ? 1 : 0) + g.offset, al.y);
      }).join('')));
      if (g.boom) out.push(px(bitmap(SPRITES.boom, g.boom.x, g.boom.y)));
      if (g.shot) out.push(px(`M${g.shot.x} ${n2(g.shot.y)}h1v5h-1z`));
      out.push(px(bitmap(SPRITES.ship, n2(g.ship - 5.5), SHIP_Y)));
      out.push(px(`M8 ${SHIP_Y + 12}h${SW - 16}v1h${-(SW - 16)}z`));
      const blink = Math.floor(a / 0.5) % 2 === 0;
      if (blink) out.push(px(credits ? text('PUSH START', centred('PUSH START'), 200) : text('INSERT COIN', centred('INSERT COIN'), 200)));
      out.push(px(text(`CREDIT ${credits}`, 120, 274)));
    }
    const k = 58 / SW, scan = [];
    for (let i = 0; i <= 112; i++) scan.push(`M${n2(-29 + i * 0.518 - 0.06)} -37.3h0.12v74.6h-0.12z`);
    const svg = `<g opacity="${bright.toFixed(3)}"><g transform="translate(-29 -37.3) scale(${n2(k * 10000) / 10000})">${out.join('')}</g>`
      + `<path style="fill:var(--anatomy-paper);opacity:.45" d="${scan.join('')}"/></g>`;
    return { bright, mode, t, svg };
  }

  // ------------------------------------------------------------------ assemblies and stages by part name
  function classOf(name) {
    const base = name.split(':')[0];
    const is = (...ps) => ps.some((p) => base === p || base.startsWith(p + '.') || base.startsWith(p + '#'));
    if (is('stand', 'tray', 'stack')) return ['Bench', 'bench'];
    if (is('wall', 'cleat')) return ['Carcass', 'side'];
    if (is('floor', 'back', 'top', 'front', 'kick', 'leveler', 'speaker', 'mon.post', 'outlet', 'fan', 'cord.grip')) return ['Carcass', 'carcass'];
    if (is('pw', 'relay', 'fuse', 'service')) return ['Power and board', 'side'];
    if (is('psu', 'xfmr')) return ['Power and board', 'power'];
    if (is('pcb')) return ['Power and board', 'board'];
    if (is('crt', 'mon', 'chassis', 'bezel')) return ['Monitor', 'monitor'];
    if (is('marquee')) return ['Marquee', 'marquee'];
    if (is('cp', 'stick', 'button')) return ['Control panel', 'panel'];
    if (is('door', 'mech', 'coin.fly')) return ['Coin door', 'door'];
    if (is('chute', 'coin.switch', 'coin.wire', 'coin.chute')) return ['Coin door', 'carcass'];
    if (is('cash', 'meter', 'coin.box')) return ['Coin door', 'cash'];
    if (is('wire.stick')) return ['Harness', 'panel'];
    if (is('wire.meter')) return ['Harness', 'cash'];
    if (is('lead.anode', 'cable.neck', 'cable.video')) return ['Harness', 'monitor'];
    return ['Harness', 'carcass'];
  }

  // ------------------------------------------------------------------ rest projection (cable fillets and fixed orders use it)
  let REST = null;
  const restP = (K) => {
    if (!REST) { REST = K.fitProjection(BOUNDS, W, H, { pad: PAD, azimuth: AZ, elevation: EL }); REST.azimuth = AZ; REST.elevation = EL; }
    return REST;
  };
  const EMPTY = { fill: '', outline: '', crease: '', top: '', shades: ['', '', '', ''] };
  const RANK = new Map(ORDER.map((id, i) => [id, i]));

  figure({
    name: 'arcade-cabinet',
    width: W, height: H,
    bounds: BOUNDS,
    camera: { azimuth: AZ, elevation: EL, pad: PAD },
    stages: ['Bench', 'Carcass', 'Power and board', 'Monitor', 'Marquee', 'Control panel', 'Coin door', 'Harness'],
    assemblies: {
      bench: { move: [0, 0, -60] },
      carcass: {},
      side: { move: [120, 0, 0] },
      power: { move: [-100, 0, 0] },
      board: { move: [-120, 0, 0] },
      monitor: { move: [-150, 0, 0] },
      marquee: { move: [0, 90, 0] },
      panel: { move: [0, 80, 40] },
      door: { move: [-130, 0, 0] },
      cash: { move: [-110, 0, 0] },
    },
    explodeOrder: ['marquee', 'panel', 'monitor', 'door', 'cash', 'board', 'power', 'side', 'bench'],
    controls: {
      coin: { value: 0, min: 0, max: 1 },       // the quarter's journey: 0 at the slot, 1 lying in the cash box
      stick: { value: 0, min: -1, max: 1 },     // joystick tilt, ±1 = ±12° about its pivot
      screen: { value: 1, min: 0, max: 1 },     // 0 off, warm-up and self-test to 0.55, attract mode to 1
    },
    focus: {
      chute: [-30, 126, 68],
      screen: [0, 123, 250],
      stick: [-49, 160, 189],
      cashbox: [-37, 83, 20],
    },
    meta: {
      TOTAL, C_SWITCH, ROLL_A, T_ROLL, T_DROP, clockOf, creditsOf, coinPose,
      caption: 'An upright cabinet in the style of 1981 with its left side panel off: a quarter dropped in the left slot is checked by the mech, rolls down the 30° chute, trips the coin-switch wire that pulses the meter and the board, and falls into the cash box, while the CRT on its side behind the tilted glass warms up, self-tests and runs its attract mode.',
      readout(v) {
        const pose = coinPose(v.coin), credits = creditsOf(v), t = clockOf(v.screen);
        const coin = pose.stage === 'insert' ? (v.coin <= 0 ? 'coin · at the slot' : 'coin · into the slot') : pose.stage === 'mech' ? 'mech · checking the coin'
          : pose.stage === 'roll' && v.coin < C_SWITCH ? 'coin · rolling down the chute' : pose.stage === 'roll' ? `coin switch · meter ${String(METER0 + credits).padStart(6, '0')}`
          : pose.stage === 'drop' ? 'coin · into the cash box' : 'coin · in the cash box';
        const scr = t < 0 ? 'off' : t < 0.9 ? `warming · heater ${t.toFixed(1)} s` : t < ATTRACT_AT ? (t < TEST[1] ? 'self-test' : t < TEST[2] ? 'self-test · RAM OK' : 'self-test · ROM OK') : `credit ${credits} · ${HKHZ} kHz`;
        const tx = (v.stick || 0) * TILT;
        const dir = tx > CLOSE ? ' · stick → closed' : tx < -CLOSE ? ' · stick ← closed' : '';
        return `${coin} · ${scr}${dir}`;
      },
    },

    draw(f, v) {
      const k = f.k, G = k.G, T = k.T, P = f.P, P0 = restP(k);
      const V = G.viewOf(P), KS = G.scaleOf(P);
      const at = (p) => k.iso(p, P);
      const S = (paths, style) => k.solidSvg(paths, style);
      const Ln = (d, style) => k.lineSvg(d, style);
      const Dots = (points, style) => k.dotsSvg(points, style);
      const path3 = (points, closed = false) => k.pathOf(points.map(at), closed);
      const f2 = (x) => Math.round(x * 100) / 100;
      const byDepth0 = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P0) - k.depthOf([b[0], b[1], 0], P0));
      const boxOf = (pts, pad = 0) => {
        const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        for (const p of pts) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], p[i] - pad); b[i + 3] = Math.max(b[i + 3], p[i] + pad); }
        return b;
      };
      const onF = (F, s, x, y) => [0, 1, 2].map((i) => F.o[i] + F.a[i] * s + F.u[i] * x + F.v[i] * y);
      const ringBox = (F, profile) => boxOf(profile.flatMap(([s, r]) => [0, 1, 2, 3, 4, 5, 6, 7].map((j) => onF(F, s, r * Math.cos(j * Math.PI / 4), r * Math.sin(j * Math.PI / 4)))));
      const v3 = { add: G.add3, sub: G.sub3, mul: G.mul3, dot: G.dot3, cross: G.cross3, unit: G.unit3 };
      const add3 = v3.add, mul3 = v3.mul, dot3 = v3.dot, cross3 = v3.cross, unit3 = v3.unit, sub3 = v3.sub;
      const credits = creditsOf(v);
      const pic = pictureOf(v);
      const powered = pic.t >= 0;
      const LIT_VARS = '--anatomy-top:var(--anatomy-lit-top);--anatomy-shade-0:var(--anatomy-lit-shade);--anatomy-shade-1:var(--anatomy-lit-shade);--anatomy-shade-2:var(--anatomy-lit-shade);--anatomy-shade-3:var(--anatomy-lit-shade);--anatomy-hi:var(--anatomy-lit)';
      const lamp = (html, on) => (on ? `<g style="${LIT_VARS}">${html}</g>` : html);

      // ---------------------------------------------------------------- the upstream build, as items (name, anchor, html, box)
      const items = [];
      const put = (name, ref, html, box, solid = null, vars = null) => items.push({ name, ref, html, box, solid, vars });

      const signed = (poly) => poly.reduce((a, [x, y], i) => { const [x2, y2] = poly[(i + 1) % poly.length]; return a + x * y2 - x2 * y; }, 0);
      const screenOriented = (pts) => (signed(pts) < 0 ? [...pts].reverse() : pts);
      function runsOf(flags, want) {
        const count = flags.length, runs = [];
        const start = flags.findIndex((flag, index) => flag !== flags[(index + count - 1) % count]);
        if (start < 0) return flags[0] === want ? [Array.from({ length: count + 1 }, (_, index) => index % count)] : [];
        let run = null;
        for (let step = 0; step < count; step++) {
          const index = (start + step) % count;
          if (flags[index] === want) { if (!run) run = [index]; run.push((index + 1) % count); } else if (run) { runs.push(run); run = null; }
        }
        if (run) runs.push(run);
        return runs;
      }
      function prismPaths(F, poly, s0, s1) {
        const ring = signed(poly) > 0 ? poly : [...poly].reverse(), n = ring.length;
        const W3 = (s, [x, y]) => onF(F, s, x, y);
        const capNear = dot3(F.a, V) > 0;
        const [nearS, farS] = capNear ? [s1, s0] : [s0, s1];
        const near = ring.map((p) => at(W3(nearS, p))), far = ring.map((p) => at(W3(farS, p)));
        const normals = ring.map(([x0, y0], i) => { const [x1, y1] = ring[(i + 1) % n]; return unit3(add3(mul3(F.u, y1 - y0), mul3(F.v, -(x1 - x0)))); });
        const facing = normals.map((m) => dot3(m, V) > 1e-9);
        const outline = [], crease = [];
        for (const run of runsOf(facing, false)) outline.push(k.pathOf(run.map((i) => near[i])));
        for (const run of runsOf(facing, true)) { crease.push(k.pathOf(run.map((i) => near[i]))); outline.push(k.pathOf(run.map((i) => far[i]))); }
        for (let i = 0; i < n; i++) if (facing[(i + n - 1) % n] !== facing[i]) outline.push(k.pathOf([near[i], far[i]]));
        const parts = [k.pathOf(screenOriented(near), true), k.pathOf(screenOriented(far), true)];
        const buckets = [[], [], [], [], []];
        for (let i = 0; i < n; i++) {
          if (!facing[i]) continue;
          const quad = screenOriented([near[i], near[(i + 1) % n], far[(i + 1) % n], far[i]]);
          parts.push(k.pathOf(quad, true));
          buckets[G.toneOf(normals[i], P)].push(k.pathOf(quad, true));
        }
        buckets[G.toneOf(capNear ? F.a : mul3(F.a, -1), P)].push(k.pathOf(screenOriented(near), true));
        return { fill: parts.join(''), outline: outline.join(''), crease: crease.join(''), top: buckets[4].join(''), shades: buckets.slice(0, 4).map((b) => b.join('')) };
      }
      const XF = G.frameOf([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      const polyBox = (F, poly, s0, s1) => boxOf([s0, s1].flatMap((s) => poly.map(([x, y]) => onF(F, s, x, y))));
      function board(name, poly, x0, x1, style = {}, { extra = '', inner = '', holes = [], ref } = {}) {
        const cy = poly.reduce((a, p) => a + p[0], 0) / poly.length, cz = poly.reduce((a, p) => a + p[1], 0) / poly.length;
        const dots = holes.length ? Dots(holes.map(([y, z]) => at([x0, y, z])), { size: 0.5, tone: 'lo' }) : '';
        put(name, ref || [(x0 + x1) / 2, cy, cz], dots + extra, polyBox(XF, poly, x0, x1), [prismPaths(XF, poly, x0, x1), { tone: 'mid', ...style, inner }]);
      }
      function prism(name, F, poly, s0, s1, style = {}, { extra = '', inner = '', ref } = {}) {
        const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
        put(name, ref || onF(F, (s0 + s1) / 2, cx, cy), extra, polyBox(F, poly, s0, s1), [prismPaths(F, poly, s0, s1), { tone: 'mid', ...style, inner }]);
      }
      const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      function box(name, [x0, y0, z0], [x1, y1, z1], style = {}, { r = 0.4, steps = 2, bevel = 0, extra = '', inner = '', wrap = null } = {}) {
        const plan = { x: x0, y: y0, w: x1 - x0, d: y1 - y0, r };
        const html = S(k.slabOf(plan, z0, z1 - z0, P, steps, bevel), { tone: 'mid', ...style, inner }) + extra;
        put(name, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], wrap ? wrap(html) : html, [x0, y0, z0, x1, y1, z1]);
      }
      function turned(name, F, profile, style = {}, { extra = '', inner = '', smooth: sm, steps, rims, bevel = 0 } = {}) {
        const opts = { bevel, ...(sm !== undefined ? { smooth: sm } : {}), ...(steps ? { steps } : {}), ...(rims ? { rims } : {}) };
        const mid = (profile[0][0] + profile[profile.length - 1][0]) / 2;
        put(name, add3(F.o, mul3(F.a, mid)), extra, ringBox(F, profile), [G.solidOf(profile, F, P, opts), { tone: 'mid', ...style, inner }]);
      }
      const disc = (name, F, s0, s1, r, style = {}, options = {}) => turned(name, F, [[s0, r], [s1, r]], style, options);
      const planeMatrix = (o, ex, ey) => {
        const p0 = at(o), pxv = at(add3(o, ex)), pyv = at(add3(o, ey)), q = (x) => x.toFixed(4);
        return `matrix(${q(pxv[0] - p0[0])} ${q(pxv[1] - p0[1])} ${q(pyv[0] - p0[0])} ${q(pyv[1] - p0[1])} ${p0[0].toFixed(2)} ${p0[1].toFixed(2)})`;
      };
      // cables: filleted at the REST pose so their length and chunk count never change; drawn at this pose
      const ROUTES = {};
      function cable(name, points, r = 0.5, { tone = 'mid', bend = 3, ends = [true, true], shells = [false, false], rings, maxLength = 16, pulse = null } = {}) {
        const route = G.fillet(points, Math.max(bend, r * 2.6), 10, { P: P0, tube: r });
        const total = G.pathLength(route);
        const SHELL = Math.max(1.6, r * 2.4);
        const gaps = [...(shells[0] ? [[0, SHELL]] : []), ...(shells[1] ? [[total - SHELL, total]] : [])];
        ROUTES[name] = { route, total };
        T.tubePieces(route, r, P, { maxLength, spacing: Math.max(0.6, Math.min(1.6, r)), gaps, ...(rings ? { rings } : {}) }).forEach((piece, index) => {
          let hot = '';
          if (pulse) {   // the lit segment of a pulse running along the cable: [a, b] in arc length, a function of the controls
            const lo = Math.max(pulse[0], piece.from), hi = Math.min(pulse[1], piece.to);
            if (hi - lo > 0.05) {
              const seg = T.tubePieces(G.cut(route, lo, hi), r * 1.12, P, { maxLength: 1e9, spacing: Math.max(0.6, Math.min(1.6, r)), caps: false });
              hot = seg.map((q) => `<path style="fill:var(--anatomy-lit);stroke:var(--anatomy-lit);stroke-width:.3" d="${q.body}"/>`).join('');
            }
          }
          put(`${name}:${index}`, piece.mid, T.tubeSvg(piece, { tone }) + hot, boxOf(piece.points, r));
        });
        [0, 1].forEach((index) => {
          const end = index ? route[route.length - 1] : route[0];
          if (shells[index]) {
            const tangent = G.tangentAlong(route, index ? total : 0);
            const F = G.frameAlong(end, tangent);
            const [s0, s1] = index ? [-SHELL, 0] : [0, SHELL];
            put(`${name}.shell${index}`, add3(end, mul3(tangent, (s0 + s1) / 2)), S(G.disc(s0, s1, r * 1.9, F, P, { steps: 20, bevel: 0.2 }), { tone: 'mid' }), ringBox(F, [[s0, r * 1.9], [s1, r * 1.9]]));
          } else if (ends[index]) {
            const size = Math.max(0.5, r * KS * 0.9);
            put(`${name}.end${index}`, end, Dots([at(end)], { size, tone: 'hi' }), boxOf([end], r));
          }
        });
        return route;
      }

      // ---- levelers
      const TRAY = { x: -74, y: 188 }, STACK = 7, COIN_STEP = 0.42, stackTop = (i) => 1.6 + i * COIN_STEP;
      for (const [x, y] of byDepth0([[-54, 12], [54, 12], [-54, 144], [54, 144]])) {
        const F = G.frameOf([x, y, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
        put('leveler', [x, y, 2], S(G.disc(0, 1.2, 3.4, F, P, { steps: 32 }), { tone: 'lo' }) + S(G.disc(1.2, 2.4, 2.4, F, P, { steps: 6 }), { tone: 'mid' }) + S(G.disc(2.4, 4, 1, F, P, { steps: 16 }), { tone: 'mid' }), [x - 3.4, y - 3.4, 0, x + 3.4, y + 3.4, 4]);
      }
      // ---- carcass
      const BEZEL_T = [110, 306], BEZEL_B = [136, 195];
      const WALL = [[0, 4], [156, 4], [156, 168], [178, 170], [178, 184], BEZEL_B, BEZEL_T, [126, 314], [126, 358], [0, 358]];
      const bd = unit3([0, BEZEL_B[0] - BEZEL_T[0], BEZEL_B[1] - BEZEL_T[1]]);
      const NB = [0, -bd[2], bd[1]];
      const C3 = [0, (BEZEL_T[0] + BEZEL_B[0]) / 2, (BEZEL_T[1] + BEZEL_B[1]) / 2];
      const CPD = unit3([0, 178 - 136, 184 - 195]);
      const CPN = [0, -CPD[2], CPD[1]];
      const cpTop = (y) => 195 + ((y - 136) * (184 - 195)) / (178 - 136);
      {
        const wallPaths = prismPaths(XF, WALL, XI, XW);
        const ringW = signed(WALL) > 0 ? WALL : [...WALL].reverse();
        const tFacing = ringW.map(([y0, z0], i) => { const [y1, z1] = ringW[(i + 1) % ringW.length]; return dot3(unit3([0, z1 - z0, -(y1 - y0)]), V) > 1e-9; });
        const bead = runsOf(tFacing, true).map((run) => path3(run.map((i) => [62, ...ringW[i]]))).join('');
        put('wall', [XW, 80, 180], '', [XI, 0, 4, XW, 178, 358], [wallPaths, { tone: 'mid', inner: Ln(bead, { tone: 'lo' }) }]);
      }
      box('cleat.floor', [56, 8, 8], [60, 148, 12], { tone: 'lo' });
      box('cleat.back', [56, 4, 12], [60, 8, 350], { tone: 'lo' });
      box('cleat.top', [56, 8, 350], [60, 122, 354], { tone: 'lo' });
      box('cleat.front', [56, 148, 12], [60, 152, 164], { tone: 'lo' });
      board('floor', [[4, 4], [152, 4], [152, 8], [4, 8]], -XI, XI, { tone: 'lo' }, { holes: [[24, 6], [130, 6]] });
      board('back', [[0, 4], [4, 4], [4, 354], [0, 354]], -XI, XI, {}, { holes: [[2, 40], [2, 180], [2, 320]] });
      board('top', [[0, 354], [126, 354], [126, 358], [0, 358]], -XI, XI, {}, { holes: [[30, 356], [100, 356]], extra: Ln(Array.from({ length: 9 }, (_, i) => k.planOutline({ x: -36 + i * 8, y: 14, w: 3, d: 30, r: 1.5 }, 358, P, 3)).join(''), { tone: 'faint' }) });
      board('front', [[152, 4], [156, 4], [156, 168], [152, 168]], -XI, XI, {}, { holes: [[154, 20], [154, 150]] });
      box('kick', [-XI, 156, 6], [XI, 156.8, 24], { tone: 'lo' }, { r: 0.3, extra: Dots([-54, -18, 18, 54].flatMap((x) => [at([x, 156.8, 9]), at([x, 156.8, 21])]), { size: 0.45, tone: 'hi' }) });
      board('marquee.shelf', [[98, 318], [126, 318], [126, 322], [98, 322]], -XI, XI, { tone: 'lo' });
      board('speaker.board', [[110, 306], [126, 314], [124.2, 317.6], [108.2, 309.6]], -XI, XI);
      board('cp.top', [[136, 195], [178, 184], [177.24, 181.1], [135.24, 192.1]], -XI, XI, { tone: 'mid' }, { holes: [[157, 188]] });
      board('cp.front', [[174, 170], [178, 170], [178, 180.89], [174, 181.94]], -XI, XI);
      board('cp.bottom', [[152, 168], [174, 170], [174, 174], [152, 172]], -XI, XI, { tone: 'lo' });
      // marquee: the lamp strikes with the cabinet's clock
      const mOn = marqueeLevel(pic.t) > 0.5;
      {
        const m = planeMatrix([0, 125.02, 338], [1, 0, 0], [0, 0, -1]), sc = 1.7, w = (7 * 8 - 3) * sc;
        const art = `<g transform="${m}"><path style="fill:${mOn ? 'var(--anatomy-lit)' : 'var(--anatomy-shade-3)'}" d="${text('ANATOMY', -w / 2, -6, sc)}"/><rect style="fill:none;stroke:var(--anatomy-lo);stroke-width:.5px" x="-56" y="-13.6" width="112" height="27.2" rx="2"/></g>`;
        const poly = [[123, 322], [125, 322], [125, 354], [123, 354]];
        put('marquee.plexi', [0, 124, 338], art, polyBox(XF, poly, -XI, XI), [prismPaths(XF, poly, -XI, XI), { tone: 'faint' }], mOn ? '--anatomy-shade-0:var(--anatomy-lit-shade);--anatomy-shade-1:var(--anatomy-lit-shade);--anatomy-shade-2:var(--anatomy-lit-shade);--anatomy-shade-3:var(--anatomy-lit-shade);--anatomy-top:var(--anatomy-lit-shade)' : null);
      }
      {
        const TUBE_F = G.frameOf([-46, 110, 338], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
        turned('marquee.tube', TUBE_F, [[0, 3.6], [92, 3.6]], { tone: 'hi' }, { inner: Ln(G.arcOf(TUBE_F, 4, 3.6, P) + G.arcOf(TUBE_F, 88, 3.6, P), { tone: 'faint' }) });
        if (mOn) items[items.length - 1].vars = '--anatomy-top:var(--anatomy-lit-top);--anatomy-shade-0:var(--anatomy-lit-top);--anatomy-shade-1:var(--anatomy-lit-top);--anatomy-shade-2:var(--anatomy-lit-top);--anatomy-shade-3:var(--anatomy-lit-top);--anatomy-hi:var(--anatomy-lit)';
      }
      box('marquee.socket', [-51, 106, 333], [-46, 114, 342], { tone: 'mid' });
      box('marquee.socket', [46, 106, 333], [51, 114, 342], { tone: 'mid' });
      box('marquee.bracket', [-51, 106, 342], [-49, 114, 354], { tone: 'lo' });
      box('marquee.bracket', [49, 106, 342], [51, 114, 354], { tone: 'lo' });
      box('marquee.ballast', [8, 99, 322], [40, 105, 327], { tone: 'mid' }, { inner: Ln(k.sideSeam({ x: 8, y: 99, w: 32, d: 6, r: 0.4 }, 324.5, P, 2), { tone: 'faint' }), extra: Dots([at([10, 105, 327]), at([38, 105, 327])], { size: 0.45 }) });
      turned('marquee.starter', G.frameOf([44, 103, 322], [0, 0, 1], [1, 0, 0], [0, 1, 0]), [[0, 1.8], [5, 1.8], [5.6, 1.3, 1], [6, 0.6, 1]], { tone: 'mid' });
      const SPK_N = unit3([0, -8, 16]), SPK_C = [22, 115, 313.0], SPK_F = G.frameAlong(SPK_C, SPK_N);
      turned('speaker.basket', SPK_F, [[0, 5.6], [0.8, 5.6], [0.8, 4.8], [2.4, 2.8, 1], [2.8, 2.4]], { tone: 'mid' });
      disc('speaker.magnet', SPK_F, 2.8, 3.8, 2.6, { tone: 'lo' });

      // ---- monitor: the CRT on its side behind the tilted glass
      const MON_A = mul3(NB, -1);
      const CF = add3(C3, mul3(NB, -5));
      const MON = G.frameOf(CF, MON_A, [1, 0, 0], bd);
      const monPoint = (u, w, s) => add3(add3(add3(CF, mul3([1, 0, 0], u)), mul3(bd, w)), mul3(MON_A, s));
      const funnel = (s) => 3 + 31 * Math.pow(Math.max(0, (64 - s) / 55), 1.4);
      const funnelSlope = (s) => (-31 * 1.4 * Math.pow(Math.max(1e-6, (64 - s) / 55), 0.4)) / 55;
      prism('crt.face', MON, rect(-34, 34, -42, 42), 0, 3, { tone: 'hi' });
      prism('crt.band', MON, [[-35, -43], [35, -43], [35, 43], [-35, 43]], 3, 9, { tone: 'mid' });
      for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        prism('crt.ear', MON, [[su * 35, sv * 37], [su * 41, sv * 37], [su * 41, sv * 43], [su * 35, sv * 43]], 5, 6, { tone: 'mid' }, { extra: Dots([at(monPoint(su * 38.6, sv * 40, 5))], { size: 0.5, tone: 'hi' }) });
      }
      {
        const FUNNEL = G.bandsOf([[9, funnel(9)], [62, funnel(62)]], [48], MON, P, { radius: funnel, slope: funnelSlope, rows: 6 });
        const sides = FUNNEL.sidesOf(9, 48, { ends: false });
        put('crt.funnel', add3(CF, mul3(MON_A, 26)), S(FUNNEL.bands[0].paths, { tone: 'hi' }) + Ln(sides.d, { tone: 'hi' }), ringBox(MON, [[9, funnel(9)], [48, funnel(48)]]));
      }
      turned('crt.yoke', MON, [[48, 15.5], [52, 15.5], [60, 11, 1], [64, 8]], { tone: 'mid' }, { inner: Ln(G.arcOf(MON, 52, 15.5, P), { tone: 'faint' }) });
      for (const [s0, s1] of [[64, 69], [70.4, 72.4], [73.8, 88.4]]) disc('crt.neck', MON, s0, s1, 3, { tone: 'hi' });
      disc('crt.ring', MON, 69, 70.4, 4.2, { tone: 'mid' });
      disc('crt.ring', MON, 72.4, 73.8, 4.2, { tone: 'mid' });
      prism('crt.neckboard', MON, rect(-7, 7, -7, 7), 90, 91, { tone: 'mid' });
      disc('crt.socket', MON, 88.4, 90, 4.4, { tone: 'lo' });
      const ANODE_ANGLE = -2.35;
      const anodeAt = G.pointOf(MON, 30, funnel(30), ANODE_ANGLE);
      const anodeN = unit3(sub3(G.radialOf(MON, ANODE_ANGLE), mul3(MON.a, funnelSlope(30))));
      turned('crt.anode', G.frameAlong(add3(anodeAt, mul3(anodeN, -0.4)), anodeN), [[0, 3.6], [0.8, 3.4, 1], [1.8, 2.4, 1], [2.4, 1.2, 1], [2.6, 0.6]], { tone: 'lo' });
      for (const su of [-1, 1]) prism('mon.angle', MON, [[su * 41, -46], [su * 44, -46], [su * 44, 46], [su * 41, 46]], 4, 8, { tone: 'mid' });
      for (const su of [-1, 1]) prism('mon.rail', MON, [[su * 36, 46], [su * 44, 46], [su * 44, 48], [su * 36, 48]], 4, 66, { tone: 'mid' }, { extra: Dots([at(monPoint(su * 40, 46, 20)), at(monPoint(su * 40, 46, 50))], { size: 0.45 }) });
      prism('mon.crossbar', MON, [[-36, 46], [36, 46], [36, 48], [-36, 48]], 62, 66, { tone: 'mid' });
      prism('mon.shelf', MON, [[-XI, 48], [XI, 48], [XI, 52], [-XI, 52]], -2, 70, { tone: 'lo' });
      prism('mon.cleat', MON, [[56, 52], [XI, 52], [XI, 56], [56, 56]], 2, 66, { tone: 'lo' });
      board('mon.post', [[130, 174], [134, 174], [134, 194.6], [130, 195.6]], -XI, XI, { tone: 'lo' });
      const CH = G.frameOf(monPoint(-44, 0, 0), [-1, 0, 0], MON_A, bd);
      const chPoint = (s, w, out = 0) => add3(add3(add3(monPoint(-44, 0, 0), mul3(MON_A, s)), mul3(bd, w)), [-out, 0, 0]);
      prism('chassis.board', CH, [[22, 14], [64, 14], [64, 46], [22, 46]], 0, 1, { tone: 'lo' });
      prism('chassis.flyback', CH, [[46, 18], [56, 18], [56, 29], [46, 29]], 1, 7, { tone: 'mid' });
      disc('chassis.flyback.coil', G.frameAlong(chPoint(51, 23.5, 7), [-1, 0, 0]), 0, 2.6, 4, { tone: 'hi' });
      for (const [s, w] of [[48, 31], [53, 31]]) disc('chassis.pot', G.frameAlong(chPoint(s, w, 1), [-1, 0, 0]), 0, 1.6, 1.1, { tone: 'mid' }, { extra: Ln(k.pathOf([at(chPoint(s - 0.8, w, 2.7)), at(chPoint(s + 0.8, w, 2.7))]), { tone: 'hi' }) });
      prism('chassis.heatsink', CH, [[26, 17], [38, 17], [38, 27], [26, 27]], 1, 6, { tone: 'mid' }, { extra: Ln([28, 30, 32, 34, 36].map((s) => k.pathOf([at(chPoint(s, 17, 6)), at(chPoint(s, 27, 6))])).join(''), { tone: 'lo' }) });
      for (const [s, w, r, h] of [[30, 34, 1.8, 5], [35, 38, 1.4, 4], [47, 40, 1.6, 4.4], [42, 42, 1.2, 3.4]]) disc('chassis.cap', G.frameAlong(chPoint(s, w, 1), [-1, 0, 0]), 0, h, r, { tone: 'hi' });
      prism('chassis.plug.video', CH, [[56, 36], [62, 36], [62, 42], [56, 42]], 1, 3, { tone: 'mid' });
      prism('chassis.plug.neck', CH, [[57, 18], [62, 18], [62, 23], [57, 23]], 1, 3, { tone: 'mid' });

      // ---- control panel: joystick and buttons
      const JOY = { x: -49, y: 160 };
      const J_O = [JOY.x, JOY.y, cpTop(JOY.y)];
      const CPF = (o) => G.frameOf(o, CPN, [1, 0, 0], CPD);
      const cpPoint = (x, y, s = 0) => add3([x, y, cpTop(y)], mul3(CPN, s));
      const SWITCHES = [
        { id: 'left', c: add3(cpPoint(JOY.x - 4.6, JOY.y), mul3(CPN, -10.4)), out: [-1, 0, 0] },
        { id: 'right', c: add3(cpPoint(JOY.x + 4.6, JOY.y), mul3(CPN, -10.4)), out: [1, 0, 0] },
        { id: 'up', c: add3(add3(cpPoint(JOY.x, JOY.y), mul3(CPD, -4.6)), mul3(CPN, -10.4)), out: mul3(CPD, -1) },
        { id: 'down', c: add3(add3(cpPoint(JOY.x, JOY.y), mul3(CPD, 4.6)), mul3(CPN, -10.4)), out: CPD },
      ];
      const UP = CPN, ALONG = CPD, PIV_S = -4;
      const pivot = add3(J_O, mul3(UP, PIV_S));
      // the stick: one frame along its axis, turned about the pivot (free axis: along the panel's slope) by the tilt
      const tx = Math.max(-1, Math.min(1, v.stick || 0)) * TILT;
      const SF = f.turn(G.frameOf(pivot, UP, [1, 0, 0], ALONG), ALONG, tx, pivot);
      const closed = SWITCHES.filter((sw) => (sw.id === 'left' && tx > CLOSE) || (sw.id === 'right' && tx < -CLOSE)).map((sw) => sw.id);
      const depthV = (p) => dot3(p, V);
      const JF = CPF(J_O);
      prism('stick.plate', JF, rect(-9, 9, -9, 9), -3.6, -3, { tone: 'mid' }, { ref: add3(J_O, mul3(CPN, -3.3)) });
      for (const sw of SWITCHES) {
        const side = cross3(CPN, sw.out);
        prism('stick.bracket', G.frameOf(add3(sw.c, mul3(sw.out, 0.65)), CPN, sw.out, side), [[0, -2.2], [0.5, -2.2], [0.5, 2.2], [0, 2.2]], -1, 6.8, { tone: 'lo' });
      }
      disc('stick.bushing', JF, -5.2, -3.6, 2.2, { tone: 'lo' });
      {
        const a = SF.a, parts = [];
        parts.push({ d: depthV(add3(pivot, mul3(a, -5))), svg: S(G.disc(-9.4, -0.6, 0.85, SF, P, { steps: 16 }), { tone: 'mid' }) });
        parts.push({ d: depthV(add3(pivot, mul3(a, -6.6))) + 0.01, svg: S(G.disc(-8.6, -4.6, 2.4, SF, P, { steps: 32, bevel: 0.3 }), { tone: 'hi' }) + Ln(G.arcOf(SF, -6.6, 2.4, P), { tone: 'faint' }) });
        parts.push({ d: depthV(add3(pivot, mul3(a, -9.6))), svg: S(G.disc(-10, -9.4, 1.5, SF, P, { steps: 20 }), { tone: 'lo' }) });
        for (const sw of SWITCHES) {
          const on = closed.includes(sw.id), side = cross3(UP, sw.out);
          const bodyF = G.frameOf(sw.c, UP, sw.out, side);
          const bx = S(G.prismOf(bodyF, [[-0.65, -2], [0.65, -2], [0.65, 2], [-0.65, 2]], -1, 1, P), { tone: 'mid' });
          const lever0 = add3(sw.c, add3(mul3(sw.out, -0.65), mul3(side, 1.6)));
          const tip = add3(sw.c, add3(mul3(sw.out, on ? -0.85 : -1.45), mul3(side, -1.2)));
          const lever = Ln(k.pathOf([at(lever0), at(tip)]), { tone: on ? 'lit' : 'hi' });
          const tabs = [-1.1, 0, 1.1].map((o) => S(G.prismOf(G.frameOf(add3(sw.c, add3(mul3(UP, -1), mul3(side, o))), UP, sw.out, side), [[-0.3, -0.35], [0.3, -0.35], [0.3, 0.35], [-0.3, 0.35]], -1, 0, P), { tone: 'lo' })).join('');
          parts.push({ d: depthV(sw.c), svg: lamp(tabs + bx + lever, on) });
        }
        parts.sort((p, q) => p.d - q.d);
        put('stick.lower', add3(J_O, mul3(CPN, -9)), parts.map((p) => p.svg).join(''), boxOf([add3(J_O, mul3(CPN, -15)), ...SWITCHES.map((sw) => sw.c)], 2.6));
      }
      const boltHeads = [[-7, -7], [7, -7], [-7, 7], [7, 7]].map(([u, w]) => add3(add3(J_O, mul3([1, 0, 0], u)), mul3(CPD, w)));
      put('stick.bolts', J_O, Dots(boltHeads.map(at), { size: 0.55, tone: 'mid' }), boxOf(boltHeads, 0.4));
      {
        const a = SF.a, t = -PIV_S / dot3(a, UP);
        const cross = add3(pivot, mul3(a, t));
        const Wf = G.frameOf(cross, UP, [1, 0, 0], ALONG);
        const washer = S(G.disc(0, 0.4, 4.4, Wf, P, { steps: 40 }), { tone: 'mid' }) + Ln(G.circleOf(Wf, 0.4, 1.3, P, 20), { tone: 'faint' });
        const shaft = S(G.disc(t + 0.4, t + 8.95, 0.85, SF, P, { steps: 16 }), { tone: 'mid' });
        const ballAt = add3(pivot, mul3(a, t + 12.4));
        const ball = S(G.sphereOf(ballAt, 3.5, P, { steps: 40 }), { tone: 'hi', lit: true });
        put('stick.upper', add3(J_O, mul3(CPN, 8)), washer + shaft + ball, boxOf([cross, ballAt], 4.4));
      }
      const BUTTONS = [{ id: 'fire', x: -18, y: 158, lamp: false }, { id: 'jump', x: -6, y: 162, lamp: false }, { id: 'p1', x: 18, y: 146, lamp: true }, { id: 'p2', x: 32, y: 146, lamp: true }];
      for (const b of BUTTONS) {
        const o = cpPoint(b.x, b.y), F = CPF(o), r = b.lamp ? 2.2 : 2.6;
        put(`button.${b.id}.bezel`, o, S(G.disc(0, 0.7, r + 1, F, P, { steps: 36 }), { tone: 'mid' }), ringBox(F, [[0, r + 1], [0.7, r + 1]]));
        // P1 START blinks with the attract mode's prompt once there is a credit
        const blink = pic.mode === 'attract' && credits > 0 && Math.floor((pic.t - ATTRACT_AT - 0.08) / 0.5) % 2 === 0;
        const on = b.lamp && powered && (b.id === 'p1' ? blink : false);
        put(`button.${b.id}`, add3(o, mul3(CPN, 1.5)), lamp(S(G.disc(0.7, 2.2, r, F, P, { steps: 32 }), { tone: 'hi' }) + Ln(G.circleOf(F, 2.2, r * 0.68, P, 24), { tone: 'lo' }), on), ringBox(F, [[0.7, r], [2.2, r]]));
        disc(`button.${b.id}.housing`, F, -8, -4.6, 2.3, { tone: 'mid' });
        disc(`button.${b.id}.nut`, F, -4.6, -3, 3.6, { tone: 'lo' }, { steps: 6 });
        prism(`button.${b.id}.switch`, G.frameOf(add3(o, mul3(CPN, -8)), CPN, [1, 0, 0], CPD), rect(-2, 2, -1.3, 1.3), -4.2, 0, { tone: 'mid' });
      }

      // ---- coin door and mechs
      const DOOR = { x0: -57, x1: -3, z0: 38, z1: 120 }, DOOR_CX = (DOOR.x0 + DOOR.x1) / 2;
      box('door.frame', [DOOR.x0, FY, DOOR.z0], [DOOR.x1, FY + 1.4, DOOR.z1], { tone: 'lo' }, { r: 1.2, steps: 3 });
      box('door.plate', [DOOR.x0 + 2, FY + 1.4, DOOR.z0 + 2], [DOOR.x1 - 2, FY + 2.4, DOOR.z1 - 2], { tone: 'mid' }, { r: 1, steps: 3, bevel: 0.4 });
      const SLOT_STYLE = 'fill:var(--anatomy-shade-0);stroke:var(--anatomy-lo);stroke-width:.5px';
      for (const cx of ENTRIES) {
        const front = FY + 3.8;
        box('door.entry', [cx - 8, FY + 2.4, 88], [cx + 8, front, 114], { tone: 'mid' }, { r: 1.2, steps: 3, bevel: 0.3 });
        const slot = [[cx - 0.5, SLOT_Z[0]], [cx + 0.5, SLOT_Z[0]], [cx + 0.5, SLOT_Z[1]], [cx - 0.5, SLOT_Z[1]]];
        const rej = lamp(S(k.slabOf({ x: cx - 5, y: front, w: 10, d: 1.2, r: 0.6 }, 90, 8, P, 2, 0.3), { tone: 'hi' }), powered);
        put('door.slot', [cx, front + 0.1, 104], `<path style="${SLOT_STYLE}" d="${path3(slot.map(([x, z]) => [x, front + 0.02, z]), true)}"/>` + rej, [cx - 5, front, 90, cx + 5, front + 1.2, 108]);
      }
      disc('door.lock', G.frameAlong([DOOR_CX, FY + 2.4, 72], [0, 1, 0]), 0, 1.6, 2.4, { tone: 'hi' }, { extra: Ln(path3([[DOOR_CX, FY + 4.02, 70.8], [DOOR_CX, FY + 4.02, 73.2]]), { tone: 'lo', free: true }) });
      box('door.return', [DOOR_CX - 9, FY + 2.4, 46], [DOOR_CX + 9, FY + 4.4, 60], { tone: 'mid' }, { r: 1.4, steps: 3 });
      put('door.return.mouth', [DOOR_CX, FY + 4.5, 52], `<path style="${SLOT_STYLE}" d="${path3([[DOOR_CX - 6, FY + 4.42, 49], [DOOR_CX + 6, FY + 4.42, 49], [DOOR_CX + 6, FY + 4.42, 55], [DOOR_CX - 6, FY + 4.42, 55]], true)}"/>`, [DOOR_CX - 6, FY + 4.4, 49, DOOR_CX + 6, FY + 4.5, 55]);
      for (const z of [48, 110]) disc('door.hinge', G.frameAlong([DOOR.x1 + 0.9, FY + 0.9, z], [0, 0, 1]), -3, 3, 0.9, { tone: 'mid' });
      box('door.price', [DOOR_CX - 6, FY + 2.4, 80], [DOOR_CX + 6, FY + 2.9, 85], { tone: 'lo' }, { extra: Ln(path3([[DOOR_CX - 4, FY + 2.92, 82.5], [DOOR_CX + 2, FY + 2.92, 82.5]]), { tone: 'lo', free: true }) });
      box('door.back', [DOOR.x0, 150, DOOR.z0], [DOOR.x1, 152, DOOR.z1], { tone: 'lo' });
      for (const cx of ENTRIES) {
        const m = MECH(cx), side = m.x0;
        const extra = Ln(path3([[side, m.y0 + 2, m.z0 + 4], [side, m.y1 - 2, m.z0 + 4], [side, m.y1 - 2, m.z1 - 4], [side, m.y0 + 2, m.z1 - 4]], true), { tone: 'faint' })
          + Dots([at([side, m.y0 + 2.4, m.z1 - 2.4]), at([side, m.y1 - 2.4, m.z1 - 2.4]), at([side, m.y0 + 2.4, m.z0 + 2.4]), at([side, m.y1 - 2.4, m.z0 + 2.4])], { size: 0.45 });
        box('mech', [m.x0, m.y0, m.z0], [m.x1, m.y1, m.z1], { tone: 'mid' }, { r: 0.6, steps: 2, bevel: 0.4, extra });
        disc('mech.magnet', G.frameAlong([side, 145.5, 96], [-1, 0, 0]), 0, 1.4, 2.4, { tone: 'hi' });
        disc('mech.pivot', G.frameAlong([side, 146, 89], [-1, 0, 0]), 0, 0.8, 0.9, { tone: 'lo' });
        box('mech.lever', [cx - 1, 141.5, 106], [cx + 1, 150, 107.6], { tone: 'lo' });
        disc('door.socket', G.frameAlong([cx, 150, 112], [0, -1, 0]), 0, 3.4, 1.6, { tone: 'mid' });
      }
      // ---- chute, coin switch, cash box, meter
      const CH_T = 0.8, cs = Math.cos(30 * D2R), sn = Math.sin(30 * D2R);
      board('chute.floor', [[CHUTE.y0, chuteZ(CHUTE.y0)], [CHUTE.y1, chuteZ(CHUTE.y1)], [CHUTE.y1 + CH_T * sn, chuteZ(CHUTE.y1) - CH_T * cs], [CHUTE.y0 + CH_T * sn, chuteZ(CHUTE.y0) - CH_T * cs]], CHUTE.x0, CHUTE.x1, { tone: 'mid' });
      const wallOf = (h) => [[CHUTE.y0, chuteZ(CHUTE.y0)], [CHUTE.y0, chuteZ(CHUTE.y0) + h], [CHUTE.y1, chuteZ(CHUTE.y1) + h], [CHUTE.y1, chuteZ(CHUTE.y1)]];
      board('chute.far', wallOf(6), CHUTE.x1, CHUTE.x1 + 0.7, { tone: 'mid' });
      board('chute.lip', wallOf(1.2), CHUTE.x0 - 0.7, CHUTE.x0, { tone: 'hi' });
      box('chute.tab', [CHUTE.x0 + 2, CHUTE.y0, chuteZ(CHUTE.y0) - 2.6], [CHUTE.x1 - 2, 150, chuteZ(CHUTE.y0) - CH_T * cs], { tone: 'lo' });
      for (const x of [CHUTE.x0 + 1, CHUTE.x1 - 3]) box('chute.leg', [x, 109, 8], [x + 1.4, 111, chuteZ(109 - CH_T * sn) - CH_T * cs], { tone: 'lo' });
      box('coin.switch', [SWITCH.x0, SWITCH.y0, SWITCH.z0], [SWITCH.x1, SWITCH.y1, SWITCH.z1], { tone: 'mid' }, { extra: Dots([at([SWITCH.x0, SW_Y - 1.4, SWITCH.z0 + 1]), at([SWITCH.x0, SW_Y + 1.4, SWITCH.z1 - 1])], { size: 0.4 }) });
      box('coin.switch.bracket', [SWITCH.x1, SW_Y - 2.2, SWITCH.z0], [CHUTE.x0 - 0.7, SW_Y + 2.2, SWITCH.z0 + 1], { tone: 'lo' });
      const TH = 0.7;
      box('cash.floor', [BOX.x0, BOX.y0, BOX.z0], [BOX.x1, BOX.y1, BOX.z0 + TH], { tone: 'lo' });
      box('cash.back', [BOX.x0, BOX.y0, BOX.z0 + TH], [BOX.x1, BOX.y0 + TH, BOX.z1], { tone: 'mid' });
      box('cash.far', [BOX.x1 - TH, BOX.y0 + TH, BOX.z0 + TH], [BOX.x1, BOX.y1, BOX.z1], { tone: 'mid' });
      box('cash.near', [BOX.x0, BOX.y0 + TH, BOX.z0 + TH], [BOX.x0 + TH, BOX.y1, BOX.z1], { tone: 'mid' });
      box('cash.front', [BOX.x0 + TH, BOX.y1 - TH, BOX.z0 + TH], [BOX.x1 - TH, BOX.y1, BOX.z1], { tone: 'mid' });
      box('cash.handle', [BOX.x0 - 1.6, 78, 22], [BOX.x0, 88, 24], { tone: 'hi' });
      const METER = { x0: -58, x1: -52, y0: 108, y1: 118, z0: 12, z1: 20 };
      box('meter.foot', [-58, 106, 8], [-50, 120, 12], { tone: 'lo' });
      box('meter', [METER.x0, METER.y0, METER.z0], [METER.x1, METER.y1, METER.z1], { tone: 'mid' }, { r: 0.6 });
      {
        const m = planeMatrix([METER.x0 - 0.02, 109.6, 18.4], [0, 1, 0], [0, 0, -1]);
        const digits = String(METER0 + credits).padStart(6, '0');
        put('meter.face', [METER.x0, 113, 16], `<g transform="${m}"><rect style="fill:var(--anatomy-shade-0);stroke:var(--anatomy-lo);stroke-width:.4px" x="0" y="0" width="6.8" height="4.8" rx="0.4"/><text style="fill:var(--anatomy-hi);font-family:var(--anatomy-mono)" x="0.35" y="3.55" font-size="3" textLength="6.1" lengthAdjust="spacingAndGlyphs">${digits}</text></g>`, [METER.x0 - 0.05, 109.6, 13.6, METER.x0, 116.4, 18.4]);
      }
      // ---- game board on the back wall
      const PCB = { y: 8, x0: -50, x1: 10, z0: 116, z1: 170 };
      const px = (x) => PCB.x0 + x, pz = (z) => PCB.z0 + z, FACE_Y = PCB.y;
      const BF = G.frameOf([0, FACE_Y, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
      for (const [x, z] of [[3, 3], [57, 3], [3, 51], [57, 51]]) disc('pcb.standoff', G.frameAlong([px(x), 4, pz(z)], [0, 1, 0]), 0, 3.2, 1, { tone: 'lo' });
      box('pcb.board', [PCB.x0, FACE_Y - 0.8, PCB.z0], [PCB.x1, FACE_Y, PCB.z1], { tone: 'lo' }, { r: 0.6 });
      const chip = (name, x, z, len, wid, tall = 1.2) => {
        const y1 = FACE_Y + tall, pins = [];
        for (let i = 0.6; i < len - 0.3; i += 1.27) pins.push(at([px(x + i), FACE_Y, pz(z) - 0.25]), at([px(x + i), FACE_Y, pz(z + wid) + 0.25]));
        box(name, [px(x), FACE_Y, pz(z)], [px(x + len), y1, pz(z + wid)], { tone: 'hi' }, { r: 0.15, steps: 1, extra: Dots(pins, { size: 0.22, tone: 'lo' }) + Dots([at([px(x + 0.8), y1, pz(z + wid / 2)])], { size: 0.35, tone: 'lo' }) });
      };
      chip('pcb.cpu', 4, 40, 10.4, 3);
      for (let i = 0; i < 4; i++) chip('pcb.rom', 18 + i * 8.6, 45, 7.2, 3);
      for (let i = 0; i < 3; i++) chip('pcb.ram', 4 + i * 6, 33, 4.6, 1.6);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) chip('pcb.logic', 24 + c * 5.6, 12 + r * 7.4, 4, 1.6);
      chip('pcb.sound', 4, 22, 5.4, 3);
      chip('pcb.video', 4, 12, 7.2, 3, 1.6);
      box('pcb.crystal', [px(17), FACE_Y, pz(41)], [px(20), FACE_Y + 1.4, pz(42.6)], { tone: 'hi' }, { r: 0.6, steps: 3 });
      box('pcb.dips', [px(16), FACE_Y, pz(33)], [px(24), FACE_Y + 0.8, pz(35)], { tone: 'mid' }, { extra: Dots(Array.from({ length: 8 }, (_, i) => at([px(16.5 + i), FACE_Y + 0.8, pz(34)])), { size: 0.25, tone: 'hi' }) });
      prism('pcb.heatsink', BF, rect(px(4), px(12), pz(3), pz(8)), 0, 4.2, { tone: 'mid' }, { extra: Ln([5.6, 7.2, 8.8, 10.4].map((x) => path3([[px(x), FACE_Y + 4.2, pz(3)], [px(x), FACE_Y + 4.2, pz(8)]])).join(''), { tone: 'lo' }) });
      for (const [x, z, r, h] of [[50, 37.4, 1.6, 3.6], [56, 37.4, 1.2, 2.8], [16, 26, 1, 2.4], [18, 16, 1, 2.4]]) disc('pcb.cap', G.frameAlong([px(x), FACE_Y, pz(z)], [0, 1, 0]), 0, h, r, { tone: 'hi' });
      const LED = (p, size, on) => `<g style="opacity:${on ? 1 : 0.18}${on ? ';--anatomy-dot:var(--anatomy-lit)' : ''}">${Dots([at(p)], { size, tone: 'hi' })}</g>`;
      put('pcb.led', [px(54), FACE_Y + 0.4, pz(48)], LED([px(54), FACE_Y + 0.4, pz(48)], 0.9, powered), boxOf([[px(54), FACE_Y + 0.4, pz(48)]], 0.6));
      {
        const traces = [], pads = [];
        const lane = (x0, z0, x1, z1, via) => {
          const pts = via ? [[x0, z0], [via, z0], [via, z1], [x1, z1]] : [[x0, z0], [x1, z0], [x1, z1]];
          traces.push(path3(pts.map(([x, z]) => [px(x), FACE_Y + 0.02, pz(z)])));
          pads.push(at([px(x0), FACE_Y + 0.02, pz(z0)]), at([px(x1), FACE_Y + 0.02, pz(z1)]));
        };
        lane(15, 41.4, 18, 39, 16.6); lane(26.6, 45, 29, 37); lane(35.2, 45, 37.6, 37); lane(9, 39, 9, 35); lane(15, 34.6, 24, 27.6, 20);
        lane(9.6, 25, 24, 23.2, 16); lane(11.4, 15, 24, 11.4, 14); lane(34, 9.4, 44, 4, 39); lane(50, 18, 54, 26);
        traces.push(path3([[px(58), FACE_Y + 0.02, pz(2)], [px(58), FACE_Y + 0.02, pz(52)]]));
        pads.push(at([px(58), FACE_Y + 0.02, pz(2)]), at([px(58), FACE_Y + 0.02, pz(52)]));
        put('pcb.traces', [px(30), FACE_Y + 0.05, pz(27)], Ln(traces.join(''), { tone: 'faint' }) + Dots(pads, { size: 0.3, tone: 'lo' }), [PCB.x0, FACE_Y, PCB.z0, PCB.x1, FACE_Y + 0.05, PCB.z1]);
      }
      const EDGE = { x0: PCB.x1, x1: PCB.x1 + 4.6, y0: 4.6, y1: 11, z0: 124, z1: 162 };
      box('pcb.edge', [EDGE.x0, EDGE.y0, EDGE.z0], [EDGE.x1, EDGE.y1, EDGE.z1], { tone: 'mid' }, { r: 0.5, extra: Ln(path3([[EDGE.x0 + 1, EDGE.y1, EDGE.z0], [EDGE.x0 + 1, EDGE.y1, EDGE.z1]]), { tone: 'lo' }) });
      const plugAt = (z) => [EDGE.x1, 7.8, z];
      box('pcb.vplug', [px(6), 5.4, PCB.z1], [px(12), 10.4, PCB.z1 + 2.4], { tone: 'mid' });
      // ---- fan: spins with the cabinet's clock (12 rad per second of power)
      const FAN = { x: -18, z: 262 };
      const FANF = G.frameOf([FAN.x, 4, FAN.z], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
      prism('fan.frame', FANF, rect(-13, 13, -13, 13), 0, 3.4, { tone: 'mid' }, { extra: Dots([[-11, -11], [11, -11], [-11, 11], [11, 11]].map(([u, w]) => at([FAN.x + u, 7.4, FAN.z + w])), { size: 0.5, tone: 'hi' }) });
      {
        const m = planeMatrix([FAN.x, 7.42, FAN.z], [1, 0, 0], [0, 0, -1]);
        const spin = powered ? 12 * pic.t : 0;
        const blades = Array.from({ length: 7 }, (_, i) => {
          const a = (i / 7) * Math.PI * 2 + spin;
          const pt = (r, da) => [r * Math.cos(a + da), r * Math.sin(a + da)].map((x) => f2(x)).join(' ');
          return `M${pt(3.6, 0)}Q${pt(8, 0.25)} ${pt(11, 0.12)}L${pt(11, 0.62)}Q${pt(7.6, 0.72)} ${pt(3.6, 0.7)}Z`;
        }).join('');
        const guard = [11.6, 8, 4.6].map((r) => `M${r} 0A${r} ${r} 0 1 1 ${-r} 0A${r} ${r} 0 1 1 ${r} 0Z`).join('');
        const spokes = [0, 1, 2, 3].map((i) => `M${f2(3 * Math.cos(i * Math.PI / 2 + 0.4))} ${f2(3 * Math.sin(i * Math.PI / 2 + 0.4))}L${f2(11.6 * Math.cos(i * Math.PI / 2 + 0.4))} ${f2(11.6 * Math.sin(i * Math.PI / 2 + 0.4))}`).join('');
        const st = (s) => `style="${s};vector-effect:non-scaling-stroke"`;
        put('fan.rotor', [FAN.x, 7.5, FAN.z], `<g transform="${m}"><circle ${st('fill:var(--anatomy-shade-0)')} r="12"/><path ${st('fill:var(--anatomy-shade-2);stroke:var(--anatomy-lo);stroke-width:.4px')} d="${blades}"/><circle ${st('fill:var(--anatomy-top);stroke:var(--anatomy-mid);stroke-width:.5px')} r="3.4"/><path ${st('fill:none;stroke:var(--anatomy-mid);stroke-width:.5px')} d="${guard}${spokes}"/></g>`, [FAN.x - 12, 7.4, FAN.z - 12, FAN.x + 12, 7.5, FAN.z + 12]);
      }
      // ---- power supply, power and service plates on the far wall
      box('psu.base', [-48, 10, 8], [-20, 40, 9.4], { tone: 'lo' }, { extra: Dots([at([-46, 12, 9.4]), at([-22, 12, 9.4]), at([-46, 38, 9.4]), at([-22, 38, 9.4])], { size: 0.45 }) });
      box('xfmr.core', [-46, 16, 9.4], [-22, 34, 30], { tone: 'mid' }, { inner: Ln([12, 15, 18, 21, 24, 27].map((z) => k.sideSeam({ x: -46, y: 16, w: 24, d: 18, r: 0.4 }, z, P, 2)).join(''), { tone: 'faint' }) });
      box('xfmr.coil', [-42, 34, 13], [-26, 37, 27], { tone: 'hi' }, { r: 1.4, steps: 3 });
      box('xfmr.coil.back', [-42, 13, 13], [-26, 16, 27], { tone: 'hi' }, { r: 1.4, steps: 3 });
      box('xfmr.terminals', [-40, 22, 30], [-28, 28, 32], { tone: 'lo' }, { extra: Dots([-38, -35, -32, -29].map((x) => at([x, 25, 32])), { size: 0.45, tone: 'hi' }) });
      box('psu.case', [-12, 10, 8], [30, 40, 22], { tone: 'mid' }, { bevel: 0.4, extra: Dots(k.dotGrid(-8, 13, 14, 8, 2.6, 22, P), { size: 0.35, tone: 'lo' }) });
      box('psu.strip', [-8, 40, 9], [26, 43, 14], { tone: 'lo' }, { extra: Dots([-5, -1, 3, 7, 11, 15, 19, 23].map((x) => at([x, 43, 12.4])), { size: 0.45, tone: 'hi' }) });
      const PW = { x: 58.6, y0: 14, y1: 58, z0: 28, z1: 70 };
      box('pw.plate', [PW.x, PW.y0, PW.z0], [XI, PW.y1, PW.z1], { tone: 'lo' }, { extra: Dots([[PW.y0 + 2, PW.z0 + 2], [PW.y1 - 2, PW.z0 + 2], [PW.y0 + 2, PW.z1 - 2], [PW.y1 - 2, PW.z1 - 2]].map(([y, z]) => at([PW.x, y, z])), { size: 0.45, tone: 'hi' }) });
      box('relay', [PW.x - 7, 18, 52], [PW.x, 30, 64], { tone: 'mid' }, { r: 0.6, steps: 2, extra: LED([PW.x - 7, 27.4, 61], 0.7, powered) });
      for (const z of [56, 62]) {
        box('fuse.holder', [PW.x - 2.6, 36, z - 1.6], [PW.x, 50, z + 1.6], { tone: 'mid' }, { r: 1, steps: 3 });
        disc('fuse.cap', G.frameAlong([PW.x - 1.3, 50, z], [0, 1, 0]), 0, 2, 1.3, { tone: 'hi' });
      }
      box('pw.strip', [PW.x - 3, 18, 34], [PW.x, 54, 39], { tone: 'mid' }, { extra: Dots([21, 25, 29, 33, 37, 41, 45, 49].map((y) => at([PW.x - 3, y, 36.5])), { size: 0.45, tone: 'hi' }) });
      box('pw.filter', [PW.x - 6, 18, 42], [PW.x, 34, 49], { tone: 'hi' }, { r: 0.8, steps: 2 });
      const SV = { x: 58.6, y0: 16, y1: 52, z0: 98, z1: 120 };
      box('service.plate', [SV.x, SV.y0, SV.z0], [XI, SV.y1, SV.z1], { tone: 'lo' }, { extra: Dots([[SV.y0 + 2, SV.z0 + 2], [SV.y1 - 2, SV.z0 + 2], [SV.y0 + 2, SV.z1 - 2], [SV.y1 - 2, SV.z1 - 2]].map(([y, z]) => at([SV.x, y, z])), { size: 0.45, tone: 'hi' }) });
      box('service.toggle', [SV.x - 3, 20, 108], [SV.x, 26, 114], { tone: 'mid' }, { r: 0.5, extra: Ln(path3([[SV.x - 3, 23, 111], [SV.x - 6, 23, 113.4]]), { tone: 'hi', free: 'end' }) });
      disc('service.button.ring', G.frameAlong([SV.x, 33, 111], [-1, 0, 0]), 0, 1, 3, { tone: 'mid' });
      disc('service.button', G.frameAlong([SV.x - 1, 33, 111], [-1, 0, 0]), 0, 1.6, 2.1, { tone: 'hi' });
      disc('service.pot', G.frameAlong([SV.x, 44, 111], [-1, 0, 0]), 0, 1.6, 2.6, { tone: 'mid' });
      {
        const KF = G.frameAlong([SV.x - 1.6, 44, 111], [-1, 0, 0]);
        disc('service.knob', KF, 0, 2.6, 2.2, { tone: 'hi' }, { extra: k.fadedSvg(G.ribsOf(KF, 0, 2.6, 2.2, 24, P, { fade: [0.1, 0.55], seams: true }), { tone: 'lo' }) + Ln(path3([[SV.x - 4.25, 44, 111], [SV.x - 4.25, 45.6, 112.2]]), { tone: 'hi', free: 'end' }) });
      }
      disc('cord.grip', G.frameAlong([-30, 4, 22], [0, 1, 0]), 0, 2, 2.6, { tone: 'mid' });
      box('outlet', [-40, 4, 330], [-10, 8, 338], { tone: 'mid' }, { extra: Dots([-34, -25, -16].map((x) => at([x, 8, 334])), { size: 0.5, tone: 'lo' }) });
      put('back.vents', [20, 4.1, 300], Ln(Array.from({ length: 5 }, (_, i) => path3([[8 + i * 9, 4.05, 290], [13 + i * 9, 4.05, 290], [13 + i * 9, 4.05, 314], [8 + i * 9, 4.05, 314]], true)).join(''), { tone: 'faint' }), [8, 4, 290, 50, 4.1, 314]);

      // ---- harness: pulses run along the coin line (switch → board) and the meter wire when the switch trips,
      //      and along the power and video cables as the cabinet wakes (screen clock 0–1 s)
      const PULSE_LEN = 24;
      const pulseOf = (u, total) => (u <= 0 || u >= 1 ? null : [(total + PULSE_LEN) * u - PULSE_LEN, (total + PULSE_LEN) * u]);
      const coinT = (v.coin - C_SWITCH) * TOTAL;
      const PLUG = { x0: -55, x1: -43, y0: 147.2, y1: 150.4, z0: 173.2, z1: 176.8 };
      box('loom.plug', [PLUG.x0, PLUG.y0, PLUG.z0], [PLUG.x1, PLUG.y1, PLUG.z1], { tone: 'mid' }, { r: 0.4 });
      const plugTop = 192.1 - (148 - 135.24) * ((192.1 - 181.1) / (177.24 - 135.24));
      box('loom.plug.bracket', [-51, 148, PLUG.z1], [-47.6, 149, plugTop], { tone: 'lo' });
      cable('loom', [[PLUG.x1, 148.8, 175], [46, 148.8, 175], [52, 146, 168], [52, 146, 146], [52, 20, 146], [28, 7.8, 146], plugAt(146)], 1.3, { tone: 'mid', bend: 6, shells: [false, true], rings: { pitch: 1.1, twist: 0.8, cross: true, fade: [0.1, 0.55] } });
      const LANES = { up: [-49, 175.8], left: [-53.6, 175], right: [-44.4, 175], down: [-50.8, 174.2] };
      SWITCHES.forEach((sw) => {
        const tab = add3(sw.c, mul3(CPN, -2)), [x, z] = LANES[sw.id];
        const route = sw.id === 'down' ? [tab, [tab[0], tab[1], z], [x, tab[1] - 3, z], [x, PLUG.y1, z]] : [tab, [tab[0], tab[1], z], [x, PLUG.y1, z]];
        cable(`wire.stick.${sw.id}`, route, 0.25, { tone: 'lo', bend: 1.2 });
      });
      const SWX = (SWITCH.x0 + SWITCH.x1) / 2;
      const COIN_ROUTE = [[SWX + 0.9, SW_Y, SWITCH.z0], [SWX + 0.9, SW_Y, 12.6], [50, SW_Y, 12.6], [50, 66, 12.6], [50, 66, 128], [50, 20, 128], [28, 7.8, 128], plugAt(128)];
      const lenOf = (pts, r, bend) => G.pathLength(G.fillet(pts, Math.max(bend, r * 2.6), 10, { P: P0, tube: r }));
      cable('wire.coin', COIN_ROUTE, 0.5, { tone: 'mid', bend: 3, shells: [false, true], pulse: pulseOf(coinT / 0.45, lenOf(COIN_ROUTE, 0.5, 3)) });
      const METER_ROUTE = [[METER.x0 + 3, METER.y0 + 5, METER.z1], [METER.x0 + 3, METER.y0 + 5, 40], [SWX - 0.9, SW_Y - 1, 52], [SWX - 0.9, SW_Y, SWITCH.z0]];
      { const L = lenOf(METER_ROUTE, 0.4, 3), p = pulseOf(coinT / 0.25, L);   // switch → meter: runs from the far end of the route
        cable('wire.meter', METER_ROUTE, 0.4, { tone: 'lo', bend: 3, pulse: p && [L - p[1], L - p[0]] }); }
      const POWER_ROUTE = [[-1, 43, 12.4], [-1, 50, 12.4], [44, 50, 12.4], [54, 62, 12.4], [54, 62, 136], [54, 20, 136], [28, 7.8, 136], plugAt(136)];
      cable('cable.power', POWER_ROUTE, 0.7, { tone: 'mid', bend: 5, shells: [false, true], pulse: powered ? pulseOf(pic.t / 0.5, lenOf(POWER_ROUTE, 0.7, 5)) : null });
      cable('wire.service', [[SV.x, 30, SV.z0 + 1.6], [56.6, 30, SV.z0 + 1.6], [56.6, 13, SV.z0 + 1.6], [56.6, 13, 141.4], [30, 7.8, 141.4], plugAt(141.4)], 0.4, { tone: 'lo', bend: 3, shells: [false, true] });
      cable('cable.mains', [[PW.x - 6, 26, 45.5], [46, 26, 45.5], [46, 26, 15], [30, 26, 15]], 0.6, { tone: 'lo', bend: 4 });
      cable('cord.ac', [[-30, 6, 22], [-30, 13, 22]], 0.9, { tone: 'mid', bend: 3 });
      const SPK_BACK = add3(SPK_C, mul3(SPK_N, 3.8));
      cable('cable.speaker', [SPK_BACK, add3(SPK_BACK, mul3(SPK_N, 0.6)), [22, 104, 316.6], [22, 7.8, 316.6], [22, 7.8, 158], plugAt(158)], 0.4, { tone: 'lo', bend: 3 });
      const VPLUG = chPoint(59, 39, 3);
      const VIDEO_ROUTE = [[px(9), 7.9, PCB.z1 + 2.4], [px(9), 7.9, 184], [-52, 36, 192], [-52, VPLUG[1], VPLUG[2]], VPLUG];
      cable('cable.video', VIDEO_ROUTE, 0.6, { tone: 'mid', bend: 5, pulse: powered ? pulseOf((pic.t - 0.5) / 0.5, lenOf(VIDEO_ROUTE, 0.6, 5)) : null });
      const flyTop = chPoint(51, 18, 4), capTop = add3(anodeAt, mul3(anodeN, 2.2));
      cable('lead.anode', [flyTop, add3(flyTop, mul3(bd, -6)), add3(capTop, mul3(anodeN, 6)), capTop], 0.8, { tone: 'hi', bend: 5 });
      const NPLUG = chPoint(59.5, 20.5, 3);
      cable('cable.neck', [monPoint(-4, 4, 91), monPoint(-4, 4, 94), monPoint(-30, 16, 94), add3(NPLUG, [-5, 0, 0]), NPLUG], 0.45, { tone: 'lo', bend: 3 });

      // ---- bezel, glass and the picture in the plane of the tube's face
      {
        const OPEN = { u: 29.5, w: 37.5, r: 4 }, FACE_OFF = -5, HALF = 57;
        const bezelPt = (u, w, off = 0) => add3(add3(add3(C3, [u, 0, 0]), mul3(bd, w)), mul3(NB, off));
        const bezelMatrix = (off) => planeMatrix(bezelPt(0, 0, off), [1, 0, 0], bd);
        const roundRect = (u0, u1, w0, w1, r, steps = 5) => k.roundedPlan({ x: u0, y: w0, w: u1 - u0, d: w1 - w0, r }, steps);
        const openRing = roundRect(-OPEN.u, OPEN.u, -OPEN.w, OPEN.w, OPEN.r);
        const flat = (ring) => `M${ring.map(([u, w]) => `${f2(u)} ${f2(w)}`).join('L')}Z`;
        const bezelFace = `M-${XI} ${-HALF}H${XI}V${HALF}H-${XI}Z` + flat([...openRing].reverse());
        const recess = [];
        for (let i = 0; i < openRing.length; i++) {
          const [a, b] = [openRing[i], openRing[(i + 1) % openRing.length]];
          const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          const inward = unit3(add3(mul3([1, 0, 0], -mid[0]), mul3(bd, -mid[1])));
          const along = unit3(add3(mul3([1, 0, 0], b[0] - a[0]), mul3(bd, b[1] - a[1])));
          let normal = cross3(along, NB);
          if (dot3(normal, inward) < 0) normal = mul3(normal, -1);
          if (dot3(normal, V) <= 0) continue;
          recess.push({ tone: G.toneOf(normal, P), d: path3([bezelPt(a[0], a[1], -1), bezelPt(b[0], b[1], -1), bezelPt(b[0], b[1], FACE_OFF), bezelPt(a[0], a[1], FACE_OFF)], true) });
        }
        const openClip = path3(openRing.map(([u, w]) => bezelPt(u, w, -1)), true);
        const faceClip = path3(roundRect(-33, 33, -41, 41, 7).map(([u, w]) => bezelPt(u, w, FACE_OFF)), true);
        const glassOn = pic.bright > 0.05;
        const html = [
          `<g class="iso-solid"><path class="iso-fill" d="${prismPaths(G.frameOf(bezelPt(0, 0, 0), [1, 0, 0], NB, bd), [[0, -HALF], [0, HALF], [-1.6, HALF], [-1.6, -HALF]], -XI, XI).fill}"/></g>`,
          `<defs><clipPath id="arcade-open"><path d="${openClip}"/></clipPath><clipPath id="arcade-face"><path d="${faceClip}"/></clipPath></defs>`,
          `<g clip-path="url(#arcade-open)">`,
          `<path style="fill:${glassOn ? 'var(--anatomy-lit-shade)' : 'var(--anatomy-shade-0)'}" d="${faceClip}"/>`,
          `<g clip-path="url(#arcade-face)"><g transform="${bezelMatrix(FACE_OFF)}">${pic.svg}</g></g>`,
          ...recess.map((q) => `<path class="iso-shade" data-shade="${Math.min(3, q.tone)}" d="${q.d}"/>`),
          `</g>`,
          `<g transform="${bezelMatrix(-1)}"><path style="fill:var(--anatomy-shade-1);fill-rule:evenodd" d="${bezelFace}"/><path class="iso-line" data-tone="lo" d="${flat(openRing)}"/>`,
          `<path class="iso-line" data-tone="faint" d="${flat(roundRect(-OPEN.u - 3, OPEN.u + 3, -OPEN.w - 3, OPEN.w + 3, OPEN.r + 3))}"/>`,
          `<path class="iso-line" data-tone="lo" data-free="" d="M-18 46H18M-12 49.6H12M-15 53.2H15"/></g>`,
          `<path style="fill:var(--anatomy-lit);opacity:.045" d="${path3([bezelPt(-24, -50, 0.05), bezelPt(-6, -50, 0.05), bezelPt(26, 50, 0.05), bezelPt(8, 50, 0.05)], true)}"/>`,
        ].join('');
        const BZF = G.frameOf(bezelPt(0, 0, 0), [1, 0, 0], NB, bd);
        const edge = S(prismPaths(BZF, [[0, -HALF], [0, HALF], [-1.6, HALF], [-1.6, -HALF]], -XI, XI), { tone: 'lo', flat: true });
        put('bezel', bezelPt(0, 0, 0), edge + html, polyBox(BZF, [[-1.6, -HALF], [0, -HALF], [0, HALF], [-1.6, HALF]], -XI, XI));
      }

      // ---- the coin (one quarter, three paint slots: in front of the door, in the chute, in the cash box)
      function coinSvg(centre, axis, spin = 0, lit = true) {
        const F0 = G.frameAlong(centre, axis);
        const F = f.turn(F0, F0.a, spin, F0.o);
        const face = dot3(F.a, V) >= 0 ? COIN_T / 2 : -COIN_T / 2;
        let marks = '';
        if (Math.abs(dot3(F.a, V)) > 0.2) {
          marks += Ln(G.circleOf(F, face, COIN_R - 0.35, P, 28), { tone: 'lo' });
          marks += Ln(k.pathOf([at(G.pointOf(F, face, 0.3, 0)), at(G.pointOf(F, face, 1.5, 0))]), { tone: 'lo', free: true });
        }
        return S(G.disc(-COIN_T / 2, COIN_T / 2, COIN_R, F, P, { steps: 36 }), { tone: 'hi', lit }) + marks;
      }
      const pose = coinPose(v.coin);
      const coinBox = boxOf([pose.p], COIN_R);
      const clipDoor = (() => { const a = at([SLOT.x, SLOT.y, -100]), b = at([SLOT.x, SLOT.y, 300]); return `M${f2(a[0])} ${f2(a[1])}L${f2(b[0])} ${f2(b[1])}L${f2(b[0] + 400)} ${f2(b[1])}L${f2(a[0] + 400)} ${f2(a[1])}Z`; })();
      const clipMech = (() => { const a = at([SLOT.x, M0.y0, -100]), b = at([SLOT.x, M0.y0, 300]); return `M${f2(a[0])} ${f2(a[1])}L${f2(b[0])} ${f2(b[1])}L${f2(b[0] - 400)} ${f2(b[1])}L${f2(a[0] - 400)} ${f2(a[1])}Z`; })();
      const coinIn = (layer) => {
        if (pose.layer !== layer) return '';
        const c = coinSvg(pose.p, pose.axis, pose.spin);
        if (!pose.clip) return c;
        const id = `arcade-clip-${layer}`;
        return `<defs><clipPath id="${id}"><path d="${pose.clip === 'door' ? clipDoor : clipMech}"/></clipPath></defs><g clip-path="url(#${id})">${c}</g>`;
      };
      // the switch wire: deflected by the coin, then ringing free
      const wx = wireOf(v.coin), wAng = Math.atan2(wx, WIRE.length);
      const wTip = [WIRE.from[0] + WIRE.length * Math.cos(wAng), WIRE.from[1], WIRE.from[2] - WIRE.length * Math.sin(wAng)];
      const extraItems = {
        chute: [
          { name: 'coin.chute', ref: pose.p, html: coinIn('chute'), box: coinBox },
          { name: 'coin.wire', ref: lerp3(WIRE.from, wTip, 0.5), html: Ln(path3([WIRE.from, wTip]), { tone: wx > 0.3 ? 'lit' : 'hi', free: 'end' }), box: boxOf([WIRE.from, wTip], 0.3) },
        ],
        cash: [
          { name: 'cash.pile', ref: [SLOT.x, LAND_Y, FLOOR], html: Array.from({ length: PILE }, (_, i) => coinSvg(pileSpot(i), [0, 0, 1], i * 1.7, false)).join(''), box: boxOf(Array.from({ length: PILE }, (_, i) => pileSpot(i)), COIN_R) },
          { name: 'coin.box', ref: pose.p, html: coinIn('box'), box: coinBox },
        ],
        top: [{ name: 'coin.fly', ref: pose.p, html: coinIn('fly'), box: coinBox }],
      };

      // ---------------------------------------------------------------- emit: the upstream's settled order at rest
      const seen = {};
      for (const it of items) { seen[it.name] = (seen[it.name] ?? -1) + 1; it.id = `${it.name}#${seen[it.name]}`; }
      const byId = new Map(items.map((it) => [it.id, it]));
      const emit = (it) => {
        const [stage, asm] = classOf(it.name);
        f.stage(stage).assembly(asm);
        if (it.solid && !it.vars) {
          f.solid(it.solid[0], it.ref, { ...it.solid[1], box: it.box });
          if (it.html) f.raw(it.html);
        } else if (it.solid) {   // a lamp that is on: the same solid, its tones swapped for the lit ones
          f.solid(EMPTY, it.ref, { box: it.box, crease: 'none', flat: true });
          f.raw(`<g style="${it.vars}">${S(it.solid[0], it.solid[1])}${it.html}</g>`);
        } else {
          f.solid(EMPTY, it.ref, { box: it.box, crease: 'none', flat: true });
          f.raw(it.html);
        }
      };

      // bench: the plate, its feet, ruler strip and label, and the tray of quarters
      f.stage('Bench').assembly('bench');
      const shadow = f.halo(PLATE, -PLATE_H - FOOT_H, PLATE_H);
      for (const [x, y] of byDepth0(k.corners(PLATE, 22))) {
        f.cyl(x, y, 7, -PLATE_H - FOOT_H, 1.6, { steps: 28, tone: 'lo' });
        f.cyl(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, { steps: 28 });
      }
      f.slab(PLATE, -PLATE_H, PLATE_H, { steps: 8, bevel: 1.6, first: true, shadow, inner: Ln(k.sideSeam(PLATE, -4, P, 8), { tone: 'faint' }) });
      f.line(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: 'lo' });
      const screws = k.corners(PLATE, 10);
      f.line(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(''), { tone: 'lo' });
      f.dots(screws.map(([x, y]) => [x, y, 0]), { size: 0.5 });
      const STRIP = { x: PLATE.x + 14, y: PLATE.y + PLATE.d - 13, w: PLATE.w - 28, d: 6, r: 1 };
      f.slab(STRIP, 0, 0.6, { steps: 3, tone: 'lo', crease: 'none' });
      const ticks = k.topTicks(STRIP.x + 4, STRIP.x + STRIP.w - 4, 4, 5, STRIP.y, 0.6, [1.8, 3.4], P);
      f.line(ticks.minor, { tone: 'lo' }).line(ticks.major, { tone: 'mid' });
      const LABEL = { x: 48, y: PLATE.y + PLATE.d - 34, w: 30, d: 13, r: 1.2 };
      f.slab(LABEL, 0, 0.8, { steps: 3, tone: 'lo', crease: 'none' });
      f.line(k.planOutline(k.insetPlan(LABEL, 1.4), 0.8, P, 3), { tone: 'faint' });
      f.line([20, 14, 17].map((w, i) => k.lineOnTop([LABEL.x + 4, LABEL.y + 3.4 + i * 3], [LABEL.x + 4 + w, LABEL.y + 3.4 + i * 3], 0.8, P)).join(''), { tone: 'lo', free: true });
      f.dots([[LABEL.x + LABEL.w - 2.6, LABEL.y + 2.4, 0.8], [LABEL.x + LABEL.w - 2.6, LABEL.y + LABEL.d - 2.4, 0.8]], { size: 0.45 });
      f.halo({ x: TRAY.x - 9, y: TRAY.y - 9, w: 18, d: 18, r: 9 }, 0, 2);
      const trayF = G.frameOf([TRAY.x, TRAY.y, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
      f.solid(G.lathe([[0, 0], [0, 9], [1.6, 9], [1.6, 7.6], [0.8, 7.2]], trayF, P, { steps: 48 }), [TRAY.x, TRAY.y, 0.8], { tone: 'lo', box: [TRAY.x - 9, TRAY.y - 9, 0, TRAY.x + 9, TRAY.y + 9, 1.6] });
      f.solid(EMPTY, [TRAY.x, TRAY.y, 3], { box: [TRAY.x - COIN_R, TRAY.y - COIN_R, 1.6, TRAY.x + COIN_R, TRAY.y + COIN_R, stackTop(STACK)], crease: 'none', flat: true });
      f.raw(Array.from({ length: STACK }, (_, i) => coinSvg([TRAY.x, TRAY.y, stackTop(i) + 0.2], [0, 0, 1], i * 0.9, false)).join(''));

      for (const id of ORDER) {
        const it = byId.get(id);
        if (!it) throw new Error(`arcade-cabinet: no item ${id}`);
        emit(it);
        if (id === 'chute.floor#0') extraItems.chute.forEach(emit);
        if (id === 'cash.far#0') extraItems.cash.forEach(emit);
      }
      if (byId.size !== ORDER.length) throw new Error(`arcade-cabinet: ${byId.size} items, ORDER has ${ORDER.length}`);
      extraItems.top.forEach(emit);
    },
  });
})();
