// Clayzo authoring kit for motion-reel films. A Clayzo shot is a typed animation document rendered by CanvasKit
// (glass, refraction, shaders, dither, masks, 2.5D, vector marks) and composited into the seek(t) film as a
// frame-accurate PNG layer (core.js C.clayzo). This kit keeps the shot on the SAME beat grid, the SAME closed-form
// springs (lib/motion.js track(), baked to one linear key per frame, so retargets keep velocity) and the SAME brand
// tokens (:root in film/index.html) as the rest of the film. One document per format.
//
// A shot lives in clayzo/<shot>/build.mjs and is driven by scripts/clayzo.mjs (never run it by hand):
//
//   import { shot } from '../../scripts/clayzo-kit.mjs';
//   const K = await shot({ name: 'logo', from: 'end', to: 'done' });          // beats or marks, like a scene
//   const ink = K.token('--ink'), accent = K.token('--accent');
//   K.font('display', 'display.woff2', 'Display', 600);                       // from assets/fonts/
//   K.add(K.rect('field', { w: K.W, h: K.H, x: K.W / 2, y: K.H / 2, fill: K.token('--bg') }));
//   K.add(K.text('word', { text: 'Acme', font: 'display', size: 260, color: ink, x: 140, y: K.H / 2 - 160,
//                          pos: K.track([[ 'end', { x: 140, y: K.H } ], [ 'end', { x: 140, y: K.H / 2 - 160 }, 'heavy' ]], { hit: true }) }));
//   K.write();
//
// Coordinates are frame pixels. rect/ellipse/polystar draw CENTRED on (x, y); text and path draw from their top-left.
// Everything animatable takes a plain value or K.track(...). Colours: '#rrggbb', '#rrggbbaa' or K.token('--name').
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  ANIMATION_DOCUMENT_VERSION, assertValidAnimationDocument, constant, parseSvgPath, withComputedRevision,
} from '@clayzo/animation/authoring';

const ROOT = process.cwd();
const require = createRequire(path.join(ROOT, 'package.json'));
const Motion = require(path.join(ROOT, 'film/lib/motion.js'));
const SIZES = { '16x9': [1920, 1080], '1x1': [1080, 1080], '4x5': [1080, 1350], '9x16': [1080, 1920] };
const TPS = 240;

function grid() {
  const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'timeline.json'), 'utf8'));
  const G = fs.existsSync(path.join(ROOT, 'beats.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'beats.json'), 'utf8')) : {};
  const B = G.beats && G.beats.length > 1 ? G.beats : null, P = G.beat || 60 / (TL.bpm || 120), B0 = B ? B[0] : (G.offset || 0);
  const beatOf = (m) => (typeof m === 'string' ? (TL.marks && m in TL.marks ? TL.marks[m] : (() => { throw new Error(`unknown mark "${m}"`); })()) : m);
  const bt = (x) => {                        // identical to core.js bt(): beat → seconds on the measured grid
    const n = beatOf(x);
    if (!B) return B0 + n * P;
    if (n <= 0) return B[0] + n * P;
    const i = Math.floor(n), L = B.length;
    if (i >= L - 1) return B[L - 1] + (n - (L - 1)) * P;
    return B[i] + (n - i) * (B[i + 1] - B[i]);
  };
  return { TL, bt, beatOf };
}

const hex = (s) => {
  const m = /^#?([0-9a-f]{3,8})$/i.exec(String(s).trim());
  if (!m) throw new Error(`colour "${s}": use #rrggbb, #rrggbbaa or K.token('--name')`);
  let h = m[1]; if (h.length <= 4) h = [...h].map((c) => c + c).join('');
  const n = (i) => parseInt(h.slice(i, i + 2), 16) / 255;
  return { r: n(0), g: n(2), b: n(4), a: h.length >= 8 ? n(6) : 1 };
};
const isAnim = (v) => v && typeof v === 'object' && (v.kind === 'constant' || v.kind === 'keyframed');
const anim = (v, map = (x) => x) => (isAnim(v) ? v : constant(map(v)));
const colorAnim = (v) => (isAnim(v) ? v : constant(typeof v === 'string' ? hex(v) : v));

function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), mimeType: 'image/png' };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let p = 2; p < b.length;) {
      const marker = b[p + 1], len = b.readUInt16BE(p + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: b.readUInt16BE(p + 7), height: b.readUInt16BE(p + 5), mimeType: 'image/jpeg' };
      p += 2 + len;
    }
  }
  throw new Error(`${file}: only PNG and JPEG images (export a still from anything else)`);
}

