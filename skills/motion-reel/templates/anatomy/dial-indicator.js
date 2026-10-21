// Dial indicator on a surface plate, ported from the anatomy skill's examples/dial-indicator for film.
// Stages (assemble order), assemblies (explode vectors) and controls (the feature working) are declared up front;
// draw(f, v) builds every solid at the current pose and control values. Keep the part list fixed: move parts with v.
const PLATE = { x: -128, y: -64, w: 262, d: 128, r: 8 }, PLATE_H = 12, FOOT_H = 5;
const MAG = { x: -112, y: -20, w: 44, d: 40, r: 3 }, MAG_H = 24;
const POST = [-98, 0], POST_TOP = 122, CLAMP_Z = 100;
const DIAL = [58, 0], DIAL_R = 20, DIAL_Z = 82, DIAL_H = 10, DIAL_TOP = DIAL_Z + DIAL_H, PER_TURN = 20;
const RAIL_FROM = 2, RAIL_TO = 124;
const CARRIAGE = { x: -28, y: -24, w: 56, d: 48, r: 3 }, CARRIAGE_Z = 3, CARRIAGE_TOP = 8;
const BLOCKS = [18, 14, 10], BLOCK_W = 15.6, STEP = 16, TIP_R = 2.6;
const CENTRE = -24 + BLOCK_W / 2;
const STOPS = BLOCKS.map((_, i) => DIAL[0] - CENTRE - STEP * i);   // carriage x that puts block i under the tip
// the block under the tip for a carriage position (what the gauge should read)
const heightUnder = (cx) => {
  let top = 0;
  BLOCKS.forEach((h, i) => { const from = cx - 24 + STEP * i, to = from + BLOCK_W; if (to > DIAL[0] - TIP_R && from < DIAL[0] + TIP_R) top = Math.max(top, h); });
  return top;
};

