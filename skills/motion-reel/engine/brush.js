// Brush lane: natural media (pencil, charcoal, marker, watercolour, hatching) from p5.brush (MIT, acamposuribe/p5.brush,
// standalone build in film/vendor/brush.js) as a deterministic film layer. Reference: reference/BRUSH.md.
//
// Every mark is PAINTED ONCE at full length into its own cached layer, with its own seed, then REVEALED per frame by a
// mask that follows the pen (stroke), blooms (fill) or sweeps (hatch). p5.brush re-lays a stroke's grain whenever its
// path grows, so drawing a prefix each frame would boil; painting once keeps the texture still while the pen moves.
// Optional boil: k pre-painted variants cycled at a fixed rate, the hand-drawn animation look, still a function of t.
//
//   build(root, S)  S.art = BRUSH.mount(root, { x, y, w, h, scale: 3, paper: '#fbfaf7' })   (paper: default the film's --bg)
//                   S.art.stroke('rim', points, { brush: '2B', color: '#222', weight: 1.2, curvature: 0.5 })
//                   S.art.fill('wash', polygon, { color: '#c8553d', opacity: 150, bleed: 0.25, texture: [0.45, 0.4] })
//                   S.art.hatch('shade', polygon, { dist: 9, angle: 50, brush: 'HB', color: '#3a2d2a' })
//   run(t, b, S)    BRUSH.reveal(S.art, 'rim', C.seg(t, 0, 2))                  pen travels 0 → 1 of the path
//                   BRUSH.reveal(S.art, 'wash', C.sp(t, 4.5, 'heavy'), { from: 'bottom' })
//                   BRUSH.commit(S.art)                                         paint this frame (call last)
(() => {
  const G = window;
  const LIB = () => G.brush || (() => { throw new Error('p5.brush missing: film/index.html must load vendor/brush.js before brush.js'); })();
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  // one hidden WebGL canvas shared by every brush layer in the film. p5.brush's canvas has no usable transparency, so
  // marks are painted as pigment on white and MULTIPLIED onto the layer's paper: white changes nothing, overlapping
  // washes darken like real watercolour. scaleBrushes() multiplies the current size, so it is applied relative.
  let GL = null, SCALED = 1;
  // Every layer in mount order. p5.brush keeps global state between paints (scale, field, hatch and fill settings),
  // so the ORDER marks are painted in changes how they look. Painting lazily on first show made a cold seek into a
  // shot differ from arriving there frame by frame (seen as hatching that vanished on parallel renders). All marks
  // are painted once, in mount and declaration order, on the first commit: the same order whatever t comes first.
  const LAYERS = []; let PAINTED = 0;
  function scaleTo(s) { if (Math.abs(s - SCALED) > 1e-9) { LIB().scaleBrushes(s / SCALED); SCALED = s; } }
  function glCanvas(W, H) {
    if (GL && GL.width === W && GL.height === H) return GL;
    GL = document.createElement('canvas'); GL.width = W; GL.height = H;
    LIB().load(GL);
    return GL;
  }

  /** A brush layer at { x, y, w, h } on stage. o.scale: brush size (scaleBrushes; 3 suits ~600 px of art), o.seed */
  function mount(root, o = {}) {
    const W = o.w || C.W, H = o.h || C.H;
    const css = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    const L = { W, H, x: o.x || 0, y: o.y || 0, seed: o.seed ?? 1, scale: o.scale ?? 3, paper: o.paper || css || '#ffffff', marks: [], byId: {}, frame: {} };
    L.cv = document.createElement('canvas'); L.cv.width = W; L.cv.height = H;
    Object.assign(L.cv.style, { position: 'absolute', left: L.x + 'px', top: L.y + 'px', width: W + 'px', height: H + 'px' });
    L.cv.setAttribute('data-texture', '');
    root.appendChild(L.cv);
    L.ctx = L.cv.getContext('2d');
    L.tmp = document.createElement('canvas'); L.tmp.width = W; L.tmp.height = H; L.tctx = L.tmp.getContext('2d');
    const add = (kind) => (id, geo, opt = {}) => {
      if (L.byId[id]) throw new Error(`brush mark "${id}" defined twice`);
      const m = { id, kind, geo, o: opt, variants: null };
      L.marks.push(m); L.byId[id] = m;
      return L;
    };
    L.stroke = add('stroke');   // geo: [[x, y, pressure?], …] a spline through the points
    L.fill = add('fill');       // geo: polygon [[x, y], …] watercolour fill
    L.wash = add('wash');       // geo: polygon, flat wash (no watercolour simulation)
    L.hatch = add('hatch');     // geo: polygon, hatched
    L.mass = add('mass');       // geo: polygon, dry-media massing (crayon, pastel)
    L.flow = add('flow');       // geo: [x, y, length, dir], a line along the active field (o.field)
    if (C.reg) C.reg(L.cv);
    LAYERS.push(L);
    return L;
  }

  // paint one mark (one variant) at full length into its own canvas, cropped to the layer
  function paint(L, m, v) {
    const B = LIB(), o = m.o;
    glCanvas(L.W, L.H);
    scaleTo(L.scale);
    B.angleMode(B.DEGREES);
    B.seed(hash(`${L.seed}:${m.id}:${v}`)); B.noiseSeed(hash(`${L.seed}:${m.id}:${v}:n`));
    B.clear('#ffffff');
    B.push();
    B.translate(-L.W / 2, -L.H / 2);
    B.noStroke(); B.noFill(); B.noHatch(); B.noWash(); if (B.noMass) B.noMass(); B.noField();
    if (o.field) B.field(o.field);
    if (o.wiggle) B.wiggle(o.wiggle);
    if (m.kind === 'stroke') { B.set(o.brush || 'HB', o.color || '#222', o.weight ?? 1); B.spline(m.geo, o.curvature ?? 0.5); }
    else if (m.kind === 'flow') { B.set(o.brush || 'HB', o.color || '#222', o.weight ?? 1); B.flowLine(...m.geo); }
    else if (m.kind === 'fill') { B.fill(o.color || '#c8553d', o.opacity ?? 140); B.fillBleed(o.bleed ?? 0.2, o.bleedDir); const tx = o.texture || [0.4, 0.4]; B.fillTexture(tx[0], tx[1]); B.polygon(m.geo); }
    else if (m.kind === 'wash') { B.wash(o.color || '#c8553d', o.opacity ?? 140); B.polygon(m.geo); }
    else if (m.kind === 'hatch') { B.hatch(o.dist ?? 8, o.angle ?? 45, { rand: o.rand ?? 0.1, continuous: o.continuous, gradient: o.gradient }); B.hatchStyle(o.brush || 'HB', o.color || '#222', o.weight ?? 0.8); B.polygon(m.geo); }
    else if (m.kind === 'mass') { B.mass(o.brush || 'pastel', o.color || '#4b6cb7', { strength: o.strength ?? 0.8, precision: o.precision, gradient: o.gradient }); B.polygon(m.geo); }
    if (o.outline && m.kind !== 'stroke' && m.kind !== 'flow') { B.noFill(); B.noHatch(); B.noWash(); B.set(o.outline.brush || 'HB', o.outline.color || '#222', o.outline.weight ?? 1); B.polygon(m.geo); }
    B.pop();
    B.render();
    const c = document.createElement('canvas'); c.width = L.W; c.height = L.H;
    c.getContext('2d').drawImage(GL, 0, 0);
    return c;
  }
  // variants are painted by paintAll() on the first commit, in a fixed order; this only picks the boil variant
  function variant(L, m, t) {
    const k = Math.max(1, m.o.boil || 1);
    if (!m.variants) m.variants = Array.from({ length: k }, (_, v) => paint(L, m, v));
    if (k === 1) return m.variants[0];
    const fps = m.o.boilFps ?? 10;
    return m.variants[Math.floor(t * fps + 1e-6) % k];
  }

  /**
   * Show mark `id` at progress p (0 → 1) this frame. opts by kind:
   *   stroke/flow: { width } of the pen mask in px (default 7 × weight × scale); the mask follows the path from its start
   *   fill/wash/mass: { from: 'bottom'|'top'|'left'|'right'|[x, y] (bloom from a point, default the centroid), soft: px }
   *   hatch: { from: 'left'|'right'|'top'|'bottom' } a sweep across the polygon
   *   any: { o } overall opacity (a mark never only fades in: pair it with a reveal)
   */
  function reveal(L, id, p, opts = {}) {
    if (!L.byId[id]) throw new Error(`no brush mark "${id}"`);
    L.frame[id] = { p: clamp(p), opts };
  }

  const bbox = (pts) => { const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  function prefixPath(ctx, pts, p) {
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const want = L[L.length - 1] * p;
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      if (L[i] <= want) { ctx.lineTo(pts[i][0], pts[i][1]); continue; }
      const k = (want - L[i - 1]) / (L[i] - L[i - 1] || 1);
      ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k);
      break;
    }
  }
  // a dense polyline along the spline the brush drew (Catmull-Rom through the points), so the mask hugs the curve
  function dense(pts, n = 12) {
    if (pts.length < 3) return pts;
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let s = 0; s < n; s++) {
        const u = s / n, u2 = u * u, u3 = u2 * u;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function paintAll() {
    for (const L of LAYERS) for (const m of L.marks) {
      const k = Math.max(1, m.o.boil || 1);
      if (!m.variants) m.variants = Array.from({ length: k }, (_, v) => paint(L, m, v));
    }
    PAINTED = LAYERS.reduce((n, L) => n + L.marks.length, 0);
  }

  function commit(L, t = G.__t || 0) {
    if (PAINTED !== LAYERS.reduce((n, l) => n + l.marks.length, 0)) paintAll();
    const ctx = L.ctx, tc = L.tctx;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = L.paper; ctx.fillRect(0, 0, L.W, L.H);
    for (const m of L.marks) {
      const f = L.frame[m.id];
      if (!f || f.p <= 0.0005) continue;
      const img = variant(L, m, t), o = f.opts;
      ctx.globalAlpha = o.o ?? 1;
      ctx.globalCompositeOperation = m.o.blend || 'multiply';
      if (f.p >= 0.9995) { ctx.drawImage(img, 0, 0); continue; }
      // masked reveal on the scratch canvas: draw the mark, keep only the mask. Every mask sets its own fill: the scratch
      // context is shared, and a gradient left by an earlier soft reveal (maybe in another frame) must never leak in.
      tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, L.W, L.H); tc.drawImage(img, 0, 0);
      tc.globalCompositeOperation = 'destination-in'; tc.beginPath();
      if (m.kind === 'stroke' || m.kind === 'flow') {
        const pts = m.kind === 'stroke' ? (m._dense ||= dense(m.geo)) : null;
        tc.lineCap = 'round'; tc.lineJoin = 'round';
        tc.lineWidth = o.width ?? 7 * (m.o.weight ?? 1) * L.scale;
        if (pts) prefixPath(tc, pts, f.p);
        tc.strokeStyle = '#000'; tc.stroke();
      } else {
        const [x0, y0, x1, y1] = bbox(m.geo), soft = o.soft ?? 0, from = o.from || (m.kind === 'hatch' ? 'left' : 'center');
        if (Array.isArray(from) || from === 'center') {
          const c = Array.isArray(from) ? from : [(x0 + x1) / 2, (y0 + y1) / 2];
          const r = Math.hypot(Math.max(c[0] - x0, x1 - c[0]), Math.max(c[1] - y0, y1 - c[1])) * f.p;
          if (soft) { const g = tc.createRadialGradient(c[0], c[1], Math.max(0, r - soft), c[0], c[1], r); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); tc.fillStyle = g; tc.fillRect(0, 0, L.W, L.H); }
          else { tc.fillStyle = '#000'; tc.arc(c[0], c[1], Math.max(0.01, r), 0, Math.PI * 2); tc.fill(); }
        } else {
          const pad = 40, X0 = x0 - pad, Y0 = y0 - pad, X1 = x1 + pad, Y1 = y1 + pad;
          const r = from === 'bottom' ? [X0, Y1 - (Y1 - Y0) * f.p, X1, Y1] : from === 'top' ? [X0, Y0, X1, Y0 + (Y1 - Y0) * f.p]
            : from === 'right' ? [X1 - (X1 - X0) * f.p, Y0, X1, Y1] : [X0, Y0, X0 + (X1 - X0) * f.p, Y1];
          tc.fillStyle = '#000'; tc.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); tc.fill();
        }
      }
      ctx.drawImage(L.tmp, 0, 0);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    L.frame = {};
  }

  G.BRUSH = { mount, reveal, commit, hash };
})();