export async function shot({ name, from, to, fps }) {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]; };
  const { TL, bt, beatOf } = grid();
  const fmt = opt('fmt', TL.formats[0]);
  const [W, H] = SIZES[fmt] || (() => { throw new Error(`unknown format ${fmt}`); })();
  const FPS = +(fps || opt('fps', TL.fps || 60));
  const F = TPS / FPS;
  if (!Number.isInteger(F)) throw new Error(`fps ${FPS} does not divide ${TPS} ticks per second`);
  const T0 = bt(from), T1 = bt(to);
  const FRAMES = Math.max(1, Math.round((T1 - T0) * FPS));
  const DUR = FRAMES * F;
  const DIR = path.join(ROOT, 'clayzo', name);
  const pick = (a, b = a, c = b) => (fmt === '16x9' ? a : fmt === '9x16' ? c : b);

  // brand tokens straight from film/index.html :root, so a Clayzo shot can never drift off the style guide
  const css = fs.readFileSync(path.join(ROOT, 'film/index.html'), 'utf8');
  const tokens = Object.fromEntries([...css.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})/g)].map((m) => [m[1], m[2]]));
  const token = (n, alpha) => {
    if (!(n in tokens)) throw new Error(`token ${n} is not a #hex in film/index.html :root (have ${Object.keys(tokens).join(' ')})`);
    const c = hex(tokens[n]); if (alpha != null) c.a = alpha; return c;
  };

  // ---------------------------------------------------------------- time + springs
  const local = (beat) => bt(beat) - T0;                   // seconds inside the shot
  const tick = (sec) => Math.round(sec * FPS) * F;           // snapped to the frame grid
  const leadFor = (preset = 'snappy') => { let tau = 0; while (Motion.step(tau, preset) < 0.5 && tau < 2) tau += 0.001; return Math.max(3 / FPS, tau); };
  let kid = 0;
  /**
   * A value with one or more targets, as core.js C.trk: keys [[beat|mark, value, preset?], ...]; first key = initial value.
   * Values: number, {x,y}, {x,y,z}, {width,height}, or a colour (hex / token; colour channels spring independently,
   * so only spring between tints of ONE hue: a hue-to-hue change is a cut, put it on a hold).
   * opts.hit: lead like C.spHit so the move READS on the beat (anything with an SFX). opts.preset: default preset.
   */
  function track(keys, opts = {}) {
    const preset = opts.preset || 'default';
    const norm = (v) => (typeof v === 'string' ? hex(v) : v);
    const ks = keys.map(([b, v, p]) => [local(b) - (opts.hit ? leadFor(p || preset) : 0), norm(v), p]);
    ks.slice(1).forEach(([tt], i) => { if (tt < -0.5 / FPS) console.warn(`[clayzo] ${name}: a key ${opts.hit ? '(with its hit lead) ' : ''}starts ${(-tt).toFixed(2)} s before the shot: frame 0 shows it mid-move. Start the shot earlier or the move later.`); });
    const first = ks[0][1], fields = typeof first === 'number' ? null : Object.keys(first);
    const at = (t) => (fields
      ? Object.fromEntries(fields.map((f) => [f, Motion.track(t, ks.map(([tt, v, p]) => [tt, v[f] ?? first[f], p]), preset)]))
      : Motion.track(t, ks, preset));
    const id = (opts.id || `k${kid++}`).replace(/[^\w-]/g, '_');   // stable ids: letters, digits, _ and - only
    const vals = Array.from({ length: FRAMES + 1 }, (_, i) => at(i / FPS));
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const round = (v) => (typeof v === 'number' ? +v.toFixed(4) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, +x.toFixed(4)])));
    if (vals.every((v) => same(round(v), round(vals[0])))) return constant(round(vals[0]));
    const kf = [];
    vals.forEach((v, i) => {
      const r = round(v);
      // drop keys in the middle of a hold (prev == this == next); a linear key per moving frame IS the spring
      if (i > 0 && i < FRAMES && same(r, round(vals[i - 1])) && same(r, round(vals[i + 1]))) return;
      kf.push({ id: `${id}-${i}`, tick: i * F, value: r, interpolation: 'linear' });
    });
    kf[kf.length - 1].interpolation = 'hold';
    return { kind: 'keyframed', keyframes: kf };
  }
  /** A value computed from local time t (seconds into the shot), baked one linear key per frame. For derived values
   *  the springs can't express directly, e.g. a stroke width that stays N px while its group scales 40×. Compose
   *  springs inside with K.sample(trackOrKeys, t) or K.Motion.step(t - K.local(beat), preset). */
  function fn(f, opts = {}) {
    const id = (opts.id || `f${kid++}`).replace(/[^\w-]/g, '_'), round = (v) => (typeof v === 'number' ? +v.toFixed(5) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, +x.toFixed(5)])));
    const vals = Array.from({ length: FRAMES + 1 }, (_, i) => round(f(i / FPS)));
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    if (vals.every((v) => same(v, vals[0]))) return constant(vals[0]);
    const kf = [];
    vals.forEach((v, i) => { if (i > 0 && i < FRAMES && same(v, vals[i - 1]) && same(v, vals[i + 1])) return; kf.push({ id: `${id}-${i}`, tick: i * F, value: v, interpolation: 'linear' }); });
    kf[kf.length - 1].interpolation = 'hold';
    return { kind: 'keyframed', keyframes: kf };
  }
  /** Value of a baked track at local time t (linear between keys). */
  function sample(a, t) {
    if (a.kind === 'constant') return a.value;
    const tk = t * TPS, K = a.keyframes;
    if (tk <= K[0].tick) return K[0].value;
    for (let i = 1; i < K.length; i++) if (tk <= K[i].tick) {
      const u = (tk - K[i - 1].tick) / (K[i].tick - K[i - 1].tick), A = K[i - 1].value, B = K[i].value;
      return typeof A === 'number' ? A + (B - A) * u : Object.fromEntries(Object.keys(A).map((k) => [k, A[k] + (B[k] - A[k]) * u]));
    }
    return K[K.length - 1].value;
  }
  /** A value that switches at beats with no in-between (hard cuts, hue flips): steps [[beat, value], ...]. For a node
   *  that is simply on for one window, prefer its in/out beats. */
  function cut(steps, initial = 0) {
    const id = `c${kid++}`, kf = [{ id: `${id}-0`, tick: 0, value: typeof initial === 'string' ? hex(initial) : initial, interpolation: 'hold' }];
    steps.forEach(([b, v], i) => {
      const t = tick(local(b)), value = typeof v === 'string' ? hex(v) : v;
      if (t <= 0) kf[0].value = value; else if (t < DUR) kf.push({ id: `${id}-${i + 1}`, tick: t, value, interpolation: 'hold' });
    });
    return kf.length === 1 ? constant(kf[0].value) : { kind: 'keyframed', keyframes: kf };
  }

  // ---------------------------------------------------------------- nodes
  const assets = {}, nodes = {}, roots = [];
  const v3 = (v, z = 0) => ({ x: v.x ?? 0, y: v.y ?? 0, z: v.z ?? z });
  // a track of {x, y} becomes the {x, y, z} the transform needs (z = 1 for scale, 0 otherwise); numbers → rotation.z
  const vec3 = (a, z = 0) => (a.kind === 'constant' ? constant(typeof a.value === 'number' ? { x: 0, y: 0, z: a.value } : v3(a.value, z))
    : { ...a, keyframes: a.keyframes.map((k) => ({ ...k, value: typeof k.value === 'number' ? { x: 0, y: 0, z: k.value } : v3(k.value, z) })) });
  function base(id, o) {
    const s = o.s ?? 1;
    return {
      id, name: id, visible: true,
      inTick: o.in != null ? Math.max(0, tick(local(o.in))) : 0,
      outTick: o.out != null ? Math.min(DUR, tick(local(o.out))) : DUR,
      opacity: anim(o.o ?? 1),
      transform: {
        position: o.pos ? (isAnim(o.pos) ? vec3(o.pos) : constant(v3(o.pos))) : constant(v3({ x: o.x ?? 0, y: o.y ?? 0 })),
        anchor: o.anchor ? (isAnim(o.anchor) ? vec3(o.anchor) : constant(v3(o.anchor))) : constant(v3({})),
        scale: o.scale ? (isAnim(o.scale) ? vec3(o.scale, 1) : constant(v3({ x: o.scale.x ?? 1, y: o.scale.y ?? 1 }, 1))) : (isAnim(s) ? { ...s, keyframes: s.keyframes.map((k) => ({ ...k, value: { x: k.value, y: k.value, z: 1 } })) } : constant({ x: s, y: s, z: 1 })),
        rotation: o.rot != null ? (isAnim(o.rot) ? vec3(o.rot) : constant({ x: 0, y: 0, z: o.rot })) : constant(v3({})),
        skew: constant({ x: 0, y: 0 }),
      },
      blendMode: o.blend || 'normal',
    };
  }
  const style = (o) => {
    const s = {};
    if (o.fill != null) s.fill = { color: colorAnim(o.fill), opacity: anim(o.fillOpacity ?? 1) };
    if (o.stroke != null) s.stroke = { color: colorAnim(o.stroke), opacity: anim(o.strokeOpacity ?? 1), width: anim(o.strokeWidth ?? 2), lineCap: o.cap || 'round', lineJoin: o.join || 'round', miterLimit: 4 };
    return s;
  };
  const size = (o) => (o.size && isAnim(o.size) ? o.size : constant({ width: o.w, height: o.h }));
  // assets are copied BESIDE the document (clayzo/<shot>/assets/): the GPU export serves only the document's folder,
  // so a ../ path renders on the CPU but silently draws nothing on the GPU (measured: image and text both missing)
  const beside = (file) => {
    if (!fs.existsSync(file)) throw new Error(`missing asset ${path.relative(ROOT, file)}`);
    const rel = path.join('assets', path.relative(path.join(ROOT, 'assets'), file)), dst = path.join(DIR, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    if (!fs.existsSync(dst) || fs.statSync(dst).mtimeMs < fs.statSync(file).mtimeMs) fs.copyFileSync(file, dst);
    return rel.split(path.sep).join('/');
  };
  const put = (n) => { if (nodes[n.id]) throw new Error(`duplicate node id ${n.id}`); nodes[n.id] = n; return n.id; };

  const K = {
    name, fmt, W, H, FPS, F, TPS, FRAMES, DUR, T0, T1, pick, bt, beatOf, local, tick, token, hex, track, fn, sample, cut, constant,
    tokens, Motion, dir: DIR, TL,
    /** beat n after a mark: K.after('end', 1.5) */
    after: (m, n = 0) => beatOf(m) + n,
    /** Paths and viewBox of an SVG in assets/ (a real logo). Flat single-colour marks only; check the sheet. */
    svg(file) {
      const src = fs.readFileSync(path.join(ROOT, 'assets', file), 'utf8');
      const vb = /viewBox="([^"]+)"/.exec(src);
      const [x, y, width, height] = vb ? vb[1].trim().split(/[\s,]+/).map(Number) : [0, 0, +(/width="([\d.]+)/.exec(src) || [])[1], +(/height="([\d.]+)/.exec(src) || [])[1]];
      const tags = [...src.matchAll(/<path\b[^>]*>/g)].map((m) => m[0]);
      const paths = tags.map((t) => (/\sd="([^"]+)"/.exec(t) || [])[1]).filter(Boolean);
      const fillRule = /fill-rule="evenodd"|fillRule="evenodd"/.test(src) ? 'evenodd' : 'nonzero';
      if (/<(circle|rect|polygon|ellipse|line|polyline)\b/.test(src)) console.warn(`[clayzo] ${file}: has shapes other than <path>; only paths are used (convert shapes to paths)`);
      if (/transform=/.test(src)) console.warn(`[clayzo] ${file}: has transform= attributes; they are ignored (flatten the SVG)`);
      if (!paths.length) throw new Error(`${file}: no <path d=...>`);
      return { paths, fillRule, viewBox: { x, y, width, height } };
    },
    /** Draw these node ids at the top level, back to front. */
    add(...ids) { roots.push(...ids.flat()); return K; },
    rect: (id, o) => put({ ...base(id, o), type: 'rect', size: size(o), cornerRadius: anim(o.radius ?? 0), style: style(o) }),
    ellipse: (id, o) => put({ ...base(id, o), type: 'ellipse', size: size(o), style: style(o) }),
    star: (id, o) => put({ ...base(id, o), type: 'polystar', variant: o.variant || 'star', points: anim(o.points ?? 5), innerRadius: anim(o.inner ?? 40), outerRadius: anim(o.outer ?? 80), innerRoundness: anim(o.innerRound ?? 0), outerRoundness: anim(o.outerRound ?? 0), rotationOffset: anim(o.rotOffset ?? 0), style: style(o) }),
    arc: (id, o) => put({ ...base(id, o), type: 'arc', radius: anim(o.radius), startAngle: anim(o.start ?? 0), endAngle: anim(o.end ?? 360), clockwise: o.clockwise ?? true, style: style(o) }),
    /** SVG path data (a real logo: copy its d= and viewBox from assets/brand). trim: { start, end } 0–1 for draw-ons. */
    path(id, o) {
      let { path: p, diagnostics } = parseSvgPath(o.d, { viewBox: o.viewBox, fillRule: o.fillRule, transform: o.transform });
      for (const d of diagnostics) console.warn(`[clayzo] ${id}: ${d.message}`);
      // a partial trim draws straight chords between vertices (a 4-vertex circle is a diamond): subdivide for draw-ons
      if (o.trim || o.subdivide) p = subdivide(p, o.subdivide || 16);
      // measured: the renderer fills evenodd paths as nonzero (a ring draws as a disc). Re-wind holes so nonzero == evenodd.
      if ((o.fillRule || p.fillRule) === 'evenodd') p = evenoddAsNonzero(p);
      const n = { ...base(id, o), type: 'path', path: constant(p), style: style(o) };
      if (o.trim) n.operators = [{ id: `${id}-trim`, type: 'trim', start: anim(o.trim.start ?? 0), end: anim(o.trim.end ?? 1), offset: anim(o.trim.offset ?? 0) }];
      return put(n);
    },
    /** One line of type. font = an id from K.font(). align 'left' at x; 'center' uses box width W at x = 0. */
    text(id, o) {
      return put({ ...base(id, o), type: 'text', box: { width: o.boxW ?? W, height: o.boxH ?? Math.ceil((o.lineHeight ?? o.size * 1.15) * 1.3) },
        wrap: o.wrap || 'none', align: o.align || 'left', verticalAlign: 'top',
        runs: constant([{ text: o.text, fontAssetId: o.font, fontSize: o.size, fontWeight: o.weight ?? assets[o.font]?.weight ?? 400, letterSpacing: 0,
          lineHeight: o.lineHeight ?? Math.round(o.size * 1.15), color: typeof o.color === 'string' ? hex(o.color) : o.color }]),
        ...(o.animators ? { animators: o.animators } : {}) });
    },
    /** A captured screenshot or brand image from assets/ (PNG/JPEG). Draws centred on (x, y). */
    image(id, o) {
      const file = path.join(ROOT, 'assets', o.file);
      if (!assets[o.file]) assets[o.file] = { id: o.file.replace(/[^\w-]/g, '_'), type: 'image', uri: beside(file), ...imageSize(file) };
      const meta = assets[o.file];
      return put({ ...base(id, o), type: 'image', assetId: meta.id, size: o.w ? size(o) : constant({ width: meta.width, height: meta.height }), fit: o.fit || 'cover' });
    },
    group: (id, children, o = {}) => put({ ...base(id, o), type: 'group', children, ...(o.clip ? { clipPathId: o.clip } : {}), ...(o.isolation ? { isolation: true } : {}) }),
    /**
     * Any built-in effect over node `input` (which must NOT also be in add()). params: { name: value } — number,
     * boolean, colour (hex/token), {x,y} point, or K.track(...) of those. Names are checked against effect-parameters.md.
     * kind: glass | refraction | blur | drop-shadow | dithering | duotone | pixelation | mesh-gradient | depth-blur |
     *       color-matrix | brightness-contrast | custom-sksl (o.sksl = shader source; params in uniform order).
     */
    effect(id, kind, input, params = {}, o = {}) {
      const known = EFFECT_PARAMS[kind];
      if (!known) throw new Error(`unknown effect ${kind}`);
      const parameters = Object.entries(params).map(([pname, v]) => {
        if (known.length && !known.includes(pname) && !/^m\d+$/.test(pname)) throw new Error(`${kind} has no parameter "${pname}" (it would silently do nothing). Known: ${known.join(', ')}`);
        const raw = isAnim(v) ? (v.kind === 'constant' ? v.value : v.keyframes[0].value) : v;
        const pid = `${id}-${pname}`;
        if (typeof raw === 'boolean') return { id: pid, name: pname, valueType: 'boolean', value: anim(v) };
        if (typeof raw === 'string' || (raw && typeof raw === 'object' && 'r' in raw)) return { id: pid, name: pname, valueType: 'color', value: colorAnim(v) };
        if (raw && typeof raw === 'object') return { id: pid, name: pname, valueType: 'point', value: anim(v), minimum: { x: -1e5, y: -1e5 }, maximum: { x: 1e5, y: 1e5 } };
        return { id: pid, name: pname, valueType: 'number', value: anim(v), minimum: -1e5, maximum: 1e5 };
      });
      const shader = kind === 'custom-sksl' || ['glass', 'refraction', 'dithering', 'duotone', 'pixelation', 'mesh-gradient'].includes(kind);
      return put({ ...base(id, o), type: 'effect', inputId: input, effect: kind, parameters,
        ...(o.sksl ? { implementation: o.sksl } : {}),
        capability: { requires: [shader ? 'runtime-effect' : 'image-filter'], fallback: 'passthrough', maxTemporarySurfaces: 1 } });
    },
    /** Font file in assets/fonts/ (woff2/ttf/otf). Use the brand's real faces, the same files film/index.html uses. */
    font(id, file, family, weight = 400) {
      assets[id] = { id, type: 'font', uri: beside(path.join(ROOT, 'assets/fonts', file)), family, style: 'normal', weight };
      return id;
    },
    /** Show `content` only where `matte` is (alpha) or is not (alpha-inverted): spotlights, cut-outs. Neither goes in
     *  add(); the matte node does. Locks the shot to CanvasKit, which is what export uses anyway. */
    matte: (id, content, matteId, mode = 'alpha', o = {}) => put({ ...base(id, o), type: 'matte', contentId: content, matteId, mode }),
    raw: (n) => put(n),
    /** Validate, stamp and write clayzo/<shot>/<fmt>.json. */
    write() {
      const comp = { id: 'main', name, width: W, height: H, durationTicks: DUR, nodes, rootNodeIds: roots };
      const missing = roots.filter((r) => !nodes[r]); if (missing.length) throw new Error(`add() names unknown nodes: ${missing}`);
      const doc = withComputedRevision({
        version: ANIMATION_DOCUMENT_VERSION, id: `${name}-${fmt}`, revision: '', name: `${name} ${fmt}`,
        canvas: { width: W, height: H, pixelAspectRatio: 1, backgroundColor: { r: 0, g: 0, b: 0, a: 0 } },
        timing: { ticksPerSecond: TPS, frameRate: { numerator: FPS, denominator: 1 }, durationTicks: DUR, displayStartTick: 0 },
        assets: Object.fromEntries(Object.values(assets).map((a) => [a.id, a])), compositions: { main: comp }, rootCompositionId: 'main',
        components: {}, markers: [], capabilities: { required: [], optional: [], unsupportedPolicy: 'warn' },
      });
      try { assertValidAnimationDocument(doc); } catch (e) {
        const d = e.diagnostics || [];
        console.error(`[clayzo] ${name} ${fmt}: ${d.length} validation errors` + d.slice(0, 8).map((x) => `\n  ${x.path}: ${x.message}`).join('') + (d.length > 8 ? `\n  … ${d.length - 8} more` : ''));
        process.exit(1);
      }
      fs.mkdirSync(DIR, { recursive: true });
      const out = path.join(DIR, `${fmt}.json`);
      fs.writeFileSync(out, JSON.stringify(doc));
      fs.writeFileSync(path.join(DIR, `${fmt}.meta.json`), JSON.stringify({ name, fmt, from, to, fromBeat: beatOf(from), toBeat: beatOf(to), t0: T0, t1: T1, fps: FPS, frames: FRAMES, revision: doc.revision }, null, 2));
      console.log(`clayzo/${name}/${fmt}.json  ${Object.keys(nodes).length} nodes  ${FRAMES} frames @ ${FPS} fps  ${(T1 - T0).toFixed(2)} s  ${doc.revision.slice(0, 19)}`);
      return out;
    },
  };
  return K;
}

