// Anatomy lane: crafted isometric figures from the anatomy skill's kit (wheresryan22/anatomy), as a deterministic
// film layer. A figure is a draw(f, v) function over the kit, bundled by scripts/anatomy.mjs into film/anatomy-data.js
// together with the kit (iso-kit, lathe, tube and the GLSL prelude). Every frame is a pure function of t: the pose
// (azimuth, elevation) and control values rebuild the paths, and assemble / explode offsets, opacity and painter's
// order are computed from t alone. Reference: reference/ANATOMY.md.
//
//   build(root, S)  S.fig = ANAT.mount(root, 'dial-indicator', { x, y, w, theme: 'light' })
//   run(t, b, S)    ANAT.camera(S.fig, t, keys)          tumble / macro / hero: camera keys on beats
//                   ANAT.assemble(S.fig, t, opts)        parts land stage by stage on the grid → { landed, total, stage }
//                   ANAT.explode(S.fig, t, opts)         assemblies fly apart along their vectors, and snap back
//                   ANAT.operate(S.fig, { carriage: v }) control values for this frame (the feature working)
//                   ANAT.pose(S.fig, { az, apart, … })   or set any of it directly (no beats; the interactive page uses this)
//                   ANAT.commit(S.fig)                   paint this frame (call last)
// Runs inside a film (window.C from core.js) or on its own (the interactive page from  anatomy.mjs page).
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

  // ------------------------------------------------------------------ 3D helpers (any axis)
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const addv = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  /** rotate vector d about axis by angle (radians), Rodrigues */
  function rotV(d, axis, ang) {
    const n = unit(axis), c = Math.cos(ang), s = Math.sin(ang), dot = n[0] * d[0] + n[1] * d[1] + n[2] * d[2];
    const cr = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]];
    return [0, 1, 2].map((i) => d[i] * c + cr[i] * s + n[i] * dot * (1 - c));
  }
  /** rotate point p about the line through pivot along axis by angle (radians) */
  const rotP = (p, axis, ang, pivot = [0, 0, 0]) => addv(pivot, rotV(sub(p, pivot), axis, ang));
  /** world AABB of points, padded */
  const boxOf = (pts, pad = 0) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const p of pts) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], p[i] - pad); b[i + 3] = Math.max(b[i + 3], p[i] + pad); }
    return b;
  };
  const centreOf = (b) => [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
  // points on a frame F = {o, a, u, v}: s along the axis, (x, y) across it
  const onFrame = (F, s, x, y) => [0, 1, 2].map((i) => F.o[i] + F.a[i] * s + F.u[i] * x + F.v[i] * y);
  const frameBox = (F, s0, s1, r) => boxOf([s0, s1].flatMap((s) => [0, 1, 2, 3, 4, 5, 6, 7].map((j) => onFrame(F, s, r * Math.cos(j * Math.PI / 4), r * Math.sin(j * Math.PI / 4)))));

  // ------------------------------------------------------------------ authoring context (one per draw)
  function context(def, P, v) {
    const K = k();
    const parts = [];
    let stage = 0, asm = null, pendingHalo = null, layer = 'back';
    const stageIndex = (name) => {
      const i = (def.stages || []).indexOf(name);
      if (i < 0) throw new Error(`figure "${def.name}": unknown stage "${name}" (declare it in stages)`);
      return i;
    };
    const part = (html, anchor, o = {}, count = true) => {
      const p = { box: o.box || null, i: parts.length, stage, asm: o.assembly || asm || (def.stages || [])[stage] || 'all', count, html, anchor, bias: o.bias || 0, paint: o.paint || null, halo: !count, first: !!o.first, layer: o.layer || layer };
      parts.push(p);
      if (count && pendingHalo) { pendingHalo.owner = p.i; pendingHalo.asm = p.asm; pendingHalo.layer = p.layer; pendingHalo = null; }
      if (count && o.shadow) { o.shadow.owner = p.i; o.shadow.asm = p.asm; o.shadow.layer = p.layer; }   // explicit: this halo is this part's
      return p;
    };
    const style = (o) => ({ tone: o.tone || 'mid', crease: o.crease, lit: o.lit, flat: o.flat, inner: o.inner || '', className: o.className });
    const last = () => { if (!parts.length) throw new Error(`figure "${def.name}": line/dots before any solid`); return parts[parts.length - 1]; };
    const f = {
      P, v, k: K, def,
      at: (p) => K.iso(p, P),
      stage(name) { stage = stageIndex(name); asm = null; return f; },
      assembly(name) { asm = name; return f; },
      /** 'back' (default) or 'front': front parts paint over the shader layer (def.shaders with layer 'between') */
      layer(name) { if (name !== 'back' && name !== 'front') throw new Error(`figure "${def.name}": layer is 'back' or 'front'`); layer = name; return f; },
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
      // ---- any axis (kit/lathe.mjs as k.G, kit/tube.mjs as k.T). Frames are {o, a, u, v}: f.frame(origin, axis).
      //      Turn a frame with f.turn to flip a part about any axis (a typebar, a lid, a lever): the shading follows.
      /** a frame at origin o with its axis along a (u, v chosen for you) */
      frame: (o, a) => K.G.frameAlong(o, a),
      /** the frame F turned by angle (radians) about the line through pivot along axis */
      turn: (F, axis, ang, pivot = F.o) => ({ o: rotP(F.o, axis, ang, pivot), a: rotV(F.a, axis, ang), u: rotV(F.u, axis, ang), v: rotV(F.v, axis, ang) }),
      /** a point turned about the line through pivot along axis */
      rot: rotP,
      /** a world point on frame F: s along its axis, x/y across it */
      on: onFrame,
      /** a turned solid: meridian [[s, r], …] around frame F's axis. o: any kit lathe option (steps, fill, hole, bevel, rims, smooth) */
      lathe(meridian, F, o = {}) {
        const paths = K.G.lathe(meridian, F, P, o);
        const s = meridian.map((m) => m[0]), r = Math.max(...meridian.map((m) => m[1]));
        const box = o.box || frameBox(F, Math.min(...s), Math.max(...s), r);
        return part(K.solidSvg(paths, style(o)), o.anchor || centreOf(box), { ...o, box });
      },
      /** a polygon [[x, y], …] (across the frame) extruded along frame F's axis from s0 to s1: a bar, a lever, a typebar */
      bar(F, polygon, s0, s1, o = {}) {
        const paths = K.G.prismOf(F, polygon, s0, s1, P);
        const box = o.box || boxOf([s0, s1].flatMap((s) => polygon.map(([x, y]) => onFrame(F, s, x, y))));
        return part(K.solidSvg(paths, style(o)), o.anchor || centreOf(box), { ...o, box });
      },
      /** a sphere */
      ball(c, r, o = {}) {
        const paths = K.G.sphereOf(c, r, P, { steps: o.steps ?? 48 });
        const box = [c[0] - r, c[1] - r, c[2] - r, c[0] + r, c[1] + r, c[2] + r];
        return part(K.solidSvg(paths, style(o)), o.anchor || c, { ...o, box });
      },
      /** a pipe or cable through world points (kit/tube.mjs), one part; pieces paint far to near. o: tubePieces options + tone */
      tube(points, r, o = {}) {
        const pieces = K.T.tubePieces(points, r, P, o);
        pieces.sort((a, b) => K.depthOf(a.mid, P) - K.depthOf(b.mid, P));
        const box = o.box || boxOf(points, typeof r === 'number' ? r : 0);
        return part(pieces.map((q) => K.T.tubeSvg(q, { tone: o.tone || 'hi' })).join(''), o.anchor || centreOf(box), { ...o, box });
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
      /** a path through world points (any plane), for seams and pointers on turned parts */
      path3(points, closed = false) { return K.pathOf(points.map((p) => K.iso(p, P)), closed); },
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

  // ------------------------------------------------------------------ element writes: through C in a film, direct otherwise
  function reg(e, base) { if (G.C) G.C.reg(e, base); }
  function put(e, p) {
    if (G.C) return G.C.put(e, p);
    const s = p.s ?? 1;
    e.style.transform = `translate(${(p.x || 0).toFixed(2)}px, ${(p.y || 0).toFixed(2)}px) rotate(${(p.r || 0).toFixed(3)}deg) scale(${s.toFixed(5)})`;
    e.style.opacity = p.o == null || p.o >= 0.999 ? '' : String(Math.max(0, p.o).toFixed(4));
    e.style.visibility = p.o != null && p.o <= 0.001 ? 'hidden' : '';
    if (p.css) for (const [n, val] of Object.entries(p.css)) n.startsWith('--') ? e.style.setProperty(n, val) : (e.style[n] = val);
  }
  const stageSize = (o) => o.stage || [G.C ? G.C.W : 1920, G.C ? G.C.H : 1080];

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
      .anat, .anat-cam, .anat-gl { position: absolute; left: 0; top: 0; transform-origin: 0 0; }`;
    document.head.appendChild(s);
  }
  const BLUR_RE = /filter:\s*blur\(([\d.]+)px\)/g;

  /**
   * Place figure `name` in root at {x, y, w} (stage px). opts.theme 'light' | 'dark', opts.weight (stroke px, 1.1),
   * opts.stage [W, H] when there is no film engine (the interactive page).
   * The figure is a stage-sized container: [under shaders] back svg [between shaders] front svg [over shaders].
   * Each svg sits in its own camera layer; shader canvases stay in stage space and read the camera as uniforms.
   */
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
    const [SW, SH] = stageSize(o);
    const fig = {
      name, def, P, pivot: def.pivot || center, center, x: o.x || 0, y: o.y || 0, w: o.w || def.width, SW, SH,
      weight: o.weight ?? 1.1, sc: (o.w || def.width) / def.width, frame: null, memo: null, nodes: [], order: null,
      defaults: Object.fromEntries(Object.entries(def.controls || {}).map(([key, c]) => [key, c.value ?? 0])),
    };
    fig.el = document.createElement('div');
    fig.el.className = 'anat iso';
    fig.el.setAttribute('data-theme', o.theme || 'light');
    fig.el.setAttribute('data-texture', '');
    Object.assign(fig.el.style, { width: SW + 'px', height: SH + 'px' });
    root.appendChild(fig.el);
    // first build at rest fixes the part list; every later draw must produce the same parts
    const rest = build(fig, P.azimuth, P.elevation, fig.defaults);
    fig.total = rest.filter((p) => p.count).length;
    fig.stageCount = (def.stages || ['all']).map((_, s) => rest.filter((p) => p.count && p.stage === s).length);
    fig.parts = rest;
    fig.asms = [...new Set(rest.map((p) => p.asm))];
    fig.blurs = new Set();
    const camLayer = () => {
      const c = document.createElement('div');
      c.className = 'anat-cam';
      Object.assign(c.style, { width: SW + 'px', height: SH + 'px' });
      const svg = document.createElementNS(SVGNS, 'svg');
      svg.setAttribute('class', 'iso-svg');
      svg.setAttribute('viewBox', `0 0 ${def.width} ${def.height}`);
      Object.assign(svg.style, { position: 'absolute', left: fig.x + 'px', top: fig.y + 'px', width: fig.w + 'px', height: def.height * fig.sc + 'px', overflow: 'visible' });
      c.appendChild(svg);
      reg(c);
      return { el: c, svg };
    };
    const shaders = Object.entries(def.shaders || {});
    const glAt = (where) => shaders.filter(([, s]) => (s.layer || 'between') === where).map(([n, s]) => glMount(fig, n, s));
    fig.gl = [];
    fig.gl.push(...glAt('under').map((g) => (fig.el.appendChild(g.canvas), g)));
    fig.back = camLayer(); fig.el.appendChild(fig.back.el);
    fig.gl.push(...glAt('between').map((g) => (fig.el.appendChild(g.canvas), g)));
    const usesFront = rest.some((p) => p.layer === 'front');
    fig.front = usesFront ? camLayer() : null;
    if (fig.front) fig.el.appendChild(fig.front.el);
    fig.gl.push(...glAt('over').map((g) => (fig.el.appendChild(g.canvas), g)));
    fig.cams = [fig.back, fig.front].filter(Boolean);
    fig.svg = fig.back.svg;
    fig.defs = document.createElementNS(SVGNS, 'defs');
    fig.defs.innerHTML = '<filter id="anat-halo" x="-25%" y="-25%" width="150%" height="150%"><feOffset dy="3"/><feGaussianBlur stdDeviation="4.5"/></filter>';
    fig.svg.appendChild(fig.defs);
    fig.nodes = rest.map((p) => { const g = document.createElementNS(SVGNS, 'g'); (p.layer === 'front' ? fig.front : fig.back).svg.appendChild(g); reg(g); return g; });
    return fig;
  }

  function build(fig, az, el, v) {
    const P = poseP(fig, az, el);
    const { f, parts } = context(fig.def, P, v);
    fig.def.draw(f, v);
    if (fig.parts && parts.length !== fig.parts.length) throw new Error(`figure "${fig.name}": draw() made ${parts.length} parts at this pose/values, ${fig.parts.length} at rest. Keep the part list fixed; move parts with values instead.`);
    if (fig.parts && parts.some((p, i) => p.layer !== fig.parts[i].layer)) throw new Error(`figure "${fig.name}": a part changed layer with pose/values. Keep layers fixed.`);
    parts.P = P;
    return parts;
  }

  function frameOf(fig) {
    if (!fig.frame) fig.frame = { az: fig.P.azimuth, el: fig.P.elevation, zoom: 1, roll: 0, focus: null, to: null, v: { ...fig.defaults }, drop: null, share: null, t: 0 };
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
    F.t = t;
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

  // landing order: stage, then parts marked first, then painter's order. Halos land with their owner.
  function landingOrder(fig) {
    if (!fig._landing) fig._landing = [...fig.parts].sort((a, b) => a.stage - b.stage || (b.first - a.first) || a.i - b.i).filter((p) => p.count).map((p) => p.i);
    return fig._landing;
  }

  /**
   * Parts land stage by stage. opts:
   *   stages: [beat|mark per stage]   step: beats between parts (1/8)   drop: world units fallen (34)
   *   from: 'above' | 'explode' (fly in along the assembly's explode vector)   preset: 'snappy'
   * Returns { landed, total, stage, perStage: [], stageCount: [] } for counters and labels.
   */
  function assemble(fig, t, o) {
    const C = G.C, F = frameOf(fig);
    F.t = t;
    const step = o.step ?? 0.125, drop = o.drop ?? 34, preset = o.preset || 'snappy';
    const b = C.beatAt(t);
    const startOf = o.stages.map((m) => C.beatOf(m));
    const seen = fig.stageCount.map(() => 0), rel = new Array(fig.parts.length).fill(null);
    landingOrder(fig).forEach((i) => { const p = fig.parts[i]; rel[i] = startOf[p.stage] + step * seen[p.stage]++; });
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
   *   scale: how far (1 = the declared vectors)
   * Returns the mean share (0 together → 1 apart).
   */
  function explode(fig, t, o) {
    const C = G.C, F = frameOf(fig);
    F.t = t;
    const order = o.order || fig.def.explodeOrder || fig.asms;
    const st = o.stagger ?? 0.06, sc = o.scale ?? 1;
    F.share = {};
    let sum = 0;
    order.forEach((name, i) => {
      const out = C.sp(t, C.beatOf(o.at) + i * st, o.preset || 'default');
      const back = o.back != null ? C.spHit(t, C.beatOf(o.back) + (order.length - 1 - i) * st * 0.5, o.backPreset || 'snappy') : 0;
      F.share[name] = (out - back) * sc;
      sum += F.share[name];
    });
    return sum / order.length;
  }

  /** Control values for this frame, e.g. { carriage: 16, needle: 0.4 }. Unset controls use def.controls[*].value. */
  function operate(fig, values) { Object.assign(frameOf(fig).v, values); }

  /**
   * Set the frame directly, without beats (the interactive page, stills, or a film that computes its own values):
   *   { az, el | daz, del, roll, zoom, focus, to, values: {…}, apart: 0–1 (every assembly), shares: { asm: 0–1 }, landed: n, t }
   */
  function pose(fig, o = {}) {
    const F = frameOf(fig), r = resolve(fig, o);
    if (r.az != null) F.az = r.az;
    if (r.el != null) F.el = clamp(r.el, 5, 85);
    if (r.roll != null) F.roll = r.roll;
    if (r.zoom != null) F.zoom = r.zoom;
    if (r.focus) F.focus = r.focus;
    if ('to' in r) F.to = r.to;
    if (o.t != null) F.t = o.t;
    if (o.values) Object.assign(F.v, o.values);
    if (o.apart != null || o.shares) {
      F.share = F.share || {};
      if (o.apart != null) for (const a of fig.asms) F.share[a] = o.apart;
      Object.assign(F.share, o.shares || {});
    }
    if (o.landed != null) {
      const on = new Set(landingOrder(fig).slice(0, Math.round(o.landed)));
      F.drop = fig.parts.map((p) => ({ k: 1, off: [0, 0, 0], o: (p.count ? on.has(p.i) : on.has(p.owner)) ? 1 : 0 }));
    }
    return F;
  }

  // ------------------------------------------------------------------ shaders (deterministic WebGL, registered to the figure)
  // def.shaders = { name: { frag, layer: 'under' | 'between' | 'over', uniforms(ctx) → { uName: number | [..] }, visible(ctx) } }
  // ctx = { t, v, P, fig, offset(asm) → world offset of an assembly this frame, share(asm) }. The fragment shader gets the
  // kit's GLSL prelude (project, onFloor, onWallX/Y, noise, fbm, tonemap, …) at the CURRENT pose, plus vbOf(gl_FragCoord.xy)
  // → the figure's viewBox point under this pixel, and uTime = t. A pure function of its uniforms: no history textures.
  const GL_PRE = `uniform vec4 uA;uniform vec2 uB;uniform vec2 uStage;
vec2 vbOf(vec2 frag){vec2 s=vec2(frag.x,uCanvas.y-frag.y)*(uStage.x/uCanvas.x);return vec2(uA.x*s.x+uA.y*s.y,uA.z*s.x+uA.w*s.y)+uB;}
`;
  function glMount(fig, name, s) {
    const c = document.createElement('canvas');
    c.className = 'anat-gl';
    c.width = fig.SW; c.height = fig.SH;
    Object.assign(c.style, { width: fig.SW + 'px', height: fig.SH + 'px', pointerEvents: 'none' });
    const gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
    const g = { name, s, canvas: c, gl, ok: false };
    if (!gl) return g;
    const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(`figure "${fig.name}" shader "${name}": ${gl.getShaderInfoLog(x)}`); return x; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, k().GLSL_ISO + GL_PRE + s.frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`figure "${fig.name}" shader "${name}": ${gl.getProgramInfoLog(prog)}`);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const where = {};
    g.loc = (n) => (n in where ? where[n] : (where[n] = gl.getUniformLocation(prog, n)));
    g.ok = true;
    return g;
  }
  function glDraw(fig, g, ctx, cam) {
    const gl = g.gl;
    if (!g.ok) return;
    gl.viewport(0, 0, g.canvas.width, g.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (g.s.visible && !g.s.visible(ctx)) return;
    const set = (n, val) => {
      const at = g.loc(n);
      if (at == null) return;
      if (typeof val === 'number') gl.uniform1f(at, val);
      else if (val.length === 2) gl.uniform2f(at, val[0], val[1]);
      else if (val.length === 3) gl.uniform3f(at, val[0], val[1], val[2]);
      else if (val.length === 4) gl.uniform4f(at, val[0], val[1], val[2], val[3]);
      else gl.uniform1fv(at, new Float32Array(val));
    };
    const P = cam.P, a = P.azimuth * RAD, e = P.elevation * RAD;
    set('uCanvas', [g.canvas.width, g.canvas.height]);
    set('uStage', [fig.SW, fig.SH]);
    // stage px → viewBox: undo the camera (translate, rotate, scale), then the mount (x, y, sc)
    const c = Math.cos(cam.r), s = Math.sin(cam.r), q = 1 / (cam.z * fig.sc);
    set('uA', [c * q, s * q, -s * q, c * q]);
    set('uB', [-(c * cam.tx + s * cam.ty) * q - fig.x / fig.sc, -(-s * cam.tx + c * cam.ty) * q - fig.y / fig.sc]);
    set('uView', [fig.SW * q, 0]);   // the kit's pixelOf(): viewBox units per canvas px
    set('uOrigin', P.origin);
    set('uK', P.scale * Math.sqrt(1.6));
    set('uCam', [Math.sin(a), Math.cos(a), Math.sin(e), Math.cos(e)]);
    set('uTime', ctx.t);
    for (const [n, val] of Object.entries(g.s.uniforms ? g.s.uniforms(ctx) : {})) set(n, val);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ------------------------------------------------------------------ paint
  function commit(fig) {
    const F = frameOf(fig), def = fig.def;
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
    const base = near ? parts.map((p) => p.i) : depthOrder(parts, P);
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
      order.forEach((i) => (fig.parts[i].layer === 'front' ? fig.front : fig.back).svg.appendChild(fig.nodes[i]));
      fig.order = order;
    }
    // 3. per part: html (only when it changed), offset and opacity
    const offsets = {};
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
      if (p.count && !(p.asm in offsets)) offsets[p.asm] = off;
      const [sx, sy] = along(P, off);
      put(g, { x: sx, y: sy, o });
    });
    // repaint the whole figure every frame: Chromium's partial raster invalidation leaves pixels (edge anti-aliasing,
    // parts landing at partial opacity) that depend on which frame was painted before (render --verify, the walk).
    // Re-attaching each svg throws its old raster away; the DOM inside is untouched, so this costs a restyle only.
    for (const c of fig.cams) { c.el.removeChild(c.svg); c.el.appendChild(c.svg); }
    // 4. camera: zoom about the focus, which lands on `to`; roll about it too. Every camera layer gets the same transform.
    const fp = mountPointAt(fig, F.focus || fig.center, P);
    const to = F.to || fp;
    const z = F.zoom, r = F.roll * RAD;
    const rx = Math.cos(r) * fp[0] - Math.sin(r) * fp[1], ry = Math.sin(r) * fp[0] + Math.cos(r) * fp[1];
    const tx = to[0] - z * rx, ty = to[1] - z * ry;
    for (const c of fig.cams) put(c.el, { x: tx, y: ty, s: z, r: F.roll, css: { '--anatomy-weight': fx(fig.weight / Math.pow(z, 0.45)) + 'px' } });
    // 5. shaders, in stage space at this camera (the same rounding the transform string uses)
    if (fig.gl.length) {
      const ctx = { t: F.t || 0, v: F.v, fig, P, offset: (a) => offsets[a] || [0, 0, 0], share: (a) => (F.share ? F.share[a] || 0 : 0) };
      const cam = { P, z: +z.toFixed(5), r: +(F.roll.toFixed(3)) * RAD, tx: +tx.toFixed(2), ty: +ty.toFixed(2) };
      for (const g of fig.gl) glDraw(fig, g, ctx, cam);
    }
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
      // stacking decides only where the plans overlap; beside each other, the x / y separation decides (a stacked edge
      // between parts that are apart in plan made sort cycles: tray → blade → bottle → tray)
      let rel = 0;
      const sepX = a[3] <= b[0] + eps || b[3] <= a[0] + eps, sepY = a[4] <= b[1] + eps || b[4] <= a[1] + eps;
      if (!sepX && !sepY && a[5] <= b[2] + eps) rel = -1; else if (!sepX && !sepY && b[5] <= a[2] + eps) rel = 1;   // stacked: lower first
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

  G.ANAT = { state: (fig) => fig.state, mount, camera, assemble, explode, operate, pose, commit, macro, ...PRESETS, DEFS,
    rot: rotP, rotV, boxOf, _build: build, _context: context };
})();
