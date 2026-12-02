// Spot plate with a feeler-blade fan, ported from the anatomy skill's examples/spot-plate for film. The merge blade swings the fan; each pair of glass drops runs together once merge passes its gap.
// Six channels each hold a pair of glass drops (R30 + R22) at gaps 4…44. Each pair is ONE distance field (a smooth union
// whose reach is set by merge), contoured by marching squares, so a pair closer than merge runs together into one piece of
// glass with a neck. Part list stays fixed: two drop slots per channel; a joined pair is drawn whole in the first slot and
// the second slot is empty (valid, no NaN). The fan: six feeler blades (one per gap) and the merge blade on one pivot;
// each feeler follows the merge blade until it reaches its own stop. Everything is a pure function of v.merge and the pose.

(() => {   // private scope: templates are checked together in one context
// ------------------------------------------------------------------ rig (upstream rig.ts)
const RADII = [30, 22], [RA, RB] = RADII;
const GAPS = [4, 10, 16, 24, 32, 44], ROWS = GAPS.length, FAR = GAPS[ROWS - 1];
const MERGE = 20, MERGE_LEAST = 0, MERGE_MOST = 48;
const UNIFORM = 2, SIDE = 0.35, FACING = 0.65, DEPTH = 0.25;
const spanOf = (gap) => RA + gap + RB;
const reachOf = (merge) => merge * UNIFORM;
const roundMerge = (merge) => Math.min(MERGE_MOST, Math.max(MERGE_LEAST, Math.round(merge)));
const joinedAt = (merge) => GAPS.filter((gap) => gap < merge);

// one pair, one field: the smooth union of two discs whose blend reaches further across the gap than around the sides
function fieldOf(gap, merge) {
  const span = spanOf(gap), most = reachOf(merge);
  return (u, v) => {
    const qu = u - span;
    const la = Math.sqrt(u * u + v * v), lb = Math.sqrt(qu * qu + v * v);
    const a = la - RA, b = lb - RB;
    const nearest = a < b ? a : b;
    if (most <= 0) return nearest;
    const spread = a < b ? b - a : a - b;
    if (spread >= most) return nearest;
    const raw = 0.5 - (0.5 * (u * qu + v * v)) / Math.max(la * lb, 0.0001);
    const facing = raw < 0 ? 0 : raw > 1 ? 1 : raw;
    const reach = most * (SIDE + FACING * facing);
    const h = Math.max(reach - spread, 0) / reach;
    return nearest - h * h * reach * DEPTH;
  };
}

const MARGIN = 6, PITCH = 84;
const WELL_HALF = RA + MARGIN, BIG_Y = MARGIN + RA, DATUM_Y = BIG_Y + RA;
const WELL_D = DATUM_Y + FAR + 2 * RB + MARGIN, BORDER = 14;
const COLS = 3, ROW_RIM = 16;
const rowX = (row) => (row % COLS) * PITCH;
const rowY = (row) => Math.floor(row / COLS) * (WELL_D + ROW_RIM);
const WELLS = GAPS.map((_, row) => ({ x: rowX(row) - WELL_HALF, y: rowY(row), w: WELL_HALF * 2, d: WELL_D, r: WELL_HALF }));
const TRAY = { x: -WELL_HALF - BORDER, y: -BORDER, w: rowX(COLS - 1) + (WELL_HALF + BORDER) * 2, d: rowY(ROWS - 1) + WELL_D + BORDER * 2, r: 16 };
const TRAY_H = 13, WELL_SINK = 3, FLOOR = TRAY_H - WELL_SINK, THICK = 8;

const DECK = { x: TRAY.x + TRAY.w + 10, y: TRAY.y, w: 172, d: TRAY.d, r: 12 }, DECK_H = 6;
const PIVOT = [DECK.x + 22, DECK.y + DECK.d / 2 + 6];
const BLADE_LONG = 104, LEAD_LONG = 113, STOP_R = 111, SCALE_R = 120, SWEEP = 180;
const WASHER_H = 0.8, STACK_Z = DECK_H + WASHER_H, LEAD_H = 1.1;
const thicknessOf = (gap) => 0.45 + gap / 20;
const BLADE_Z = (() => { const out = []; let z = STACK_Z; for (const gap of GAPS) { out.push(z); z += thicknessOf(gap) + 0.12; } out.push(z); return out; })();
const STACK_TOP = BLADE_Z[ROWS] + LEAD_H;
const angleOf = (merge) => (Math.min(Math.max(merge, MERGE_LEAST), MERGE_MOST) / MERGE_MOST) * SWEEP;

const BOTTLE = [DECK.x + DECK.w - 33, DECK.y + 35], BOTTLE_TOP = DECK_H + 64;
const BASE = { x: TRAY.x - 14, y: TRAY.y - 14, w: DECK.x + DECK.w + 14 - (TRAY.x - 14), d: TRAY.d + 28, r: 10 };
const BASE_H = 10, FOOT_H = 5;
const RAD = Math.PI / 180;
const SORT_TOP = BOTTLE_TOP + 20;   // see the tray's box in draw()

// ------------------------------------------------------------------ drops (upstream drops.ts): field → rings, plan only
const STEP = 2, FINE = 0.5, FINE_HALF = 6, NUDGE = -0.05, KISS = 0.75;
const WINDOW = 4, BEND = 0.3, BEVEL = 2.2, TAPER = 10, SHADES = 4, STRIP = 8, SHINE_IN = 3.4, SHINE_FACING = 0.82;
const FADE_SHARE = 0.3, FADE_MOST = 9, FADE_STEPS = 6;
const keyOf = (merge) => Math.round(merge * 4);

function ticksOf(centre, before, after) {
  const ticks = [];
  for (let k = -Math.ceil(before / STEP); k <= Math.ceil(after / STEP); k++) if (Math.abs(k * STEP) > FINE_HALF) ticks.push(centre + k * STEP);
  const fine = Math.round(FINE_HALF / FINE);
  for (let k = -fine; k <= fine; k++) ticks.push(centre + k * FINE);
  return Float64Array.from(ticks.sort((a, b) => a - b));
}
function sample(field, gap) {
  const middle = RA + gap / 2;
  const us = ticksOf(middle, middle + RA + 6, spanOf(gap) + RB + 6 - middle);
  const vs = ticksOf(0, RA + 6, RA + 6);
  const nx = us.length, ny = vs.length, values = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    const mirror = ny - 1 - j;
    if (mirror < j) { values.copyWithin(j * nx, mirror * nx, mirror * nx + nx); continue; }
    for (let i = 0; i < nx; i++) values[j * nx + i] = field(us[i], vs[j]);
  }
  return { values, us, vs };
}
const SEGMENTS = { 1: [[3, 2]], 2: [[2, 1]], 3: [[3, 1]], 4: [[0, 1]], 6: [[0, 2]], 7: [[3, 0]], 8: [[3, 0]], 9: [[0, 2]], 11: [[0, 1]], 12: [[3, 1]], 13: [[2, 1]], 14: [[3, 2]] };
// marching squares, ambiguous saddles resolved by the cell centre
function contours({ values, us, vs }, level) {
  const nx = us.length, ny = vs.length;
  const at = (i, j) => values[j * nx + i];
  const links = new Map(), points = new Map();
  const pointOf = (id) => {
    if (points.has(id)) return;
    const cell = id >> 1, i = cell % nx, j = (cell - i) / nx, down = id & 1;
    const a = at(i, j), b = down ? at(i, j + 1) : at(i + 1, j);
    const t = Math.min(Math.max((level - a) / (b - a), 0), 1);
    points.set(id, down ? [us[i], vs[j] + (vs[j + 1] - vs[j]) * t] : [us[i] + (us[i + 1] - us[i]) * t, vs[j]]);
  };
  const link = (a, b) => {
    pointOf(a); pointOf(b);
    if (!links.has(a)) links.set(a, []);
    if (!links.has(b)) links.set(b, []);
    links.get(a).push(b); links.get(b).push(a);
  };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const tl = at(i, j), tr = at(i + 1, j), br = at(i + 1, j + 1), bl = at(i, j + 1);
    const code = (tl < level ? 8 : 0) | (tr < level ? 4 : 0) | (br < level ? 2 : 0) | (bl < level ? 1 : 0);
    if (code === 0 || code === 15) continue;
    const edges = [(j * nx + i) * 2, ((j * nx + i + 1) * 2) | 1, ((j + 1) * nx + i) * 2, ((j * nx + i) * 2) | 1];
    let pairs = SEGMENTS[code];
    if (!pairs) {
      const centre = (tl + tr + br + bl) / 4 < level;
      if (code === 5) pairs = centre ? [[3, 0], [2, 1]] : [[0, 1], [3, 2]];
      else pairs = centre ? [[0, 1], [3, 2]] : [[3, 0], [2, 1]];
    }
    for (const [a, b] of pairs) link(edges[a], edges[b]);
  }
  const seen = new Set(), found = [];
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const ring = [];
    let previous = -1, current = start;
    while (!seen.has(current)) {
      seen.add(current);
      ring.push(points.get(current));
      const next = links.get(current).find((c) => c !== previous && !seen.has(c));
      if (next === undefined) break;
      previous = current; current = next;
    }
    if (ring.length > 3) found.push(ring);
  }
  return found;
}
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const first = points[0], last = points[points.length - 1];
  const dx = last[0] - first[0], dy = last[1] - first[1], length = Math.hypot(dx, dy) || 1;
  let worst = 0, index = 0;
  for (let s = 1; s < points.length - 1; s++) {
    const p = points[s], off = Math.abs((p[0] - first[0]) * dy - (p[1] - first[1]) * dx) / length;
    if (off > worst) { worst = off; index = s; }
  }
  if (worst <= tolerance) return [first, last];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}
