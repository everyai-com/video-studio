// Anatomy lane: crafted isometric figures from the anatomy skill's kit (wheresryan22/anatomy), as a deterministic
// film layer. A figure is a draw(f, v) function over the kit, bundled by scripts/anatomy.mjs into film/anatomy-data.js
// together with the kit. Every frame is a pure function of t: the pose (azimuth, elevation) and control values
// rebuild the paths, and assemble / explode offsets, opacity and painter's order are computed from t alone.
// Reference: reference/ANATOMY.md.
//
//   build(root, S)  S.fig = ANAT.mount(root, 'dial-indicator', { x, y, w, theme: 'light' })
//   run(t, b, S)    ANAT.camera(S.fig, t, keys)          tumble / macro / hero: camera keys on beats
//                   ANAT.assemble(S.fig, t, opts)        parts land stage by stage on the grid → { landed, total, stage }
//                   ANAT.explode(S.fig, t, opts)         assemblies fly apart along their vectors, and snap back
//                   ANAT.operate(S.fig, { carriage: v }) control values for this frame (the feature working)
//                   ANAT.commit(S.fig)                   paint this frame (call last)
(() => {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const DEFS = (G.ANATOMY_FIGURES = G.ANATOMY_FIGURES || {});
  const k = () => G.ANATOMY_KIT || (() => { throw new Error('anatomy kit missing: run  node scripts/anatomy.mjs build'); })();
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const fx = (n) => (Math.round(n * 100) / 100).toFixed(2);

  /** Figure files call figure({...}). See templates/anatomy/blank.js for every field. */
  G.figure = function figure(def) {
    if (!def.name) throw new Error('figure() needs a name');
    DEFS[def.name] = def;
    return def;
  };

  // ------------------------------------------------------------------ authoring context (one per draw)
  function context(def, P, v) {
    const K = k();
    const parts = [];
    let stage = 0, asm = null, pendingHalo = null;
    const stageIndex = (name) => {
      const i = (def.stages || []).indexOf(name);
      if (i < 0) throw new Error(`figure "${def.name}": unknown stage "${name}" (declare it in stages)`);
      return i;
    };
    const part = (html, anchor, o = {}, count = true) => {
      const p = { box: o.box || null, i: parts.length, stage, asm: o.assembly || asm || (def.stages || [])[stage] || 'all', count, html, anchor, bias: o.bias || 0, paint: o.paint || null, halo: !count, first: !!o.first };
      parts.push(p);
      if (count && pendingHalo) { pendingHalo.owner = p.i; pendingHalo.asm = p.asm; pendingHalo = null; }
      if (count && o.shadow) { o.shadow.owner = p.i; o.shadow.asm = p.asm; }   // explicit: this halo is this part's
      return p;
    };
    const style = (o) => ({ tone: o.tone || 'mid', crease: o.crease, lit: o.lit, flat: o.flat, inner: o.inner || '', className: o.className });
    const last = () => { if (!parts.length) throw new Error(`figure "${def.name}": line/dots before any solid`); return parts[parts.length - 1]; };
    const f = {
      P, v, k: K, def,
      at: (p) => K.iso(p, P),
      stage(name) { stage = stageIndex(name); asm = null; return f; },
      assembly(name) { asm = name; return f; },
      /** a rounded box: plan {x, y, w, d, r} on the floor, from z up h. o: steps, bevel, tone, crease, lit, paint, bias, assembly */
      slab(plan, z, h, o = {}) {
        const paths = K.slabOf(plan, z, h, P, o.steps ?? 8, o.bevel ?? 0);
        return part(K.solidSvg(paths, style(o)), o.anchor || [plan.x + plan.w / 2, plan.y + plan.d / 2, z + h / 2], { box: [plan.x, plan.y, z, plan.x + plan.w, plan.y + plan.d, z + h], ...o });
      },
      /** a cylinder standing on the floor plane. o: steps (32), bevel, tone, … */
      cyl(cx, cy, r, z, h, o = {}) {
        const paths = K.cylinder(cx, cy, r, z, h, P, o.steps ?? 32, o.bevel ?? 0);
        return part(K.solidSvg(paths, style(o)), o.anchor || [cx, cy, z + h / 2], { box: [cx - r, cy - r, z, cx + r, cy + r, z + h], ...o });
      },
      /** any floor outline extruded up. o.convex = false for concave rings */
      prism(ring, z, h, o = {}) {
        const paths = K.extrude(ring, z, h, P, { convex: o.convex ?? true, bevel: o.bevel });
        const c = ring.reduce((a, [x, y]) => [a[0] + x / ring.length, a[1] + y / ring.length], [0, 0]);
        const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
        return part(K.solidSvg(paths, style(o)), o.anchor || [c[0], c[1], z + h / 2], { box: [Math.min(...xs), Math.min(...ys), z, Math.max(...xs), Math.max(...ys), z + h], ...o });
      },
      /** SolidPaths from any kit builder (lathe, tube, …) with its world anchor; o.box [x0,y0,z0,x1,y1,z1] sorts it properly */
      solid(paths, anchor, o = {}) { return part(K.solidSvg(paths, style(o)), anchor, o); },
      /** soft contact shadow under the NEXT solid: lands and moves with it, paints just before it */
      halo(plan, z, h, o = {}) {
        const blur = o.blur ? ` style="filter:blur(${o.blur}px)"` : '';
        pendingHalo = part(`<path class="iso-halo"${blur} d="${K.haloOf(plan, z, h, P)}"/>`, [plan.x + plan.w / 2, plan.y + plan.d / 2, z], { ...o, box: null }, false);
        return pendingHalo;
      },
      line(d, s) { last().html += K.lineSvg(d, s); return f; },
      dots(points, s) { last().html += K.dotsSvg(points.map((p) => (p.length === 3 && !s?.flat ? K.iso(p, P) : p)), s); return f; },
      text(transform, text, s) { last().html += K.faceTextSvg(transform, text, s); return f; },
      raw(svg) { last().html += svg; return f; },
    };
    return { f, parts };
  }

  // ------------------------------------------------------------------ projection at a pose
  const RAD = Math.PI / 180;
  function poseP(fig, az, el) {
    const K = k(), P = fig.P;
    if (Math.abs(az - P.azimuth) < 1e-6 && Math.abs(el - P.elevation) < 1e-6) return P;
    const Q = { ...P, azimuth: az, elevation: el, origin: [0, 0] };
    const a = K.iso(fig.pivot, P), b = K.iso(fig.pivot, Q);   // turn about the pivot: it stays put on screen
    Q.origin = [a[0] - b[0], a[1] - b[1]];
    return Q;
  }
  const along = (P, vec) => k().axisVector(P, vec);

  // ------------------------------------------------------------------ mount
  const SVGNS = 'http://www.w3.org/2000/svg';
  let STYLED = false;
  function styleOnce() {
    if (STYLED || typeof document === 'undefined') return;
    STYLED = true;
    const s = document.createElement('style');
    // the kit's CSS, plus film overrides: no CSS animation or transition, and blur through SVG filters (a CSS blur
    // with a CSS transform can keep pixels from the previous frame: render --verify).
    s.textContent = k().ISO_CSS + `
      .anat, .anat * { animation: none !important; transition: none !important; }
      .anat .iso-halo { filter: url(#anat-halo); transform: none; }
      .anat .iso-svg path, .anat .iso-svg circle { vector-effect: non-scaling-stroke; }
      .anat { position: absolute; left: 0; top: 0; transform-origin: 0 0; }`;
    document.head.appendChild(s);
  }
  const BLUR_RE = /filter:\s*blur\(([\d.]+)px\)/g;

  /** Place figure `name` in root at {x, y, w} (stage px). opts.theme 'light' | 'dark', opts.weight (stroke px, 1.1) */
  function mount(root, name, o = {}) {
    const def = DEFS[name];
    if (!def) throw new Error(`no anatomy figure "${name}": add anatomy/${name}/figure.js and run  node scripts/anatomy.mjs build`);
    styleOnce();
    const K = k();
    const cam = def.camera || {};
    const P = K.fitProjection(def.bounds, def.width, def.height, { pad: cam.pad ?? 24, azimuth: cam.azimuth ?? 45, elevation: cam.elevation ?? 30, headroom: cam.headroom ?? 0 });
    P.azimuth = cam.azimuth ?? 45; P.elevation = cam.elevation ?? 30;
    const xs = def.bounds.map((p) => p[0]), ys = def.bounds.map((p) => p[1]), zs = def.bounds.map((p) => p[2]);
    const center = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
    const fig = {
      name, def, P, pivot: def.pivot || center, center, x: o.x || 0, y: o.y || 0, w: o.w || def.width,
      weight: o.weight ?? 1.1, sc: (o.w || def.width) / def.width, frame: null, memo: null, nodes: [], order: null,
      defaults: Object.fromEntries(Object.entries(def.controls || {}).map(([key, c]) => [key, c.value ?? 0])),
    };
    // stage-sized layer the camera transforms; the svg sits at the mount rect inside it
    fig.el = document.createElement('div');
    fig.el.className = 'anat iso';
    fig.el.setAttribute('data-theme', o.theme || 'light');
    fig.el.setAttribute('data-texture', '');
    fig.el.style.width = (G.C ? G.C.W : 1920) + 'px';
    fig.el.style.height = (G.C ? G.C.H : 1080) + 'px';
    root.appendChild(fig.el);
    fig.svg = document.createElementNS(SVGNS, 'svg');
    fig.svg.setAttribute('class', 'iso-svg');
    fig.svg.setAttribute('viewBox', `0 0 ${def.width} ${def.height}`);
    Object.assign(fig.svg.style, { position: 'absolute', left: fig.x + 'px', top: fig.y + 'px', width: fig.w + 'px', height: def.height * fig.sc + 'px', overflow: 'visible' });
    fig.defs = document.createElementNS(SVGNS, 'defs');
    fig.defs.innerHTML = '<filter id="anat-halo" x="-25%" y="-25%" width="150%" height="150%"><feOffset dy="3"/><feGaussianBlur stdDeviation="4.5"/></filter>';
    fig.svg.appendChild(fig.defs);
    fig.el.appendChild(fig.svg);
    fig.blurs = new Set();
    if (G.C) G.C.reg(fig.el);
    // first build at rest fixes the part list; every later draw must produce the same parts
    const rest = build(fig, P.azimuth, P.elevation, fig.defaults);
    fig.total = rest.filter((p) => p.count).length;
    fig.stageCount = (def.stages || ['all']).map((_, s) => rest.filter((p) => p.count && p.stage === s).length);
    fig.parts = rest;
    fig.nodes = rest.map(() => { const g = document.createElementNS(SVGNS, 'g'); fig.svg.appendChild(g); if (G.C) G.C.reg(g); return g; });
    fig.asms = [...new Set(rest.map((p) => p.asm))];
    return fig;
  }

  function build(fig, az, el, v) {
    const P = poseP(fig, az, el);
    const { f, parts } = context(fig.def, P, v);
    fig.def.draw(f, v);
    if (fig.parts && parts.length !== fig.parts.length) throw new Error(`figure "${fig.name}": draw() made ${parts.length} parts at this pose/values, ${fig.parts.length} at rest. Keep the part list fixed; move parts with values instead.`);
    parts.P = P;
    return parts;
  }

  function frameOf(fig) {
    if (!fig.frame) fig.frame = { az: fig.P.azimuth, el: fig.P.elevation, zoom: 1, roll: 0, focus: null, to: null, v: { ...fig.defaults }, drop: null, share: null };
    return fig.frame;
  }

  // ------------------------------------------------------------------ shots
  /**
   * Camera on beats: tumble, macro and hero are all keys of one track.
   *   keys: [[beat|mark, { az, el, roll, zoom, focus: [x,y,z] | 'center', to: [sx, sy] | 'center' }, preset?], …]
   *   Missing fields carry from the previous key. az/el are absolute degrees (ANAT.TUMBLE etc. are relative presets).
   */
  function camera(fig, t, keys, preset = 'default') {
    const C = G.C, F = frameOf(fig);
    const rest = { az: fig.P.azimuth, el: fig.P.elevation, roll: 0, zoom: 1, focus: fig.center, to: null };
    const full = []; let cur = { ...rest };
    for (const [beat, val, p] of keys) {
      cur = { ...cur, ...resolve(fig, val) };
      full.push([beat, cur, p]);
    }
    const tr = (sel) => C.trk(t, full.map(([b, v, p]) => [b, sel(v), p]), preset);
    F.az = tr((v) => v.az); F.el = clamp(tr((v) => v.el), 5, 85); F.roll = tr((v) => v.roll); F.zoom = tr((v) => v.zoom);
    F.focus = [0, 1, 2].map((i) => tr((v) => v.focus[i]));
    const toOf = (v) => v.to || mountPointOf(fig, v.focus);
    F.to = [0, 1].map((i) => tr((v) => toOf(v)[i]));
    return F;
  }
  function resolve(fig, val) {
    const v = { ...val };
    if (v.focus === 'center') v.focus = fig.center;
    if (v.to === 'center') v.to = null;
    if (v.daz != null) { v.az = fig.P.azimuth + v.daz; delete v.daz; }
    if (v.del != null) { v.el = fig.P.elevation + v.del; delete v.del; }
    return v;
  }
  // where a world point sits on stage at the rest pose with no camera (the default `to` for a focus)
  function mountPointOf(fig, p) {
    const s = k().iso(p, fig.P);
    return [fig.x + s[0] * fig.sc, fig.y + s[1] * fig.sc];
  }

  /**
   * Parts land stage by stage. opts:
   *   stages: [beat|mark per stage]   step: beats between parts (1/8)   drop: world units fallen (34)
   *   from: 'above' | 'explode' (fly in along the assembly's explode vector)   preset: 'snappy'
   * Returns { landed, total, stage, perStage: [], stageCount: [] } for counters and labels.
   */
  function assemble(fig, t, o) {
    const C = G.C, F = frameOf(fig);
    const step = o.step ?? 0.125, drop = o.drop ?? 34, preset = o.preset || 'snappy';
    const b = C.beatAt(t);
    const startOf = o.stages.map((m) => C.beatOf(m));
    // landing order inside a stage: parts marked first, then painter's order
    const seen = fig.stageCount.map(() => 0), rel = new Array(fig.parts.length).fill(null);
    [...fig.parts].sort((a, b) => a.stage - b.stage || (b.first - a.first) || a.i - b.i)
      .forEach((p) => { if (p.count) rel[p.i] = startOf[p.stage] + step * seen[p.stage]++; });
    // a halo lands with its owner
    fig.parts.forEach((p, i) => { if (!p.count) rel[i] = p.owner != null ? rel[p.owner] : startOf[p.stage]; });
    const perStage = fig.stageCount.map(() => 0);
    let landed = 0;
    F.drop = fig.parts.map((p, i) => {
      const kk = C.spHit(t, rel[i], preset);
      if (p.count && b >= rel[i]) { landed++; perStage[p.stage]++; }
      const dir = o.from === 'explode' && fig.def.assemblies?.[p.asm]?.move ? norm(fig.def.assemblies[p.asm].move) : [0, 0, 1];
      return { k: kk, off: [dir[0] * drop * (1 - kk), dir[1] * drop * (1 - kk), dir[2] * drop * (1 - kk)], o: p.count ? clamp(kk * 2.2) : clamp(kk) ** 2 };
    });
    const stage = startOf.reduce((cur, s, i) => (b >= s ? i : cur), 0);
    F.assembled = { landed, total: fig.total, stage, stageName: (fig.def.stages || [])[stage], perStage, stageCount: fig.stageCount };
    return F.assembled;
  }
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

  /**
   * Assemblies fly apart along def.assemblies[name].move and snap back. opts:
   *   at: beat|mark apart   back: beat|mark together (optional)   stagger: beats between assemblies (0.06)
   *   order: [assembly names] (default: def.explodeOrder or declaration order)   preset 'default' out, 'snappy' back
   * Returns the mean share (0 together → 1 apart).
   */
  function explode(fig, t, o) {
    const C = G.C, F = frameOf(fig);
    const order = o.order || fig.def.explodeOrder || fig.asms;
    const st = o.stagger ?? 0.06;
    F.share = {};
    let sum = 0;
    order.forEach((name, i) => {
      const out = C.sp(t, C.beatOf(o.at) + i * st, o.preset || 'default');
      const back = o.back != null ? C.spHit(t, C.beatOf(o.back) + (order.length - 1 - i) * st * 0.5, o.backPreset || 'snappy') : 0;
      F.share[name] = out - back;
      sum += F.share[name];
    });
    return sum / order.length;
  }

  /** Control values for this frame, e.g. { carriage: 16, needle: 0.4 }. Unset controls use def.controls[*].value. */
  function operate(fig, values) { Object.assign(frameOf(fig).v, values); }

  // ------------------------------------------------------------------ paint
  function commit(fig) {
    const C = G.C, F = frameOf(fig), def = fig.def;
    // 1. geometry at this pose and these values (memo: the same inputs give the same strings)
    // The memo is a pure cache only if geometry is built from exactly what the key holds: building from the unrounded
    // angles let two nearby times (motion-blur sub-frames) share a key but reuse whichever geometry came first.
    const az = +F.az.toFixed(3), el = +F.el.toFixed(3);
    const key = `${az}|${el}|${JSON.stringify(F.v)}`;
    if (!fig.memo || fig.memo.key !== key) fig.memo = { key, parts: build(fig, az, el, F.v) };
    const parts = fig.memo.parts, P = parts.P;
    // 2. painter's order: near the rest pose the authored order holds (the kit proves it there); away from it,
    //    sort by anchor depth. An assembly that flies apart moves up (toward the viewer) or down the order as it goes.
    const near = Math.abs(F.az - fig.P.azimuth) <= 12 && Math.abs(F.el - fig.P.elevation) <= 6;
    let base;
    if (near) base = parts.map((p) => p.i);
    else base = depthOrder(parts, P);
    const N = parts.length;
    const sortKey = parts.map((p, i) => {
      const sh = F.share ? F.share[p.asm] || 0 : 0;
      const mv = def.assemblies?.[p.asm];
      if (!sh || !mv?.move) return base[i];
      const lift = mv.lift ?? Math.sign(k().depthOf(mv.move, P)) * N;
      return base[i] + lift * sh;
    });
    const order = parts.map((p) => p.i).sort((a, b) => sortKey[a] - sortKey[b] || a - b);
    if (!fig.order || order.some((x, i) => x !== fig.order[i])) {
      order.forEach((i) => fig.svg.appendChild(fig.nodes[i]));
      fig.order = order;
    }
    // 3. per part: html (only when it changed), offset and opacity
    parts.forEach((p, i) => {
      const g = fig.nodes[i];
      let html = p.html;
      if (html.includes('blur(')) html = html.replace(BLUR_RE, (_, r) => `filter:url(#anat-blur-${blurDef(fig, r)})`);
      if (g._html !== html) { g.innerHTML = html; g._html = html; }
      if (p.paint && !g._paint) { paintVars(g, p.paint); g._paint = p.paint; }
      let off = [0, 0, 0], o = 1;
      if (F.drop) { off = F.drop[i].off.slice(); o = F.drop[i].o; }
      const sh = F.share ? F.share[p.asm] || 0 : 0;
      const mv = def.assemblies?.[p.asm]?.move;
      if (sh && mv) off = [off[0] + mv[0] * sh, off[1] + mv[1] * sh, off[2] + mv[2] * sh];
      const [sx, sy] = along(P, off);
      C.put(g, { x: sx, y: sy, o });
    });
    // repaint the whole figure every frame: partial invalidation leaves edge anti-aliasing that depends on which
    // frame was painted before (render --verify). The colour is unused by the art; changing it dirties the svg.
    fig.flip = !fig.flip;
    fig.svg.style.color = fig.flip ? '#000001' : '#000002';
    // 4. camera: zoom about the focus, which lands on `to`; roll about it too
    const fp = mountPointAt(fig, F.focus || fig.center, P);
    const to = F.to || fp;
    const z = F.zoom, r = F.roll * RAD;
    const rx = Math.cos(r) * fp[0] - Math.sin(r) * fp[1], ry = Math.sin(r) * fp[0] + Math.cos(r) * fp[1];
    C.put(fig.el, { x: to[0] - z * rx, y: to[1] - z * ry, s: z, r: F.roll, css: { '--anatomy-weight': fx(fig.weight / Math.pow(z, 0.45)) + 'px' } });
    // what this frame showed, for C.check / C.probe: ANAT.state(fig) or fig.state
    const shares = F.share ? Object.values(F.share) : [];
    fig.state = {
      az: F.az, el: F.el, zoom: F.zoom, roll: F.roll, values: { ...F.v },
      landed: F.assembled ? F.assembled.landed : fig.total, total: fig.total,
      share: shares.length ? shares.reduce((a, x) => a + x, 0) / shares.length : 0, shares: F.share ? { ...F.share } : {},
      screen: (p) => { const q = mountPointAt(fig, p, P); const c = Math.cos(r), s2 = Math.sin(r); return [to[0] + z * (c * (q[0] - fp[0]) - s2 * (q[1] - fp[1])), to[1] + z * (s2 * (q[0] - fp[0]) + c * (q[1] - fp[1]))]; },
    };
    fig.frame = null;
  }
  /**
   * Painter's order away from the rest pose, stateless (the same pose always gives the same order):
   * a topological sort over world boxes. Where two boxes separate along an axis, the one on the far side paints
   * first (below before above, seen from above). Parts whose boxes interpenetrate fall back to anchor depth.
   * Halos paint just before their owner.
   */
  function depthOrder(parts, P) {
    const K = k(), [vx, vy] = K.towardViewer(P), n = parts.length, eps = 1e-6;
    const depth = parts.map((p) => K.depthOf(p.anchor, P) + p.bias);
    const solids = parts.filter((p) => !p.halo);
    const before = parts.map(() => []), indeg = parts.map(() => 0);
    const edge = (a, b) => { before[a].push(b); indeg[b]++; };          // a paints before b
    for (let x = 0; x < solids.length; x++) for (let y = x + 1; y < solids.length; y++) {
      const A = solids[x], B = solids[y];
      if (!A.box || !B.box) continue;
      const a = A.box, b = B.box;
      // does one paint over the other? only if their screen footprints can overlap: test separation per axis
      let rel = 0;
      if (a[5] <= b[2] + eps) rel = -1; else if (b[5] <= a[2] + eps) rel = 1;                       // stacked: lower first
      else if (a[3] <= b[0] + eps) rel = vx >= 0 ? -1 : 1; else if (b[3] <= a[0] + eps) rel = vx >= 0 ? 1 : -1;   // along x
      else if (a[4] <= b[1] + eps) rel = vy >= 0 ? -1 : 1; else if (b[4] <= a[1] + eps) rel = vy >= 0 ? 1 : -1;   // along y
      if (rel < 0) edge(A.i, B.i); else if (rel > 0) edge(B.i, A.i);
    }
    // Kahn's algorithm; ready parts go farthest-first by anchor depth, then authored index
    const ready = parts.filter((p) => !p.halo && indeg[p.i] === 0).map((p) => p.i);
    const out = [];
    const pick = () => { let best = 0; for (let q = 1; q < ready.length; q++) if (depth[ready[q]] < depth[ready[best]] || (depth[ready[q]] === depth[ready[best]] && ready[q] < ready[best])) best = q; return ready.splice(best, 1)[0]; };
    while (ready.length) { const i = pick(); out.push(i); for (const j of before[i]) if (--indeg[j] === 0) ready.push(j); }
    if (out.length < solids.length) {   // a cycle (interlocking boxes): append the rest by depth
      const left = solids.map((p) => p.i).filter((i) => !out.includes(i)).sort((a, b) => depth[a] - depth[b] || a - b);
      out.push(...left);
    }
    const seq = [];
    for (const i of out) { parts.forEach((h) => { if (h.halo && h.owner === i) seq.push(h.i); }); seq.push(i); }
    parts.forEach((h) => { if (h.halo && !seq.includes(h.i)) seq.unshift(h.i); });
    const rank = new Array(n); seq.forEach((i, r) => { rank[i] = r; });
    return rank;
  }
  const mountPointAt = (fig, p, P) => { const s = k().iso(p, P); return [fig.x + s[0] * fig.sc, fig.y + s[1] * fig.sc]; };
  function blurDef(fig, r) {
    const id = String(r).replace('.', '_');
    if (!fig.blurs.has(id)) {
      fig.blurs.add(id);
      fig.defs.insertAdjacentHTML('beforeend', `<filter id="anat-blur-${id}" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="${r / 2}"/></filter>`);
    }
    return id;
  }
  // a painted part: its paper, face, top and four shades are the paint, lit from the top
  function paintVars(g, c) {
    const mix = (to, pct) => `color-mix(in oklab, ${c}, ${to} ${pct}%)`;
    const vars = { '--anatomy-paper': c, '--anatomy-face': c, '--anatomy-top': mix('white', 16), '--anatomy-lit-top': mix('white', 26),
      '--anatomy-shade-3': mix('black', 4), '--anatomy-shade-2': mix('black', 10), '--anatomy-shade-1': mix('black', 17), '--anatomy-shade-0': mix('black', 25),
      '--anatomy-lit-shade': mix('black', 6) };
    for (const [n, val] of Object.entries(vars)) g.style.setProperty(n, val);
  }

  // relative camera presets for the house shots (spread them into a key and override)
  const PRESETS = {
    TUMBLE: { daz: 150, del: 26, roll: -22, zoom: 0.62 },   // off-axis, small: the first key of a tumble-in
    HERO: { daz: 0, del: 0, roll: 0, zoom: 1, focus: 'center', to: 'center' },
  };
  /** a macro key: whip to a world point at zoom (3–5 reads as macro), landing on stage point `to` (default frame centre) */
  const macro = (focus, zoom = 3.6, to = null) => ({ focus, zoom, to: to || [(G.C ? G.C.W : 1920) / 2, (G.C ? G.C.H : 1080) / 2], daz: 0, del: 0, roll: 0 });

  G.ANAT = { state: (fig) => fig.state, mount, camera, assemble, explode, operate, commit, macro, ...PRESETS, DEFS, _build: build, _context: context };
})();
