// Crew mode runtime (reference/CREW.md): C.shot(id, def) is a scene whose window, overlap and cut come from the
// editor's edit decision list (docs/edl.json → timeline.json.edl, via scripts/edl.mjs compile). Artists write shots;
// the editor owns timing; the engine applies the cut, so changing a cut never touches an artist's file.
(() => {
  const SHOTS = (C.TL.edl && C.TL.edl.shots) || [];
  C.EDL = SHOTS;
  const byId = Object.fromEntries(SHOTS.map((s, i) => [s.id, { ...s, i }]));

  // how far through the cut INTO shot e we are (0 → 1); a cut reads on its beat (spHit)
  const cutP = (t, e) => (e.cut === 'push' ? C.spHit(t, e.from, 'default') : C.spHit(t, e.from, 'snappy'));
  const vec = (dir) => ({ left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir || 'left']);

  function transition(t, S, e) {
    const W = C.W, H = C.H, props = {};
    // incoming: this shot's own cut
    if (e.i > 0 && (e.cut === 'whip' || e.cut === 'push' || e.cut === 'wipe')) {
      const p = cutP(t, e), [dx, dy] = vec(e.dir);
      if (e.cut === 'wipe') {
        const r = (100 * (1 - p)).toFixed(3);
        props.clip = dx < 0 ? `inset(0 0 0 ${r}%)` : dx > 0 ? `inset(0 ${r}% 0 0)` : dy < 0 ? `inset(${r}% 0 0 0)` : `inset(0 0 ${r}% 0)`;
      } else {
        props.x = -dx * W * (1 - p); props.y = -dy * H * (1 - p);
        // a push over the same paper is invisible: the incoming sheet casts a soft shadow on its leading edge
        if (e.cut === 'push' && p > 0.001 && p < 0.999) props.css = { boxShadow: `${(dx * 30).toFixed(1)}px ${(dy * 30).toFixed(1)}px 70px rgba(0,0,0,${(0.22 * 4 * p * (1 - p)).toFixed(3)})` };   // peaks mid-push, none at rest
      }
    }
    // outgoing: the NEXT shot's cut
    const n = SHOTS[e.i + 1];
    if (n && (n.cut === 'whip' || n.cut === 'push')) {
      const p = cutP(t, n), [dx, dy] = vec(n.dir), k = n.cut === 'push' ? 0.35 : 1;
      props.x = (props.x || 0) + dx * W * p * k; props.y = (props.y || 0) + dy * H * p * k;
      if (n.cut === 'push') props.s = 1 - 0.06 * p;
    }
    if (Object.keys(props).length) C.put(S.root, props);
  }

  /** A shot from the EDL. def: { build(root, S), run(t, b, S), after? }. S.at(mark), S.b0, S.b1, S.local(b), S.edl */
  C.shot = (id, def) => {
    const e = byId[id];
    if (!e) throw new Error(`C.shot('${id}'): not in the EDL. Add it to docs/edl.json and run  node scripts/edl.mjs compile && node scripts/sync.mjs`);
    const at = (m) => C.beatOf(`${id}.${m}`);
    return C.scene({
      name: id, from: e.from, to: e.to, pre: e.pre, post: e.post, cut: e.pre === 0 && e.i > 0 ? true : undefined,
      at, b0: e.from, b1: e.to, local: (b) => b - e.from, edl: e,
      build(root, S) { root.setAttribute('data-lane', e.lane); def.build && def.build(root, S); },
      run(t, b, S) { def.run && def.run(t, b, S); transition(t, S, e); },
      after: def.after,
    });
  };
})();