function simplifyRing(ring, tolerance) {
  let far = 0, best = 0;
  for (let i = 1; i < ring.length; i++) { const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]); if (d > best) { best = d; far = i; } }
  const one = simplify(ring.slice(0, far + 1), tolerance), two = simplify([...ring.slice(far), ring[0]], tolerance);
  return [...one.slice(0, -1), ...two.slice(0, -1)];
}
function signedArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i++) { const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length]; area += ax * by - bx * ay; }
  return area / 2;
}
const oriented = (points) => (signedArea(points) < 0 ? [...points].reverse() : points);
function runsOf(flags, want) {
  const count = flags.length, runs = [];
  const start = flags.findIndex((flag, i) => flag !== flags[(i + count - 1) % count]);
  if (start < 0) return flags[0] === want ? [Array.from({ length: count + 1 }, (_, i) => i % count)] : [];
  let run = null;
  for (let s = 0; s < count; s++) {
    const i = (start + s) % count;
    if (flags[i] === want) { if (!run) run = [i]; run.push((i + 1) % count); } else if (run) { runs.push(run); run = null; }
  }
  if (run) runs.push(run);
  return runs;
}
const ease = (t) => t * t * (3 - 2 * t);

// The pair's rings in world plan coordinates, for one quantized merge. A pure function of (row, key): memoised because
// the camera moves far more often than merge does (the cache can only ever return what the same inputs would build).
const RING_CACHE = new Map();
function pairOf(row, merge) {
  const gap = GAPS[row], plain = gap >= 2 * merge;
  const key = row * 1000 + (plain ? 999 : keyOf(merge));
  if (RING_CACHE.has(key)) return RING_CACHE.get(key);
  const exact = plain ? 0 : keyOf(merge) / 4;
  const field = fieldOf(gap, exact);
  const kiss = !plain && keyOf(merge) === gap * 4;
  const level = kiss ? field(RA + gap / 2, KISS) : NUDGE;
  const found = contours(sample(field, gap), level).map((r) => simplifyRing(r, 0.06));
  const x0 = rowX(row), y0 = rowY(row) + BIG_Y;
  const toWorld = ([u, v]) => [x0 + v, y0 + u];
  // slot 0 holds the ring around drop A (u = 0) or the whole joined piece; slot 1 holds drop B or nothing
  const meanU = (r) => r.reduce((s, p) => s + p[0], 0) / r.length;
  const sorted = found.slice().sort((a, b) => b.length - a.length).slice(0, 2).sort((a, b) => meanU(a) - meanU(b));
  const out = { gap, joined: gap < exact && found.length === 1, whole: found.length === 1, slots: [sorted[0] || null, sorted[1] || null].map((r) => (r ? r.map(toWorld) : null)) };
  if (RING_CACHE.size > 600) RING_CACHE.delete(RING_CACHE.keys().next().value);
  RING_CACHE.set(key, out);
  return out;
}

