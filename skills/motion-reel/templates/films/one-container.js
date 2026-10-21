// STARTER: ONE CONTAINER, NEVER CUTS (the UI product-film loop). Copy over film/film.js after init.sh, then replace
// STATES with the approved state list. One element changes size, radius and fill from state to state, a cursor
// drives every change, the content swaps inside it (swapAlpha), and the last frame flows into the first:
// every value with more than one target uses loopTrack, so position AND velocity carry through the seam.
// timeline.json: "loop": true, "poster": 0 (a baked poster other than frame 0 would flash once per loop).
// Check the seam with: node scripts/render.mjs --verify-loop --all
// Content is placeholder text: put the real captured UI (assets/) inside each state. Never redraw UI that exists.
(() => {
  const { W, H, DUR, pick, put, reg, el, scene, bt, beatAt, clamp } = C;
  C.fonts = ['600 100px Display', '500 40px UI'];
  const BEAT = bt(1) - bt(0);
  const END = beatAt(DUR);                              // the loop length in beats
  const CX = W / 2, CY = H * pick(0.5, 0.5, 0.46);

  // the state list on the beat grid: one morph per row, at least one change every 2–4 s.
  // fill: 0 = card, 1 = accent. The last morph closes the loop on state 0, a fraction of a beat before the end,
  // so frame 0 is already in motion (the hook starts on frame 0, never on a still frame).
  const STATES = [
    { at: 0,   w: 360, h: 120, r: 60, fill: 1, text: 'Get started' },      // button
    { at: 4,   w: 760, h: 120, r: 60, fill: 0, text: 'you@example.com' },  // email field (fictional stand-in)
    { at: 8,   w: 120, h: 120, r: 60, fill: 1, text: '' },                 // loader
    { at: 12,  w: 120, h: 120, r: 60, fill: 0, text: '✓' },                // success
    { at: 16,  w: 820, h: 520, r: 36, fill: 0, text: 'Dashboard' },        // card
    { at: 22,  w: 620, h: 420, r: 28, fill: 0, text: '⌘K  Search…' },      // command menu
    { at: 27,  w: 700, h: 140, r: 28, fill: 0, text: 'Deployed to production' }, // notification
  ];
  const K = pick(1.6, 1.35, 1.25);                      // sizes above are for a 1080-wide frame; scale per format
  STATES.forEach((s) => { s.w *= K; s.h *= K; s.r *= K; });
  const CLOSE = END - 0.25;                             // the closing morph back to STATES[0]
  const sec = (b) => bt(b);
  const morphs = [...STATES.slice(1).map((s) => sec(s.at)), sec(CLOSE)];        // morph i lands on state i+1 (last → 0)
  const keysOf = (f) => [[0, f(STATES[0])], ...STATES.slice(1).map((s) => [sec(s.at), f(s)]), [sec(CLOSE), f(STATES[0])]];
  const loop = (t, f, preset = 'default') => Motion.loopTrack(t, keysOf(f), DUR, preset);

  scene({
    name: 'container', from: 0, to: END + 1,
    build(root, S) {
      S.box = el('div', { class: 'card', style: 'left:0;top:0;overflow:hidden' }, root); reg(S.box);
      S.fill = el('div', { class: 'abs', style: 'inset:0;width:100%;height:100%;background:var(--accent)' }, S.box); reg(S.fill);
      S.texts = STATES.map((s) => {
        const e = el('div', { class: 'abs', style: `width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:${Math.round(44 * pick(1.6, 1.35, 1.25))}px;font-weight:500` }, S.box, s.text);
        return reg(e, { o: 0 });
      });
      S.cursor = el('div', { class: 'abs' }, root,
        `<svg width="${Math.round(52 * K)}" height="${Math.round(52 * K)}" viewBox="0 0 24 24"><path d="M4 2l16 9-7 2-3 7z" fill="var(--ink)" stroke="var(--bg)" stroke-width="1.5" stroke-linejoin="round"/></svg>`);
      reg(S.cursor);
    },
    run(t, b, S) {
      const w = loop(t, (s) => s.w), h = loop(t, (s) => s.h), r = loop(t, (s) => s.r, 'snappy');
      const f = clamp(loop(t, (s) => s.fill, 'snappy'));
      put(S.box, { x: CX - w / 2, y: CY - h / 2, css: { width: w + 'px', height: h + 'px', borderRadius: r + 'px' } });
      put(S.fill, { o: f });
      // content: in after each morph starts, out before the next one. State 0 owns the wrap (closing morph → first morph).
      S.texts.forEach((e, i) => {
        const a = i === 0
          ? Math.max(Motion.swapAlpha(t, morphs[morphs.length - 1] - DUR, morphs[0]), Motion.swapAlpha(t, morphs[morphs.length - 1], morphs[0] + DUR))
          : Motion.swapAlpha(t, morphs[i - 1], morphs[i] ?? Infinity);
        put(e, { o: a, y: 14 * (1 - a), css: { color: STATES[i].fill ? 'var(--bg)' : 'var(--ink)' } });   // rises as it appears: never a pure fade
      });
      // cursor: arrives on the container half a beat before each morph, presses on it, then drifts off-centre
      const ck = [[0, [CX + 120, CY + 70]]];
      morphs.forEach((m, i) => {
        const s = STATES[i] || STATES[0];
        ck.push([m - 0.5 * BEAT, [CX + s.w * 0.18, CY + s.h * 0.12]]);
        // after the closing morph the cursor drifts back to where frame 0 has it (keys may run past DUR: loopTrack wraps them)
        ck.push([m + 0.35 * BEAT, i === morphs.length - 1 ? ck[0][1] : [CX + s.w * 0.18 + 60, CY + s.h * 0.12 + 90]]);
      });
      const keys = (j) => ck.map(([tt, p]) => [tt, p[j]]);
      const cx = Motion.loopTrack(t, keys(0), DUR, 'default'), cy = Motion.loopTrack(t, keys(1), DUR, 'default');
      const pk = [[0, 1]]; morphs.forEach((m) => { pk.push([m - 0.08, 0.86, 'snappy']); pk.push([m + 0.04, 1, 'snappy']); });
      put(S.cursor, { x: cx, y: cy, s: Motion.loopTrack(t, pk, DUR, 'snappy') });
    },
  });

  C.start();
})();
