// TEMPLATE: the proof film for ANY anatomy figure: every lane shot on one figure, timed in beats from the figure's own
// declarations, so a new figure can be rendered and put through  render.mjs --verify  before a real film is written.
//   timeline.json: "anatomy": "<figure name>" (default: the first figure built), "duration": 8, "bpm": 120, marks: { "done": 16 }
// Shots: tumble-in while it assembles stage by stage → each control swept min → max → rest → macro on the first focus
// point → explode → snap → hero. Not a film to ship: no type, no sound plan. It proves the figure moves cleanly.
(() => {
  const { W, H, pick, scene, trk, beatOf } = C;
  const NAME = C.TL.anatomy || Object.keys(ANAT.DEFS)[0];
  const def = ANAT.DEFS[NAME];
  if (!def) throw new Error(`anatomy-proof: no figure "${NAME}" (node scripts/anatomy.mjs build)`);
  const END = beatOf('done');
  const stages = (def.stages || ['all']).map((_, i, all) => (5 * i) / all.length);   // beats 0–5
  const ctl = Object.entries(def.controls || {});
  const focus = Object.values(def.focus || {})[0] || null;

  scene({
    name: 'proof', from: 0, to: 'done',
    build(root, S) {
      const w = pick(1400, 960, 960), h = (w * def.height) / def.width;
      S.fig = ANAT.mount(root, NAME, { x: (W - w) / 2, y: (H - h) / 2, w, theme: C.TL.anatomyTheme || 'light' });
    },
    run(t, b, S) {
      const fig = S.fig;
      const keys = [[-0.5, { ...ANAT.TUMBLE }], [0.25, { ...ANAT.HERO }, 'heavy']];
      if (focus) keys.push([7, ANAT.macro(focus, 2.6), 'snappy'], [9.5, { ...ANAT.HERO }, 'default']);
      keys.push([10.75, { ...ANAT.HERO, zoom: 0.8, del: 6 }, 'default'], [13.5, { ...ANAT.HERO }, 'default'], [END - 1, { ...ANAT.HERO, daz: -14, zoom: 1.04 }, 'default']);
      ANAT.camera(fig, t, keys);
      ANAT.assemble(fig, t, { stages, step: Math.min(0.125, 5 / Math.max(1, fig.total)) });
      // each control sweeps min → max → rest inside beats 5.5–10.5, one after another
      const span = 5 / Math.max(1, ctl.length);
      const values = {};
      ctl.forEach(([key, c], i) => {
        const a = 5.5 + i * span, lo = c.min ?? 0, hi = c.max ?? 1, rest = c.value ?? lo;
        values[key] = trk(t, [[0, rest], [a, lo], [a + span / 3, hi], [a + (2 * span) / 3, rest]], 'default');
      });
      ANAT.operate(fig, values);
      ANAT.explode(fig, t, { at: 11, back: 13.5, stagger: 0.06 });
      ANAT.commit(fig);
    },
  });

  C.start();
})();