// ------------------------------------------------------------------ glass at a pose (upstream solidOf, hidden lines and all)
function glassOf(ring, z, height, occlude, K, P) {
  const { sinA, cosA, sinE, cosE } = K.cameraOf(P);
  const VIEW = [cosA, sinA], LIGHT = [-sinA, cosA], CLIMB = sinE / cosE;
  const iso = (p) => K.iso(p, P), pathOf = K.pathOf;
  const count = ring.length, counter = signedArea(ring) > 0;
  const normals = ring.map(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % count], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
    return counter ? [dy / l, -dx / l] : [-dy / l, dx / l];
  });
  const facing = normals.map(([nx, ny]) => nx * VIEW[0] + ny * VIEW[1] > 1e-9);
  const top = ring.map(([x, y]) => iso([x, y, z + height]));
  const bottom = ring.map(([x, y]) => iso([x, y, z]));
  // a point at height z hides behind the glass top if walking toward the viewer crosses the outline before it climbs out
  let hidden = null;
  if (occlude) {
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), tz = z + height;
    const inside = (x, y) => {
      let hit = false;
      for (let i = 0, j = count - 1; i < count; j = i++) if (ys[i] > y !== ys[j] > y && x < ((xs[j] - xs[i]) * (y - ys[i])) / (ys[j] - ys[i]) + xs[i]) hit = !hit;
      return hit;
    };
    hidden = (x, y, pz, edge) => {
      const reach = (tz - pz) / CLIMB;
      if (reach <= 0) return false;
      if (inside(x + VIEW[0] * 0.05, y + VIEW[1] * 0.05)) return true;
      const fx = x + VIEW[0] * reach, fy = y + VIEW[1] * reach;
      const left = Math.min(x, fx), right = Math.max(x, fx), low = Math.min(y, fy), high = Math.max(y, fy);
      for (let i = 0; i < count; i++) {
        if (i === edge || (edge < 0 && (i === -edge - 1 || (i + 1) % count === -edge - 1))) continue;
        const n = i + 1 === count ? 0 : i + 1, ax = xs[i], ay = ys[i], bx = xs[n], by = ys[n];
        if ((ax < left && bx < left) || (ax > right && bx > right) || (ay < low && by < low) || (ay > high && by > high)) continue;
        const ex = bx - ax, ey = by - ay, cross = VIEW[0] * ey - VIEW[1] * ex;
        if (Math.abs(cross) < 1e-12) continue;
        const ox = ax - x, oy = ay - y, t = (ox * ey - oy * ex) / cross, u = (ox * VIEW[1] - oy * VIEW[0]) / cross;
        if (t > 0.05 && t < reach && u >= 0 && u <= 1) return true;
      }
      return false;
    };
  }
  const visibleRuns = (run) => {
    const runs = []; let line = [];
    const shown = run.map((i) => !hidden(ring[i][0], ring[i][1], z, -i - 1));
    const lift = ([x, y]) => iso([x, y, z]);
    const cut = (edge, fromShown) => {
      const a = ring[edge], b = ring[(edge + 1) % count];
      let low = 0, high = 1;
      for (let r = 0; r < 14; r++) { const mid = (low + high) / 2; const s = !hidden(a[0] + (b[0] - a[0]) * mid, a[1] + (b[1] - a[1]) * mid, z, edge); if (s === fromShown) low = mid; else high = mid; }
      const t = (low + high) / 2;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    };
    for (let s = 0; s < run.length; s++) {
      const p = ring[run[s]];
      if (s > 0 && shown[s] !== shown[s - 1]) {
        const e = cut(run[s - 1], shown[s - 1]);
        if (shown[s - 1]) { line.push(lift(e)); if (line.length > 1) runs.push(line); line = []; } else line = [lift(e)];
      }
      if (shown[s]) line.push(lift(p));
    }
    if (line.length > 1) runs.push(line);
    return runs;
  };
  // side strips grouped by shade, painted far to near so a joined (concave) piece shades honestly
  const strips = [];
  let open = null;
  const close = () => {
    if (!open) return;
    const upper = [], lower = []; let depth = 0;
    for (let i = open.from; i <= open.to + 1; i++) { const p = i % count; upper.push(top[p]); lower.push(bottom[p]); depth += ring[p][0] * VIEW[0] + ring[p][1] * VIEW[1]; }
    strips.push({ depth: depth / upper.length, shade: open.shade, d: pathOf(oriented([...upper, ...lower.reverse()]), true) });
    open = null;
  };
  for (let i = 0; i < count; i++) {
    if (!facing[i]) { close(); continue; }
    const [nx, ny] = normals[i];
    const shade = Math.min(SHADES - 1, Math.max(0, Math.floor(((nx * LIGHT[0] + ny * LIGHT[1] + 1) / 2) * SHADES)));
    if (open && open.shade === shade && i - open.from < STRIP) open.to = i; else { close(); open = { from: i, to: i, shade }; }
  }
  close();
  strips.sort((a, b) => a.depth - b.depth);
  const shades = [];
  for (const s of strips) { const last = shades[shades.length - 1]; if (last && last.shade === s.shade) last.d += s.d; else shades.push({ d: s.d, shade: s.shade }); }
  const inward = (i, by) => {
    const [ax, ay] = normals[(i + count - 1) % count], [bx, by2] = normals[i];
    const mx = ax + bx, my = ay + by2, l = Math.hypot(mx, my) || 1;
    return [ring[i][0] - (mx / l) * by, ring[i][1] - (my / l) * by];
  };
  const crease = [], outline = [], bevel = [];
  for (const run of runsOf(facing, false)) outline.push(pathOf(run.map((i) => top[i])));
  for (const run of runsOf(facing, true)) {
    crease.push(pathOf(run.map((i) => top[i])));
    if (hidden) for (const seen of visibleRuns(run)) outline.push(pathOf(seen));
    else outline.push(pathOf(run.map((i) => bottom[i])));
    const along = [0];
    for (let s = 1; s < run.length; s++) { const [ax, ay] = ring[run[s - 1]], [bx, by] = ring[run[s]]; along.push(along[s - 1] + Math.hypot(bx - ax, by - ay)); }
    const total = along[along.length - 1];
    bevel.push(pathOf(run.map((i, s) => { const near = Math.min(along[s], total - along[s]); const [x, y] = inward(i, BEVEL * ease(Math.min(1, near / TAPER))); return iso([x, y, z + height]); })));
  }
  for (let i = 0; i < count; i++) {
    if (facing[(i + count - 1) % count] === facing[i]) continue;
    const [x, y] = ring[i];
    let from = z;
    if (hidden && hidden(x, y, z, -i - 1)) {
      let low = z, high = z + height;
      for (let r = 0; r < 12; r++) { const mid = (low + high) / 2; if (hidden(x, y, mid, -i - 1)) low = mid; else high = mid; }
      from = high;
    }
    if (z + height - from > 0.05) outline.push(pathOf([top[i], iso([x, y, from])]));
  }
  const toward = normals.map(([nx, ny], i) => { const [px, py] = normals[(i + count - 1) % count]; return ((nx + px) * LIGHT[0] + (ny + py) * LIGHT[1]) / 2 > SHINE_FACING; });
  const shine = runsOf(toward, true).filter((run) => run.length > 3).map((run) => pathOf(run.slice(1, -1).map((i) => iso([...inward(i, SHINE_IN), z + height])))).join('');
  return { fill: pathOf(oriented(top), true) + pathOf(oriented(bottom), true), shades, top: pathOf(oriented(top), true), crease: crease.join(''), bevel: bevel.join(''), outline: outline.join(''), shine };
}

