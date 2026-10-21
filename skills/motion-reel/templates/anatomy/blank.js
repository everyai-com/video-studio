// A new anatomy figure. Fields: reference/ANATOMY.md. Drawing craft: the anatomy skill's references/craft.md.
// World units ≈ 1 px at the rest pose; x and y on the floor, z up. Draw back to front: the order you draw is the paint order.
const BASE = { x: -90, y: -60, w: 180, d: 120, r: 8 }, BASE_H = 14;
const BODY = { x: -50, y: -36, w: 100, d: 72, r: 10 }, BODY_H = 90;

figure({
  name: 'blank',
  width: 600, height: 480,
  bounds: [[BASE.x, BASE.y, -BASE_H], [BASE.x + BASE.w, BASE.y + BASE.d, -BASE_H], [BASE.x, BASE.y + BASE.d, 0], [BASE.x + BASE.w, BASE.y, 0], [0, 0, BODY_H + 24]],
  camera: { azimuth: 42, elevation: 30, pad: 30 },
  stages: ['Base', 'Body', 'Lid'],
  assemblies: { base: { move: [0, 0, -30] }, body: { move: [0, 0, 0] }, lid: { move: [0, 0, 80] } },
  controls: { lid: { value: 0, min: 0, max: 1 } },        // 0 shut, 1 lifted: the feature working
  focus: { knob: [0, 0, BODY_H + 18] },
  meta: {},

  draw(f, v) {
    const { k, P } = f;
    f.stage('Base').assembly('base');
    const shadow = f.halo(BASE, -BASE_H, BASE_H);
    f.slab(BASE, -BASE_H, BASE_H, { steps: 8, bevel: 1.4, shadow });
    f.line(k.planOutline(k.insetPlan(BASE, 6), 0, P), { tone: 'lo' });
    f.dots(k.corners(BASE, 10).map(([x, y]) => [x, y, 0]), { size: 0.5 });

    f.stage('Body').assembly('body');
    f.slab(BODY, 0, BODY_H, { steps: 10, bevel: 1.2 });
    f.line(k.sideSeam(BODY, BODY_H * 0.6, P, 10), { tone: 'faint' });

    const lift = 26 * v.lid;
    f.stage('Lid').assembly('lid');
    f.slab(k.insetPlan(BODY, -2), BODY_H + lift, 8, { steps: 10, bevel: 1, tone: 'hi' });
    f.cyl(0, 0, 10, BODY_H + 8 + lift, 10, { steps: 32, bevel: 0.6 });
    f.line(k.knurl(0, 0, 10, BODY_H + 8 + lift, BODY_H + 18 + lift, 40, P), { tone: 'lo' });
  },
});