figure({
  name: 'dial-indicator',
  width: 600, height: 380,
  bounds: [
    [PLATE.x, PLATE.y, -PLATE_H - FOOT_H], [PLATE.x + PLATE.w, PLATE.y + PLATE.d, 0], [PLATE.x, PLATE.y + PLATE.d, 0], [PLATE.x + PLATE.w, PLATE.y, -PLATE_H - FOOT_H],
    [POST[0], POST[1], POST_TOP + 2], [DIAL[0] + DIAL_R, 0, DIAL_TOP],
  ],
  camera: { azimuth: 42, elevation: 30, pad: 30 },
  stages: ['Base plate', 'Rails', 'Magnetic base', 'Carriage', 'Dial', 'Plunger'],
  assemblies: {                                    // explode vectors in world units (z up); lift: painter's order bias
    base: { move: [0, 0, -26] },
    rails: { move: [0, 0, 16] },
    carriage: { move: [0, 52, 40] },
    fixture: { move: [-40, 0, 34] },
    dial: { move: [34, 0, 96] },
    plunger: { move: [0, 0, 66] },
  },
  explodeOrder: ['dial', 'plunger', 'fixture', 'carriage', 'rails', 'base'],
  controls: {
    carriage: { value: STOPS[0], min: STOPS[2], max: STOPS[0] },   // world x of the carriage
    tip: { value: BLOCKS[0], min: 0, max: BLOCKS[0] },             // plunger height above the carriage top
  },
  meta: { STOPS, BLOCKS, PER_TURN, heightUnder, DIAL, DIAL_TOP },
  focus: { dial: [DIAL[0], 0, DIAL_TOP], tip: [DIAL[0], 0, CARRIAGE_TOP + 10], knob: [MAG.x + 32, MAG.y + 28, MAG_H + 2], blocks: [STOPS[0] - 8, 0, CARRIAGE_TOP + 8] },

  draw(f, v) {
    const { k, P } = f, at = f.at;
    const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

    f.stage('Base plate').assembly('base');
    const shadow = f.halo(PLATE, -PLATE_H - FOOT_H, PLATE_H);
    for (const [x, y] of byDepth(k.corners(PLATE, 22))) {
      f.cyl(x, y, 7, -PLATE_H - FOOT_H, 1.6, { steps: 28, tone: 'lo' });
      f.cyl(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, { steps: 28 });
    }
    f.slab(PLATE, -PLATE_H, PLATE_H, { steps: 8, bevel: 1.6, first: true, shadow });   // painted over its feet, lands before them
    f.line(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: 'lo' });
    const screws = k.corners(PLATE, 10);
    f.line(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(''), { tone: 'lo' });
    f.dots(screws.map(([x, y]) => [x, y, 0]), { size: 0.5 });
    const strip = { x: -110, y: PLATE.y + PLATE.d - 15, w: 230, d: 7, r: 1 };
    f.slab(strip, 0, 0.6, { steps: 3, tone: 'lo', crease: 'none' });
    const ticks = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.6, [2, 3.6], P);
    f.line(ticks.minor, { tone: 'lo' }).line(ticks.major, { tone: 'mid' });

    f.stage('Rails').assembly('rails');
    for (const y of [-20, 15]) {
      f.slab({ x: RAIL_FROM, y, w: RAIL_TO - RAIL_FROM, d: 5, r: 1 }, 0, 3, { steps: 3, bevel: 0.4 });
      f.dots([RAIL_FROM + 6, RAIL_TO - 6].map((x) => [x, y + 2.5, 3]), { size: 0.4 });
    }
    for (const x of [RAIL_FROM - 5, RAIL_TO]) {
      f.slab({ x, y: -23, w: 5, d: 46, r: 1.2 }, 0, 7, { steps: 3, bevel: 0.5 });
      f.dots([[x + 2.5, -18, 7], [x + 2.5, 18, 7]], { size: 0.45 });
    }

    f.stage('Magnetic base').assembly('fixture');
    f.slab(MAG, 0, 11, { steps: 6, bevel: 0.8 });
    f.slab(k.insetPlan(MAG, 0.8), 11, MAG_H - 11, { steps: 6, bevel: 0.8 });
    f.line(k.planOutline(k.insetPlan(MAG, 3), MAG_H, P), { tone: 'faint' });
    const knob = [MAG.x + 32, MAG.y + 28];
    f.cyl(knob[0], knob[1], 6, MAG_H, 4, { steps: 32 });
    f.line(k.knurl(knob[0], knob[1], 6, MAG_H, MAG_H + 4, 36, P), { tone: 'lo' });
    f.line(k.lineOnTop([knob[0], knob[1]], [knob[0] + 6, knob[1]], MAG_H + 4, P), { tone: 'hi' });
    f.cyl(POST[0], POST[1], 5, MAG_H, 4, { steps: 28 });
    const clamp = { x: POST[0] - 7, y: POST[1] - 7, w: 14, d: 14, r: 2.5 };
    f.cyl(POST[0], POST[1], 3.2, MAG_H + 4, CLAMP_Z - 4 - MAG_H - 4, { steps: 28, crease: 'none' });
    f.line([60, 80].map((z) => k.sideArc(POST[0], POST[1], 3.2, z, P, 16)).join(''), { tone: 'faint' });
    f.slab(clamp, CLAMP_Z - 4, 12, { steps: 4, bevel: 0.6 });
    f.cyl(POST[0], POST[1], 3.2, CLAMP_Z + 8, POST_TOP - CLAMP_Z - 8, { steps: 28, crease: 'none' });
    f.cyl(POST[0], POST[1], 3.8, POST_TOP, 2, { steps: 28 });
    const arm = { x: POST[0] + 7, y: -3, w: DIAL[0] - DIAL_R - POST[0] - 7 + 2, d: 6, r: 2 };
    f.slab(arm, CLAMP_Z, 4, { steps: 4, bevel: 0.5 });
    f.dots([[arm.x + 4, 0, CLAMP_Z + 4], [arm.x + arm.w - 5, 0, CLAMP_Z + 4]], { size: 0.45 });
    const thumb = [clamp.x + 7, clamp.y + clamp.d + 3];
    f.slab({ x: thumb[0] - 1.4, y: clamp.y + clamp.d, w: 2.8, d: 3, r: 0.8 }, CLAMP_Z + 1, 4, { steps: 2, crease: 'none' });
    f.cyl(thumb[0], thumb[1] + 1.4, 2.6, CLAMP_Z, 6, { steps: 20 });
    f.line(k.knurl(thumb[0], thumb[1] + 1.4, 2.6, CLAMP_Z, CLAMP_Z + 6, 18, P), { tone: 'lo' });

    // the carriage rides v.carriage along x
    const cx = v.carriage;
    const C = { ...CARRIAGE, x: CARRIAGE.x + cx };
    f.stage('Carriage').assembly('carriage');
    f.halo(k.insetPlan(C, 3), CARRIAGE_Z, 0.1, { blur: 4 });
    f.slab(C, CARRIAGE_Z, CARRIAGE_TOP - CARRIAGE_Z, { steps: 5, bevel: 0.6 });
    f.dots([-22, -8, 8, 22].map((x) => [x + cx, C.y + C.d - 2.6, CARRIAGE_TOP]), { size: 0.4, tone: 'lo' });
    f.line(k.lineOnTop([C.x, -15.5], [C.x + C.w, -15.5], CARRIAGE_TOP, P), { tone: 'faint' });
    f.line(k.lineOnTop([C.x, 15.5], [C.x + C.w, 15.5], CARRIAGE_TOP, P), { tone: 'faint' });
    BLOCKS.forEach((h, i) => {
      const plan = { x: -24 + STEP * i + cx, y: -12, w: BLOCK_W, d: 24, r: 1 };
      f.slab(plan, CARRIAGE_TOP, h, { steps: 3, bevel: 0.5, tone: 'hi', crease: 'lo' });
      f.line(k.planOutline(k.insetPlan(plan, 2), CARRIAGE_TOP + h, P, 3), { tone: 'faint' });
    });
    const handle = [C.x + C.w - 8, C.y + C.d + 3];
    f.slab({ x: handle[0] - 2, y: C.y + C.d - 1, w: 4, d: 4, r: 1 }, CARRIAGE_Z + 1, 3, { steps: 2, crease: 'none' });
    f.cyl(handle[0], handle[1] + 1, 3, CARRIAGE_Z, 5, { steps: 20 });
    f.line(k.knurl(handle[0], handle[1] + 1, 3, CARRIAGE_Z, CARRIAGE_Z + 5, 18, P), { tone: 'lo' });

    // the plunger rests on the block under it: v.tip above the carriage top
    const tz = CARRIAGE_TOP + v.tip;
    f.stage('Plunger').assembly('plunger');
    f.cyl(DIAL[0], DIAL[1], TIP_R, tz, 2.4, { steps: 20, tone: 'hi', lit: true });
    f.cyl(DIAL[0], DIAL[1], 1.4, tz + 2.4, 50, { steps: 16, tone: 'hi', crease: 'none', lit: true, anchor: [DIAL[0], DIAL[1], tz + 20] });

    f.stage('Dial').assembly('dial');
    const [dx, dy] = DIAL;
    f.cyl(dx, dy, 2.9, 54, DIAL_Z - 54, { steps: 20 });
    f.line(k.sideArc(dx, dy, 2.9, 60, P, 12), { tone: 'lo' });
    f.slab({ x: dx - DIAL_R - 6, y: -4, w: 8, d: 8, r: 1.5 }, DIAL_Z + 2, CLAMP_Z - DIAL_Z - 2, { steps: 3, bevel: 0.4 });
    f.cyl(dx, dy, DIAL_R, DIAL_Z, DIAL_H, { steps: 64, bevel: 0.8, tone: 'hi', crease: 'lo' });
    f.line(k.knurl(dx, dy, DIAL_R, DIAL_TOP - 3.4, DIAL_TOP, 84, P, 0.3), { tone: 'lo' });
    f.line(k.sideArc(dx, dy, DIAL_R, DIAL_TOP - 3.4, P, 40), { tone: 'faint' });
    f.line(k.ring(dx, dy, DIAL_R - 2.2, DIAL_TOP, P, 64), { tone: 'lo' });
    const dt = k.radialTicks(dx, dy, DIAL_R - 3, 50, 5, DIAL_TOP, [1.3, 2.8], P);
    f.line(dt.minor, { tone: 'lo' }).line(dt.major, { tone: 'mid' });
    // the needle turns one revolution per PER_TURN of tip travel
    const a = (v.tip / PER_TURN) * Math.PI * 2;
    f.line(k.lineOnTop([dx - Math.sin(a) * 3.4, dy + Math.cos(a) * 3.4], [dx + Math.sin(a) * (DIAL_R - 4), dy - Math.cos(a) * (DIAL_R - 4)], DIAL_TOP + 0.2, P), { tone: 'lit', free: 'start' });
    f.line(k.ring(dx, dy, 1.6, DIAL_TOP, P, 16), { tone: 'mid' });
    f.slab({ x: dx + DIAL_R - 1, y: -2.4, w: 5, d: 4.8, r: 1.2 }, DIAL_Z + 2, 5, { steps: 3 });
    f.slab({ x: dx + DIAL_R + 3.6, y: -3.2, w: 2.6, d: 6.4, r: 1.2 }, DIAL_Z + 1.2, 6.6, { steps: 3 });
  },
});