// the neck: concave runs of a joined outline, as a lit line that fades out at both ends
function neckOf(ring, K, P) {
  const count = ring.length, along = [0];
  for (let i = 0; i < count; i++) { const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % count]; along.push(along[i] + Math.hypot(bx - ax, by - ay)); }
  const total = along[count];
  const pointAt = (distance) => {
    const s = ((distance % total) + total) % total;
    let low = 0, high = count;
    while (high - low > 1) { const mid = (low + high) >> 1; if (along[mid] <= s) low = mid; else high = mid; }
    const [ax, ay] = ring[low], [bx, by] = ring[(low + 1) % count], t = (s - along[low]) / Math.max(along[low + 1] - along[low], 1e-9);
    return [ax + (bx - ax) * t, ay + (by - ay) * t];
  };
  const turn = signedArea(ring) > 0 ? 1 : -1;
  const flags = ring.map(([x, y], i) => { const [ax, ay] = pointAt(along[i] - WINDOW), [bx, by] = pointAt(along[i] + WINDOW); return turn * ((x - ax) * (by - y) - (y - ay) * (bx - x)) < -BEND; });
  const glints = [];
  for (const run of runsOf(flags, true).filter((r) => r.length > 2)) {
    const pts = run.map((i) => K.iso([ring[i][0], ring[i][1], FLOOR + THICK], P));
    const al = [0];
    for (let i = 1; i < pts.length; i++) al.push(al[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = al[al.length - 1];
    if (len < 0.5) continue;
    const place = (d) => { let i = 1; while (i < al.length - 1 && al[i] < d) i++; const t = (d - al[i - 1]) / Math.max(al[i] - al[i - 1], 1e-9); const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; return [ax + (bx - ax) * t, ay + (by - ay) * t]; };
    const cut = (from, to) => [place(from), ...pts.filter((_, i) => al[i] > from && al[i] < to), place(to)];
    const fade = Math.min(len * FADE_SHARE, FADE_MOST);
    let before = 0;
    for (let layer = 0; layer < FADE_STEPS; layer++) {
      const now = layer === FADE_STEPS - 1 ? 1 : ease((layer + 1) / FADE_STEPS);
      const alpha = Math.round((1 - (1 - now) / (1 - before)) * 100) / 100;
      before = now;
      const inset = (fade * layer) / (FADE_STEPS - 1);
      glints.push(`<path class="iso-line" data-tone="lit"${alpha < 1 ? ` stroke-opacity="${alpha}"` : ''} d="${K.pathOf(cut(inset, len - inset))}"/>`);
    }
  }
  return glints.join('');
}

// ------------------------------------------------------------------ fan (upstream fan.ts)
const BUTT = 7.2, TIP = 4.2, LEAD_TIP = 3.2, ARC = 10;
function outlineOf(length, tip) {
  const out = [];
  for (let s = 0; s <= ARC; s++) { const a = (-90 + (180 * s) / ARC) * RAD; out.push([length + tip * Math.cos(a), tip * Math.sin(a)]); }
  for (let s = 0; s <= ARC; s++) { const a = (90 + (180 * s) / ARC) * RAD; out.push([BUTT * Math.cos(a), BUTT * Math.sin(a)]); }
  return out;
}
const BLADE = outlineOf(BLADE_LONG, TIP), LEAD = outlineOf(LEAD_LONG, LEAD_TIP);
function place(shape, degrees) {
  const a = degrees * RAD, dx = Math.sin(a), dy = -Math.cos(a), nx = Math.cos(a), ny = Math.sin(a);
  return shape.map(([u, v]) => [PIVOT[0] + u * dx + v * nx, PIVOT[1] + u * dy + v * ny]);
}
const polar = (r, degrees, z) => [PIVOT[0] + r * Math.sin(degrees * RAD), PIVOT[1] - r * Math.cos(degrees * RAD), z];
function sector(r0, r1, from, to, steps = 40) {
  const out = [];
  for (let s = 0; s <= steps; s++) { const p = polar(r1, from + ((to - from) * s) / steps, 0); out.push([p[0], p[1]]); }
  for (let s = steps; s >= 0; s--) { const p = polar(r0, from + ((to - from) * s) / steps, 0); out.push([p[0], p[1]]); }
  return out;
}
const BAND_IN = SCALE_R - 2, BAND_OUT = SCALE_R + 10, BAND_FROM = -7, BAND_TO = SWEEP + 7, BAND_TOP = STACK_TOP;

// ------------------------------------------------------------------ readouts (upstream rig.ts), from the same model
const listOf = (values) => (values.length < 2 ? values.join('') : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const readout = (v) => { const m = roundMerge(v.merge); return `merge ${m} px · ${joinedAt(m).length} of ${ROWS} joined`; };
const joinedListOf = (merge) => { const j = joinedAt(roundMerge(merge)); return !j.length ? 'none of the six' : j.length === ROWS ? 'all six' : `${listOf(j)} px`; };

// a well's back wall: the run of the opening that faces away from the viewer
function backRun(points, VIEW) {
  const count = points.length, counter = signedArea(points) > 0;
  const facing = points.map(([ax, ay], i) => { const [bx, by] = points[(i + 1) % count], dx = bx - ax, dy = by - ay; const [nx, ny] = counter ? [dy, -dx] : [-dy, dx]; return nx * VIEW[0] + ny * VIEW[1] > 1e-9; });
  const start = facing.findIndex((f, i) => f === false && facing[(i + count - 1) % count] !== false);
  if (start < 0) return [];
  const run = [points[start]];
  for (let s = 0; s < count && facing[(start + s) % count] === false; s++) run.push(points[(start + s + 1) % count]);
  return run;
}
const clean = (ring) => ring.filter(([x, y], i) => { const [nx, ny] = ring[(i + 1) % ring.length]; return Math.hypot(nx - x, ny - y) > 1e-6; });

const NECK_FOCUS = [rowX(2), rowY(2) + BIG_Y + RA + GAPS[2] / 2, FLOOR + THICK];

figure({
  name: 'spot-plate',
  width: 600, height: 360,
  bounds: [
    [BASE.x, BASE.y, -BASE_H - FOOT_H], [BASE.x + BASE.w, BASE.y, -BASE_H - FOOT_H], [BASE.x, BASE.y + BASE.d, -BASE_H - FOOT_H], [BASE.x + BASE.w, BASE.y + BASE.d, -BASE_H - FOOT_H],
    [BASE.x, BASE.y, 0], [BASE.x + BASE.w, BASE.y, 0], [BASE.x, BASE.y + BASE.d, 0], [BASE.x + BASE.w, BASE.y + BASE.d, 0],
    [DECK.x, DECK.y, STACK_TOP + 6], [DECK.x + DECK.w, DECK.y, STACK_TOP + 6], [DECK.x, DECK.y + DECK.d, STACK_TOP + 6], [DECK.x + DECK.w, DECK.y + DECK.d, STACK_TOP + 6],
    [BOTTLE[0], BOTTLE[1], BOTTLE_TOP],
  ],
  camera: { azimuth: 50, elevation: 30, pad: 26 },
  stages: ['Bench', 'Spot plate', 'Glass drops', 'Deck', 'Dropper', 'Fan'],
  assemblies: {
    base: { move: [0, 0, -40] },
    plate: { move: [-26, 0, 4] },
    drops: { move: [-26, 0, 52] },
    deck: { move: [46, 0, -10] },
    bottle: { move: [58, -36, 74] },
    fan: { move: [46, 0, 40] },
    pivot: { move: [46, 0, 84] },
  },
  explodeOrder: ['pivot', 'fan', 'bottle', 'drops', 'deck', 'plate', 'base'],
  controls: {
    merge: { value: MERGE, min: MERGE_LEAST, max: MERGE_MOST },   // px: the smooth-union reach; also the merge blade's angle
  },
  focus: {
    neck: NECK_FOCUS,                                              // the 16 px pair, joined at the default merge
    pivot: [PIVOT[0], PIVOT[1], STACK_TOP + 5],
    stop: polar(STOP_R, angleOf(GAPS[3]), DECK_H + 2),             // a feeler blade at its stop
    dropper: [BOTTLE[0], BOTTLE[1], BOTTLE_TOP - 10],
  },
  meta: {
    GAPS, RADII, MERGE_MOST, angleOf, joinedAt, readout,
    caption: `A spot plate with six channels, each holding a pair of glass drops at gaps from ${GAPS[0]} to ${FAR} px; each pair is drawn from one distance field, so a pair closer than merge runs together into one piece of glass, and the fan of feeler blades sets merge (at ${MERGE} px the ${joinedListOf(MERGE)} pairs have joined).`,
  },

  draw(f, v) {
    const { k, P } = f;
    const merge = Math.min(MERGE_MOST, Math.max(MERGE_LEAST, v.merge ?? MERGE));
    const VIEW = k.towardViewer(P);
    const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
    const lines = (runs) => runs.map((r) => f.path3(r)).join('');

    // ---------------------------------------------------------------- bench base
    f.stage('Bench').assembly('base');
    const shadow = f.halo(k.insetPlan(BASE, 6), -BASE_H - FOOT_H, 0.4);
    for (const [x, y] of byDepth(k.corners(BASE, 18))) {
      f.cyl(x, y, 3.6, -BASE_H - FOOT_H, FOOT_H - 1.2, { steps: 24, tone: 'lo', crease: 'faint' });
      f.cyl(x, y, 4.8, -BASE_H - 1.2, 1.2, { steps: 28, crease: 'faint' });
    }
    f.slab(BASE, -BASE_H, BASE_H, { steps: 10, bevel: 2.2, tone: 'mid', crease: 'faint', first: true, shadow });
    const baseScrews = k.corners(BASE, 6);
    f.line(k.sideSeam(BASE, -BASE_H * 0.45, P, 10), { tone: 'lo' })
      .line(k.planOutline(k.insetPlan(BASE, 4), 0, P, 8), { tone: 'faint' })
      .line(baseScrews.map(([x, y]) => k.ring(x, y, 1.6, 0, P, 18)).join(''), { tone: 'lo' })
      .dots(baseScrews.map(([x, y]) => [x, y, 0]), { size: 0.5, tone: 'mid' });

    // ---------------------------------------------------------------- the spot plate: six channels, rulers, counts
    f.stage('Spot plate').assembly('plate');
    // Sort boxes (the runtime orders by world boxes away from the rest pose): the tray's box stops at deck height and the
    // glass boxes start there and stand tall, so the tray always paints before its glass (stacked), everything on the
    // deck paints after the tray, and the glass is ordered against the deck side by x/y alone.
    f.slab(TRAY, 0, TRAY_H, { steps: 10, bevel: 2.4, tone: 'hi', crease: 'lo', bias: -1000, box: [TRAY.x, TRAY.y, 0, TRAY.x + TRAY.w, TRAY.y + TRAY.d, DECK_H] });
    f.line(k.sideSeam(TRAY, TRAY_H * 0.42, P, 10), { tone: 'lo' }).line(k.planOutline(k.insetPlan(TRAY, 4.2), TRAY_H, P, 10), { tone: 'faint' });
    const floorFill = 'fill:color-mix(in oklab, var(--anatomy-shade-3), var(--anatomy-shade-2) 50%);stroke:none';
    const wallFill = 'fill:color-mix(in oklab, var(--anatomy-shade-1), var(--anatomy-shade-0) 40%);stroke:none';
    for (const well of WELLS) {
      const pts = clean(k.ringOf(well, 12));
      const back = backRun(pts, VIEW);
      const opening = k.onTop(pts, TRAY_H, P, true);
      const wall = back.length > 1 ? k.pathOf([...back.map(([x, y]) => f.at([x, y, TRAY_H])), ...[...back].reverse().map(([x, y]) => f.at([x, y, FLOOR]))], true) : '';
      f.raw(`<path style="${floorFill}" d="${opening}"/>` + (wall ? `<path style="${wallFill}" d="${wall}"/>` : ''));
      f.line(k.onTop(back, FLOOR, P), { tone: 'faint' }).line(opening, { tone: 'mid' });
    }
    const countY = (row) => rowY(row) + WELL_D + (row < 3 ? ROW_RIM : BORDER) / 2;
    f.dots(GAPS.flatMap((_, row) => Array.from({ length: row + 1 }, (__, d) => [rowX(row) + (d - row / 2) * 3.2, countY(row), TRAY_H])), { size: 0.55, tone: 'mid' });
    const trayScrews = k.corners(TRAY, 7);
    f.line(trayScrews.map(([x, y]) => k.ring(x, y, 1.7, TRAY_H, P, 18)).join(''), { tone: 'lo' }).dots(trayScrews.map(([x, y]) => [x, y, TRAY_H]), { size: 0.5, tone: 'mid' });
    // a ruler beside each channel, from the datum (drop A's edge) out to 48 px; a dot marks the channel's gap
    const RULE_X = WELL_HALF + 2.2, minor = [], major = [];
    GAPS.forEach((_, row) => {
      const x0 = rowX(row) + RULE_X;
      for (let s = 0; s <= MERGE_MOST; s += 2) {
        const y = rowY(row) + DATUM_Y + s;
        (s % 8 === 0 ? major : minor).push([[x0, y, TRAY_H], [x0 + (s % 8 === 0 ? 4.6 : 2.2), y, TRAY_H]]);
      }
    });
    f.line(lines(minor), { tone: 'lo' }).line(lines(major), { tone: 'mid' })
      .line(lines(GAPS.map((_, row) => [[rowX(row) - WELL_HALF - 3.4, rowY(row) + DATUM_Y, TRAY_H], [rowX(row) - WELL_HALF - 0.8, rowY(row) + DATUM_Y, TRAY_H]])), { tone: 'mid' })
      .dots(GAPS.map((gap, row) => [rowX(row) + RULE_X + 4.6 + 2.4, rowY(row) + DATUM_Y + gap, TRAY_H]), { size: 0.6, tone: 'hi' });

    // ---------------------------------------------------------------- the glass: two slots per channel, always
    f.stage('Glass drops').assembly('drops');
    GAPS.forEach((gap, row) => {
      const pair = pairOf(row, merge);
      const cx = rowX(row), ya = rowY(row) + BIG_Y, yb = ya + spanOf(gap);
      [0, 1].forEach((slot) => {
        const ring = pair.slots[slot];
        if (!ring) {   // the joined pair lives in slot 0: this slot is an empty, valid part where drop B sat
          f.solid({ fill: '', shades: [], top: '', crease: '', outline: '' }, [cx, yb, FLOOR + THICK / 2], { flat: true, crease: 'none', box: [cx - 0.1, yb - 0.1, DECK_H, cx + 0.1, yb + 0.1, SORT_TOP] });
          return;
        }
        const g = glassOf(ring, FLOOR, THICK, pair.whole, k, P);
        const quiet = pair.joined ? 'lo' : 'faint';
        const inner = g.shades.map((s) => `<path class="iso-shade" data-shade="${s.shade}" d="${s.d}"/>`).join('')
          + `<path class="iso-top"${pair.joined ? ' style="fill:var(--anatomy-lit-top)"' : ''} d="${g.top}"/>`
          + k.lineSvg(g.crease, { tone: quiet }) + k.lineSvg(g.bevel, { tone: quiet });
        const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
        const box = [Math.min(...xs), Math.min(...ys), DECK_H, Math.max(...xs), Math.max(...ys), SORT_TOP];
        f.solid({ fill: g.fill, shades: [], top: '', crease: '', outline: g.outline }, [(box[0] + box[3]) / 2, (box[1] + box[4]) / 2, FLOOR + THICK / 2],
          { flat: true, crease: 'none', tone: pair.joined ? 'hi' : 'mid', inner, box, className: 'glass' });
        f.line(g.shine, { tone: 'mid' });
        if (pair.joined) f.raw(neckOf(ring, k, P));
      });
    });

    // ---------------------------------------------------------------- deck
    f.stage('Deck').assembly('deck');
    f.slab(DECK, 0, DECK_H, { steps: 8, bevel: 1.6, tone: 'mid', crease: 'faint' });
    const deckScrews = k.corners(DECK, 6);
    f.line(k.planOutline(k.insetPlan(DECK, 3.4), DECK_H, P, 8), { tone: 'faint' })
      .line(deckScrews.map(([x, y]) => k.ring(x, y, 1.5, DECK_H, P, 18)).join(''), { tone: 'lo' })
      .dots(deckScrews.map(([x, y]) => [x, y, DECK_H]), { size: 0.45, tone: 'mid' })
      .line(k.onTop(Array.from({ length: 61 }, (_, s) => polar(STOP_R + 3, (SWEEP * s) / 60, DECK_H)), DECK_H, P), { tone: 'faint', dashed: true })
      .text(k.topMatrix([PIVOT[0] - 13, PIVOT[1] + 150], DECK_H, P, 'x'), 'merge', { size: 4.2, tone: 'lo' });

    // ---------------------------------------------------------------- the dropper bottle on its coaster
    f.stage('Dropper').assembly('bottle');
    const [BX, BY] = BOTTLE;
    const COASTER_TOP = DECK_H + 2, BODY_R = 19, BODY_TOP = COASTER_TOP + 32, SHOULDER_TOP = BODY_TOP + 2.2, NECK_TOP = SHOULDER_TOP + 2.2;
    const COLLAR_TOP = NECK_TOP + 2.6, CAP_TOP = COLLAR_TOP + 11, BULB_TOP = CAP_TOP + 10;
    const shineA = Math.atan2(VIEW[1], VIEW[0]) + 0.95;
    const shineAt = (r, z0, z1) => f.path3([[BX + r * Math.cos(shineA), BY + r * Math.sin(shineA), z0], [BX + r * Math.cos(shineA), BY + r * Math.sin(shineA), z1]]);
    f.halo({ x: BX - 25, y: BY - 25, w: 50, d: 50, r: 25 }, DECK_H, 0.3);
    f.cyl(BX, BY, 25, DECK_H, COASTER_TOP - DECK_H, { steps: 44, tone: 'mid', crease: 'faint' });
    f.line(k.ring(BX, BY, 22.6, COASTER_TOP, P, 40), { tone: 'faint' })
      .dots([0, 1, 2, 3].map((i) => { const a = Math.PI / 4 + (Math.PI / 2) * i; return [BX + 23.8 * Math.cos(a), BY + 23.8 * Math.sin(a), COASTER_TOP]; }), { size: 0.45, tone: 'mid' });
    f.cyl(BX, BY, BODY_R, COASTER_TOP, BODY_TOP - COASTER_TOP, { steps: 44, tone: 'hi', crease: 'faint' });
    const bodyRing = clean(k.circleRing(BX, BY, BODY_R, 44));
    f.line(k.ringSeam(bodyRing, COASTER_TOP + 2.4, P), { tone: 'faint' })
      .line(k.ringSeam(bodyRing, COASTER_TOP + 21, P), { tone: 'lo' })
      .line(shineAt(BODY_R, COASTER_TOP + 5, BODY_TOP - 4), { tone: 'mid' });
    f.cyl(BX, BY, 15.5, BODY_TOP, SHOULDER_TOP - BODY_TOP, { steps: 40, tone: 'hi', crease: 'faint' });
    f.cyl(BX, BY, 11, SHOULDER_TOP, NECK_TOP - SHOULDER_TOP, { steps: 36, tone: 'mid', crease: 'faint' });
    f.cyl(BX, BY, 9.4, NECK_TOP, COLLAR_TOP - NECK_TOP, { steps: 36, tone: 'mid', crease: 'faint' });
    f.cyl(BX, BY, 10, COLLAR_TOP, CAP_TOP - COLLAR_TOP, { steps: 36, tone: 'hi', crease: 'lo' });
    f.line(k.knurl(BX, BY, 10, COLLAR_TOP + 1, CAP_TOP - 1, 36, P), { tone: 'lo' }).line(k.ring(BX, BY, 7.2, CAP_TOP, P, 32), { tone: 'faint' });
    f.cyl(BX, BY, 6, CAP_TOP, BULB_TOP - CAP_TOP, { steps: 32, tone: 'mid', crease: 'faint' });
    f.line(shineAt(6, CAP_TOP + 2, BULB_TOP - 2), { tone: 'lo' }).line(k.ring(BX, BY, 3.4, BULB_TOP, P, 24), { tone: 'faint' })
      .dots([[BX, BY, BULB_TOP]], { size: 0.45, tone: 'mid' });

    // ---------------------------------------------------------------- the stops: one pin per gap on the guide arc
    f.stage('Deck').assembly('deck');
    for (const gap of GAPS) {
      const [x, y] = polar(STOP_R, angleOf(gap), DECK_H);
      f.cyl(x, y, 1.3, DECK_H, 1.8, { steps: 16, tone: 'mid', crease: 'faint' });
      f.dots([[x, y, DECK_H + 1.8]], { size: 0.45, tone: 'hi' });
    }

    // ---------------------------------------------------------------- the fan
    // The protractor band is split where its wall turns away from the viewer: the far piece paints under the blades,
    // the near piece over them. The split follows the camera, so both pieces stay honest at any pose.
    f.stage('Fan').assembly('fan');
    const A = (Math.atan2(VIEW[1], VIEW[0]) / RAD + 360) % 360;
    const inRange = [A, A + 180, A - 180, A + 360, A - 360].filter((d) => d > BAND_FROM && d < BAND_TO);
    const split = inRange.length ? inRange[0] : BAND_TO;
    const pieces = [[BAND_FROM, split], [split, BAND_TO]];
    const nearSide = (p) => Math.sin(((p[0] + p[1]) / 2 - A) * RAD) > 0;   // outer wall faces the viewer
    const [farPiece, nearPiece] = nearSide(pieces[0]) ? [pieces[1], pieces[0]] : [pieces[0], pieces[1]];
    const band = ([from, to]) => {
      const steps = Math.max(2, Math.round(Math.abs(to - from) / 2.5));
      const ring = sector(BAND_IN, BAND_OUT, from, to + (to - from < 0.01 ? 0.01 : 0), steps);
      const mid = polar((BAND_IN + BAND_OUT) / 2, (from + to) / 2, (DECK_H + BAND_TOP) / 2);
      const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
      return { paths: k.extrude(ring, DECK_H, BAND_TOP - DECK_H, P, { convex: false }), mid, box: [Math.min(...xs), Math.min(...ys), DECK_H, Math.max(...xs), Math.max(...ys), BAND_TOP] };
    };
    const back = band(farPiece);
    f.solid(back.paths, back.mid, { tone: 'mid', crease: 'faint', box: back.box, bias: -400 });
    // the washer under the stack, and the fan's soft shadow on the deck
    const lead = angleOf(merge);
    const angles = GAPS.map((gap) => Math.min(lead, angleOf(gap)));
    const fanHalo = [...angles.map((a) => place(BLADE, a)), place(LEAD, lead)].map((r) => k.onTop(r, DECK_H, P, true)).join('');
    f.cyl(PIVOT[0], PIVOT[1], 9.4, DECK_H, WASHER_H, { steps: 32, tone: 'lo', crease: 'faint' });
    f.raw(`<path class="iso-halo" style="filter:blur(4px);opacity:.8" d="${fanHalo}"/>`);
    // six feeler blades, thicker for wider gaps; each follows the merge blade until its own stop
    const along = (deg, from, to, z) => { const a = deg * RAD, dx = Math.sin(a), dy = -Math.cos(a); return f.path3([[PIVOT[0] + from * dx, PIVOT[1] + from * dy, z], [PIVOT[0] + to * dx, PIVOT[1] + to * dy, z]]); };
    GAPS.forEach((gap, i) => {
      const out = gap < merge, h = thicknessOf(gap);
      f.prism(place(BLADE, angles[i]), BLADE_Z[i], h, { tone: out ? 'hi' : 'mid', crease: 'faint' });
      f.line(along(angles[i], 13, BLADE_LONG - 6, BLADE_Z[i] + h), { tone: 'lo' });
    });
    f.prism(place(LEAD, lead), BLADE_Z[ROWS], LEAD_H, { tone: 'hi', crease: 'faint', lit: true });
    f.line(along(lead, 13, LEAD_LONG - 6, BLADE_Z[ROWS] + LEAD_H), { tone: 'lit' });
    // the near piece of the band, with the protractor on its top: 0 to 48 px, a dot at every gap
    const front = band(nearPiece);
    f.solid(front.paths, front.mid, { tone: 'mid', crease: 'faint', box: front.box, bias: 400 });
    const tminor = [], tmajor = [];
    for (let m = 0; m <= MERGE_MOST; m += 2) { const a = angleOf(m), long = m % 8 === 0; (long ? tmajor : tminor).push([polar(BAND_IN + 1.2, a, BAND_TOP), polar(BAND_IN + (long ? 6 : 3.6), a, BAND_TOP)]); }
    const bandLine = sector(BAND_OUT - 1.6, BAND_OUT - 1.6, BAND_FROM + 1.2, BAND_TO - 1.2, 96).slice(0, 97);
    f.line(k.onTop(bandLine, BAND_TOP, P), { tone: 'faint' }).line(lines(tminor), { tone: 'lo' }).line(lines(tmajor), { tone: 'mid' })
      .dots(GAPS.map((gap) => polar(BAND_OUT - 3.6, angleOf(gap), BAND_TOP)), { size: 0.55, tone: 'hi' })
      .dots([0, SWEEP].map((a) => polar(BAND_OUT - 3.6, a, BAND_TOP)).concat([polar((BAND_IN + BAND_OUT) / 2, split, BAND_TOP)]), { size: 0.45, tone: 'mid' });

    // ---------------------------------------------------------------- the pivot: cap and knurled nut over the stack
    f.stage('Fan').assembly('pivot');
    f.cyl(PIVOT[0], PIVOT[1], 8.2, STACK_TOP, 0.8, { steps: 32, tone: 'mid', crease: 'faint' });
    f.cyl(PIVOT[0], PIVOT[1], 5.8, STACK_TOP + 0.8, 4.2, { steps: 28, tone: 'hi', crease: 'lo' });
    f.line(k.knurl(PIVOT[0], PIVOT[1], 5.8, STACK_TOP + 0.8, STACK_TOP + 5, 30, P), { tone: 'lo' })
      .line(k.ring(PIVOT[0], PIVOT[1], 3.2, STACK_TOP + 5, P, 20), { tone: 'faint' })
      .dots([[PIVOT[0], PIVOT[1], STACK_TOP + 5]], { size: 0.6, tone: 'hi' });
  },
});
})();
