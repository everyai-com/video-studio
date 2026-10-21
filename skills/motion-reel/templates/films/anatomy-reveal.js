// TEMPLATE: an anatomy product reveal in 10 s at 120 bpm, every house shot on one figure (reference/ANATOMY.md):
//   tumble-in while it assembles → macro whip to a detail → operate (a control moves, a readout follows) → explode → snap → hero.
// Built for the dial-indicator template figure: rename the figure, its stages, focus points and controls for yours.
// Timeline marks it reads (beats): s_base s_rails s_mag s_carriage s_dial s_plunger macro_dial cap_dial macro_tip cap_tip
// slide2 slide3 pull apart cap_apart snap cap_hero poster done. Worked values: videos/anatomy-lane-demo-10s/timeline.json.
(() => {
  const { W, H, pick, put, reg, el, scene, spHit, trk, clamp, beatOf, beatAt } = C;
  const { line, rise } = TYPE;
  C.fonts = ['400 100px Display', 'italic 400 100px Display', '500 40px UI'];

  const CAP = { x: pick(120, 80, 80), y: H - pick(210, 190, 260), size: pick(64, 54, 54) };
  const caption = (root, text, o = {}) => {
    const L = line(root, text, { x: CAP.x, y: CAP.y, size: CAP.size, ...o });
    L.el.style.fontWeight = '400'; L.el.style.letterSpacing = '-0.02em';
    return L;
  };

  scene({
    name: 'figure', from: 'hook', to: 'done',
    build(root, S) {
      const w = pick(1480, 1000, 1000);
      S.fig = ANAT.mount(root, 'dial-indicator', { x: (W - w) / 2 + pick(60, 0, 0), y: pick(10, 120, 480), w, theme: 'light' });
      const M = ANAT.DEFS['dial-indicator'].meta;
      S.M = M;

      // assemble: a live count of parts landed
      S.count = el('div', { class: 'abs', style: `left:${CAP.x}px;top:${CAP.y - 46}px;font:500 24px/1 UI;color:var(--ink-2);white-space:nowrap` }, root);
      reg(S.count, { o: 0 });
      S.capBuild = caption(root, '38 parts', {});
      S.capDial = caption(root, '0.4 mm a division');
      S.capTip = caption(root, 'Reads the block below');
      S.capApart = caption(root, '38 parts, 6 assemblies');
      S.capHero = caption(root, 'Dial indicator');
      S.capHero2 = line(root, 'on a surface plate', { x: CAP.x, y: CAP.y + CAP.size * 1.05, size: CAP.size, color: 'var(--ink-2)' });
      S.capHero2.el.style.fontStyle = 'italic'; S.capHero2.el.style.fontWeight = '400';

      // operate: the reading, big, beside the macro
      const rx = pick(1380, 620, 560), ry = pick(330, 300, 170), rs = pick(150, 120, 120);
      S.readMask = el('div', { class: 'abs', style: `left:${rx}px;top:${ry - rs * 0.2}px;width:${pick(560, 440, 500)}px;height:${rs * 1.6}px;overflow:hidden` }, root);
      S.read = el('div', { class: 'abs', style: `left:0;top:${rs * 0.2}px;font:400 ${rs}px/1.05 Display;color:var(--ink);white-space:nowrap;letter-spacing:-0.03em` }, S.readMask);
      S.readNum = el('span', {}, S.read);   // only the number changes; the unit is static so it reads as one line
      el('span', { style: 'font-style:italic;color:var(--ink-2);font-size:0.45em;margin-left:10px' }, S.read, 'mm');
      reg(S.read, { o: 0 });
      S.readSub = el('div', { class: 'abs', style: `left:${rx}px;top:${ry + rs * 1.2}px;font:500 24px/1 UI;color:var(--ink-2);white-space:nowrap` }, root, 'travel at the tip');
      reg(S.readSub, { o: 0 });
    },

    run(t, b, S) {
      const fig = S.fig, F = ANAT.DEFS['dial-indicator'].focus, M = S.M;
      const centre = [W * pick(0.38, 0.4, 0.5), H * pick(0.5, 0.5, 0.62)];
      const HERO = { zoom: pick(1.08, 1.04, 1.0), to: [W * pick(0.57, 0.52, 0.5), H * pick(0.46, 0.44, 0.52)] };   // hero framing

      // camera: tumble in → hero → whip to the dial → whip to the tip → pull back for the explode → hero
      ANAT.camera(fig, t, [
        [-0.5, { ...ANAT.TUMBLE }],
        [0.1, { ...ANAT.HERO, ...HERO }, 'heavy'],
        ['macro_dial', ANAT.macro(F.dial, 3.4, centre), 'snappy'],
        ['macro_tip', ANAT.macro(F.tip, 2.5, centre), 'snappy'],
        ['pull', { ...ANAT.HERO, zoom: 0.84, del: 4 }, 'default'],
        ['snap', { ...ANAT.HERO, ...HERO }, 'default'],
      ]);

      // assemble: stage by stage on eighths
      const A = ANAT.assemble(fig, t, { stages: ['s_base', 's_rails', 's_mag', 's_carriage', 's_dial', 's_plunger'], step: 0.125 });

      // operate: the carriage moves block to block; the tip drops as the next block arrives, so the needle reads it
      const carriage = trk(t, [['hook', M.STOPS[0]], ['slide2', M.STOPS[1]], ['slide3', M.STOPS[2]]], 'default');
      const tip = trk(t, [['hook', M.BLOCKS[0]], [beatOf('slide2') + 0.25, M.BLOCKS[1], 'heavy'], [beatOf('slide3') + 0.25, M.BLOCKS[2], 'heavy']]);
      ANAT.operate(fig, { carriage, tip });

      // explode and snap back
      ANAT.explode(fig, t, { at: 'apart', back: 'snap', stagger: 0.08 });
      ANAT.commit(fig);

      // ---- type
      put(S.count, { o: b < beatOf('macro_dial') - 0.4 ? clamp(spHit(t, -0.3, 'default')) : 0, text: `Drawing · ${A.stageName}` });
      put(S.capBuild.words[0], { text: String(A.landed) });
      rise(t, S.capBuild, -0.4, beatOf('macro_dial') - 0.3);
      rise(t, S.capDial, 'cap_dial', beatOf('macro_tip') - 0.3);
      rise(t, S.capTip, 'cap_tip', beatOf('pull') - 0.1);
      rise(t, S.capApart, 'pull', beatOf('snap') + 0.5);
      rise(t, S.capHero, 'cap_hero', null);
      rise(t, S.capHero2, beatOf('cap_hero') + 0.25, null);

      // the reading rises with the tip shot and leaves before the pull-back
      const rin = spHit(t, 'macro_tip', 'heavy'), rout = spHit(t, 'pull', 'snappy');
      const shown = Math.round(tip * 10) / 10;
      put(S.readNum, { text: shown.toFixed(1) });
      put(S.read, { o: rin > 0.001 && rout < 0.999 ? 1 : 0, y: 180 * (1 - rin) - 180 * rout });
      put(S.readSub, { o: rin > 0.001 && rout < 0.999 ? 1 : 0, y: 20 * (1 - rin) - 20 * rout, hide: rin < 0.02 || rout > 0.98 });
    },
  });

  C.start();
})();