// parameter names each built-in effect reads (references/effect-parameters.md, generated from the renderer)
const EFFECT_PARAMS = {
  blur: ['radius', 'sigmaX', 'sigmaY'],
  'drop-shadow': ['blur', 'color', 'offsetX', 'offsetY'],
  'depth-blur': ['focalDepth', 'focusRange', 'maxBlur'],
  'color-matrix': [],
  'brightness-contrast': ['brightness', 'contrast'],
  glass: ['tint', 'blurRadius', 'refraction', 'refractionStrength', 'chromatic', 'fresnel', 'roughness', 'ior', 'thickness', 'specular'],
  refraction: ['center', 'strength', 'radius', 'chromatic', 'noiseScale'],
  dithering: ['focus', 'amount', 'levels', 'scale', 'focusRadius', 'focusScale', 'focusAmount'],
  duotone: ['shadow', 'highlight', 'threshold', 'contrast'],
  pixelation: ['cellSize'],
  'mesh-gradient': ['point0', 'point1', 'point2', 'point3', 'color0', 'color1', 'color2', 'color3', 'phase'],
  'custom-sksl': [],
};

// cubic segments → n sub-curves each (exact: same curve, more vertices), so trim and morphs follow the curve
function subdivide(p, n) {
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const cub = (P, t) => { const u = 1 - t, f = (k) => u * u * u * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t * t * t * P[3][k]; return { x: f('x'), y: f('y') }; };
  const der = (P, t) => { const u = 1 - t, f = (k) => 3 * u * u * (P[1][k] - P[0][k]) + 6 * u * t * (P[2][k] - P[1][k]) + 3 * t * t * (P[3][k] - P[2][k]); return { x: f('x'), y: f('y') }; };
  const contours = p.contours.map((c) => {
    const V = c.vertices, L = V.length, segs = c.closed ? L : L - 1;
    if (L < 2) return c;
    // each segment becomes m sub-curves: points B(t_k), tangents ±B'(t_k)·dt/3 (exact cubic sub-division)
    const pieces = [];
    for (let i = 0; i < segs; i++) {
      const a = V[i], b = V[(i + 1) % L];
      const P = [a.point, add(a.point, a.outTangent), add(b.point, b.inTangent), b.point];
      const straight = !a.outTangent.x && !a.outTangent.y && !b.inTangent.x && !b.inTangent.y;
      const m = straight ? 1 : n, dt = 1 / m, sc = (v) => ({ x: v.x * dt / 3, y: v.y * dt / 3 }), neg = (v) => ({ x: -v.x, y: -v.y });
      for (let k = 0; k < m; k++) {
        const t0 = k * dt, t1 = (k + 1) * dt;
        pieces.push({ from: cub(P, t0), out: straight ? { x: 0, y: 0 } : sc(der(P, t0)), into: straight ? { x: 0, y: 0 } : neg(sc(der(P, t1))), to: cub(P, t1) });
      }
    }
    const verts = pieces.map((pc, j) => ({ point: pc.from, outTangent: pc.out,
      inTangent: j > 0 ? pieces[j - 1].into : c.closed ? pieces[pieces.length - 1].into : V[0].inTangent }));
    if (!c.closed) { const last = pieces[pieces.length - 1]; verts.push({ point: last.to, inTangent: last.into, outTangent: V[L - 1].outTangent }); }
    return { closed: c.closed, vertices: verts };
  });
  const { svgSource, ...rest } = p;
  return { ...rest, contours };
}

// Re-wind contours so the nonzero rule gives the evenodd result: a contour nested inside an odd number of others winds
// opposite to the outermost ones. Nesting is tested on a fine polygon of each contour.
function evenoddAsNonzero(p) {
  const fine = subdivide({ contours: p.contours }, 8).contours.map((c) => c.vertices.map((v) => v.point));
  const area = (pts) => pts.reduce((a, q, i) => { const r = pts[(i + 1) % pts.length]; return a + q.x * r.y - r.x * q.y; }, 0) / 2;
  const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };
  const reverse = (c) => {
    const V = c.vertices.slice().reverse().map((v) => ({ point: v.point, inTangent: v.outTangent, outTangent: v.inTangent }));
    return { ...c, vertices: V };
  };
  const contours = p.contours.map((c, i) => {
    if (!c.closed || fine[i].length < 3) return c;
    const depth = fine.reduce((d, poly, j) => d + (j !== i && poly.length > 2 && inside(fine[i][0], poly) ? 1 : 0), 0);
    const want = depth % 2 === 0 ? 1 : -1, has = Math.sign(area(fine[i])) || 1;
    return want === has ? c : reverse(c);
  });
  return { ...p, contours, fillRule: 'nonzero' };
}
