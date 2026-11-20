// Render the film: drives window.seek(t) in headless Chromium, pipes frames to ffmpeg. Run from the project root.
//
//   node scripts/render.mjs --sheet [--fmt 9x16] [--phase 0.25]  one frame per beat → review/sheets/sheet_<fmt>.jpg (+ _phone.jpg at 360 px)
//   node scripts/render.mjs --at 1.2,3.4 [--fmt 1x1]              stills → review/stills/<fmt>/t<sec>.png
//   node scripts/render.mjs --draft [--all]                       30 fps, no blur, CRF 22 → renders/draft_<fmt>.mp4 (for review rounds)
//   node scripts/render.mjs [--fmt 16x9 | --all]                  final: 60 fps, adaptive 180° motion blur, H.264 yuv420p CRF 16 → renders/<fmt>.mp4
//   node scripts/render.mjs --range 3,5 [--blur 0]                a clip of seconds 3–5 → renders/clip_<fmt>_3-5.mp4 (motion checks)
//   node scripts/render.mjs --mux [--all]                         re-mux the current audio/mix.wav into existing renders without re-rendering
//   node scripts/render.mjs --verify [--all]                      determinism check: 12 probes, cold vs after seeking elsewhere
//   node scripts/render.mjs --verify-loop [--all]                 loop seam: frame at DUR = frame 0, position AND velocity carry through → review/loop_<fmt>.json
//   node scripts/render.mjs --poster [--all]                      poster stills at timeline.poster → renders/poster_<fmt>.jpg (+ .png)
//   node scripts/render.mjs --reading [--all]                     reading-time check: every must-read line held long enough → review/reading_<fmt>.json
//   node scripts/render.mjs --audit [--all]                       the film's own C.check() facts, tested on real frames → review/audit_<fmt>.json
//   node scripts/render.mjs --onion 3,3.6 [--n 8]                 onion skin: n frames stacked, earlier ones fainter → review/onion_<fmt>_3-3.6.png
//   node scripts/render.mjs --graph 3,5 [--sel '.card']           speed graph: C.probe() curves, [data-probe] elements (or --sel) and whole-frame
//                                                                 motion energy per frame, with linear runs and dead starts/stops flagged
//                                                                 → review/graph_<fmt>_3-5.png + .json
//
// Poster: set "poster" in timeline.json to a mark or beat (or { "16x9": "end", "9x16": 40 }) on a SETTLED frame of the
// signature moment. Finals bake that frame in as frame 0 (same frame count, audio untouched): X, Slack, Discord and
// most players use frame 0 as the idle thumbnail and ignore cover-art metadata.
//   options: --fps N  --blur 0|1 (default 1 for finals)  --crf N  --audio path (default audio/mix.wav if present)
//            --workers N (parallel Chromiums for renders; default a third of the cores, max 4; same frames as --workers 1)
//            --hashes (md5 of every raw frame → review/hashes_<fmt>.txt, to compare two renders exactly)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { decodePNG, openFilmPage, frameRenderer, BROWSER_ARGS } from './render-worker.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const require = createRequire(path.join(ROOT, 'package.json'));
let chromium;   // --mux only runs ffmpeg, so a film folder without playwright can still re-mux its renders
if (!process.argv.includes('--mux')) try { ({ chromium } = require('playwright')); } catch {
  console.error('playwright not found from this project. Run: npm i -D playwright && npx playwright install chromium'); process.exit(1);
}

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const has = (k) => argv.includes(`--${k}`);
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'timeline.json'), 'utf8'));
const SIZES = { '16x9': [1920, 1080], '1x1': [1080, 1080], '4x5': [1080, 1350], '9x16': [1080, 1920] };
const FORMATS = has('all') ? TL.formats : [opt('fmt', TL.formats[0])];
const posterOf = (fmt) => (TL.poster && typeof TL.poster === 'object' ? TL.poster[fmt] ?? TL.poster[TL.formats[0]] : TL.poster);
const DRAFT = has('draft');
const AUDIO = path.resolve(ROOT, opt('audio', 'audio/mix.wav'));
const hasAudio = fs.existsSync(AUDIO);
const mkdir = (d) => fs.mkdirSync(d, { recursive: true });
const run = (cmd, a) => { const r = spawnSync(cmd, a, { stdio: ['ignore', 'inherit', 'pipe'] }); if (r.status) throw new Error(`${cmd} failed: ${r.stderr}`); return r; };

// ------------------------------------------------------------------ --mux: new mix into existing renders, video untouched
if (has('mux')) {
  if (!hasAudio) { console.error('no audio at', AUDIO); process.exit(1); }
  for (const fmt of FORMATS) {
    const src = path.join(ROOT, `renders/${fmt}.mp4`), tmp = src + '.tmp.mp4';
    run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-i', AUDIO, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-shortest', '-movflags', '+faststart', tmp]);
    fs.renameSync(tmp, src); console.log('muxed', src);
  }
  process.exit(0);
}

// ------------------------------------------------------------------ static server (film fetches nothing; data.js is generated)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.wav': 'audio/wav', '.mp4': 'video/mp4' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: BROWSER_ARGS });

const filmURL = (fmt) => `http://127.0.0.1:${server.address().port}/film/index.html?fmt=${fmt}`;
async function openFilm(fmt) {
  const [W, H] = SIZES[fmt];
  return openFilmPage(browser, filmURL(fmt), W, H);
}

// raw RGB → PNG through ffmpeg (keeps this file dependency-free)
function writePNG(out, rgb, w, h) {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-', '-frames:v', '1', out], { input: Buffer.from(rgb.buffer, rgb.byteOffset, rgb.length), maxBuffer: 1e9 });
  if (r.status) throw new Error('ffmpeg png: ' + r.stderr);
}
// motion analysis of one sampled curve (values per frame): linear runs, dead starts and dead stops
function motionFlags(v, fps) {
  const n = v.length, vel = v.map((x, i) => (i ? x - v[i - 1] : 0)), peak = Math.max(1e-9, ...vel.map(Math.abs));
  const flags = [];
  const moving = (x) => Math.abs(x) > peak * 0.04;
  // linear: >= 8 frames moving at a steady speed (|Δv| < 2% of peak per frame)
  for (let i = 1, run = 0; i <= n; i++) {
    const steady = i < n && moving(vel[i]) && Math.abs(vel[i] - vel[i - 1]) < peak * 0.02 && Math.sign(vel[i]) === Math.sign(vel[i - 1]);
    if (steady) run++;
    else { if (run >= 8) flags.push({ kind: 'linear', from: i - run - 1, to: i - 1 }); run = 0; }
  }
  // dead start / stop: speed jumps between ~0 and > 45% of peak in one frame
  for (let i = 2; i < n; i++) {
    const a = Math.abs(vel[i - 1]), b = Math.abs(vel[i]);
    if (a < peak * 0.04 && b > peak * 0.45) flags.push({ kind: 'dead start', frame: i });
    if (a > peak * 0.45 && b < peak * 0.04) flags.push({ kind: 'dead stop', frame: i });
  }
  return flags;
}

function ffmpeg(a) {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, bad) => p.on('close', (c) => (c ? bad(new Error(`ffmpeg exit ${c}`)) : ok())));
  return { p, done };
}
const write = async (s, buf) => { if (!s.write(buf)) await new Promise((r) => s.once('drain', r)); };

for (const fmt of FORMATS) {
  const F = await openFilm(fmt);
  const t0 = Date.now();

  if (has('sheet')) {
    // one frame per beat, a quarter-beat after the hit so the reaction is visible
    const phase = +opt('phase', 0.25);
    const grid = F.BEATS.beats && F.BEATS.beats.length ? F.BEATS.beats : [];
    const period = F.BEATS.beat || 60 / TL.bpm;
    const beatT = (i) => grid[i] ?? (grid.length ? grid[grid.length - 1] + (i - grid.length + 1) * period : i * period);
    const times = [];
    for (let i = 0; beatT(i) < F.DUR - 0.5 / F.FPS; i++) times.push(Math.min(F.DUR - 1 / F.FPS, beatT(i) + phase * period));
    const dir = path.join(ROOT, 'review/sheets', fmt); mkdir(dir);
    for (const f of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, f));
    for (let i = 0; i < times.length; i++) fs.writeFileSync(path.join(dir, `b${String(i).padStart(3, '0')}.png`), await F.png(times[i]));
    fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify(times));
    const wide = F.W >= F.H, cols = wide ? 8 : 10, rows = Math.ceil(times.length / cols);
    for (const [tag, tw] of [['', wide ? 480 : 270], ['_phone', 360]]) {
      const th = Math.round(tw * F.H / F.W / 2) * 2, c = tag ? (wide ? 5 : 8) : cols, r = Math.ceil(times.length / c);
      const label = `drawtext=text='b%{frame_num}':x=6:y=6:fontsize=${tag ? 16 : 20}:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=4,`;
      const out = path.join(ROOT, `review/sheets/sheet_${fmt}${tag}.jpg`);
      const argsFor = (lab) => ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(dir, 'b%03d.png'), '-vf', `scale=${tw}:${th}:flags=lanczos,${lab}tile=${c}x${r}:padding=6:color=0x202020`, '-frames:v', '1', '-q:v', '3', out];
      if (spawnSync('ffmpeg', argsFor(label)).status) run('ffmpeg', argsFor(''));   // ffmpeg without drawtext: unlabeled
      console.log('wrote', path.relative(ROOT, out), `(${times.length} beats, ${rows} rows)`);
    }
  } else if (has('verify')) {
    // determinism: every probe time must paint identical pixels cold and after seeking elsewhere (in any order)
    const probes = Array.from({ length: 12 }, (_, i) => +((i + 0.37) * F.DUR / 12).toFixed(3));
    const cold = [];
    for (const t of probes) cold.push(decodePNG(await F.png(t)));
    let bad = 0;
    for (let k = probes.length - 1; k >= 0; k--) {
      await F.png(probes[(k * 7 + 3) % probes.length]);                // disturb: seek somewhere else first
      const again = decodePNG(await F.png(probes[k]));
      let d = 0; for (let q = 0; q < again.length; q += 13) d = Math.max(d, Math.abs(again[q] - cold[k][q]));
      if (d > 2) { bad++; console.log(`NOT DETERMINISTIC at t=${probes[k]}s (max pixel diff ${d})`); }
      // near twin: a time a few ms earlier first (as motion-blur sub-frames do); catches caches keyed on rounded values
      await F.png(Math.max(0, probes[k] - 0.0021));
      const twin = decodePNG(await F.png(probes[k]));
      let d2 = 0; for (let q = 0; q < twin.length; q += 13) d2 = Math.max(d2, Math.abs(twin[q] - cold[k][q]));
      if (d2 > 2) { bad++; console.log(`NOT DETERMINISTIC at t=${probes[k]}s right after t-2ms (max pixel diff ${d2}): a cache or memo keyed on rounded values`); }
    }
    // walk vs reverse: one fresh page steps through the film in order (as a serial render does), another visits the same
    // 48 probes backwards. They must paint identical pixels. Catches state that only leaks forward along a sequence
    // (a canvas setting left by an earlier frame), which parallel renders (--workers) would expose as frames that differ.
    const P2 = Array.from({ length: 48 }, (_, i) => +((i + 0.37) * F.DUR / 48).toFixed(4));
    const fwd = await openFilm(fmt), rev = await openFilm(fmt);
    const seqShots = [];
    for (let t = 0, k = 0; k < P2.length; ) {
      if (t >= P2[k]) { seqShots.push(decodePNG(await fwd.png(P2[k]))); k++; }
      else { await fwd.page.evaluate((t) => window.seek(t), t); t += 1 / 15; }
    }
    let walkBad = 0;
    for (let k = P2.length - 1; k >= 0; k--) {
      const r = decodePNG(await rev.png(P2[k]));
      let d = 0; for (let q = 0; q < r.length; q += 13) d = Math.max(d, Math.abs(r[q] - seqShots[k][q]));
      if (d > 2) { walkBad++; console.log(`NOT DETERMINISTIC along a walk at t=${P2[k]}s (max pixel diff ${d}): state from earlier frames leaks into this one`); }
    }
    await fwd.page.close(); await rev.page.close();
    bad += walkBad;
    console.log(bad ? `${bad} probe checks differ — state is leaking between frames` : `deterministic: ${probes.length} probes after jumps and near twins, 48 along a forward walk vs backwards, all identical (${fmt})`);
    if (bad) process.exitCode = 1;
  } else if (has('verify-loop')) {
    // loop seam: the virtual frame at DUR must equal frame 0, AND motion must carry through it (position AND velocity).
    // Pixels catch any film (canvas, Clayzo); DOM state names the element and catches a reversal pixels can't see.
    const d = 1 / F.FPS, T = [F.DUR - 2 * d, F.DUR - d, F.DUR, 0, d, 2 * d];
    const shots = []; for (const t of T) shots.push(decodePNG(await F.png(t)));
    const mad = (a, b) => { let s = 0, n = 0; for (let q = 0; q < a.length; q += 7) { s += Math.abs(a[q] - b[q]); n++; } return s / n; };
    const [a, b, end, c, e, g] = shots, NOISE = 0.3;
    const px = { end_vs_first: mad(end, c), step_before: mad(a, b), step_seam: mad(b, c), step_after: mad(c, e), span_seam: mad(b, e), span_after: mad(c, g) };
    for (const k in px) px[k] = +px[k].toFixed(2);
    const fails = [];
    if (px.end_vs_first > 2) fails.push(`last frame does not return to the first (mean pixel diff ${px.end_vs_first}; < 2 is a match)`);
    const ref = Math.max(px.step_before, px.step_after, NOISE);
    if (px.step_seam > 3 * ref) fails.push(`seam jumps: the step into frame 0 is ${px.step_seam} vs ${ref.toFixed(2)} on either side`);
    if (px.span_after > 4 * NOISE && px.span_seam < 0.4 * px.span_after) fails.push(`motion reverses at the seam (2-frame span ${px.span_seam} across it vs ${px.span_after} after it)`);
    // DOM: every element visible on both sides of the seam must arrive at its frame-0 state with frame-0 velocity
    const page = F.page;
    const snap = (t) => page.evaluate(async (t) => {
      await window.seek(t);
      const out = {};
      document.querySelectorAll('#stage *').forEach((el, i) => {
        if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return;
        const s = el.style, n = (v) => (v ? (String(v).match(/-?[\d.]+/g) || []).map(Number) : []);
        const v = [...n(s.transform), ...n(s.opacity || '1'), ...n(s.width), ...n(s.height), ...n(s.left), ...n(s.top)];
        const sc = el.closest('[data-scene]')?.dataset.scene || '-';
        out[i] = { v, id: `${sc} ${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ')[0] : ''} "${(el.textContent || '').trim().slice(0, 24)}"` };
      });
      return out;
    }, t);
    const [s1, sEnd, s0, sD] = [await snap(F.DUR - d), await snap(F.DUR), await snap(0), await snap(d)];
    const dom = [];
    for (const k of Object.keys(s0)) {
      if (!sEnd[k] || !s1[k] || !sD[k] || sEnd[k].v.length !== s0[k].v.length) continue;
      const jump = Math.max(...s0[k].v.map((x, i) => Math.abs(x - sEnd[k].v[i])), 0);
      const vel = Math.max(...s0[k].v.map((x, i) => Math.abs((sD[k].v[i] - x) - (sEnd[k].v[i] - s1[k].v[i]))), 0);
      const speed = Math.max(...s0[k].v.map((x, i) => Math.abs(sD[k].v[i] - x)), 0);
      if (jump > 1 || vel > Math.max(1, 0.25 * speed)) dom.push({ el: s0[k].id, jump: +jump.toFixed(2), velocity_mismatch_per_frame: +vel.toFixed(2) });
    }
    for (const r of dom) fails.push(`${r.el}: ${r.jump > 1 ? `position jumps ${r.jump}` : ''}${r.jump > 1 && r.velocity_mismatch_per_frame > 1 ? ', ' : ''}${r.velocity_mismatch_per_frame > 1 ? `velocity changes by ${r.velocity_mismatch_per_frame}/frame` : ''}`);
    const pt = posterOf(fmt) != null ? await F.secOf(posterOf(fmt)) : null;
    if (pt != null && pt > d / 2) console.log(`note: finals bake timeline.poster (${pt.toFixed(2)}s) in as frame 0, so a looping player flashes it once per loop. For a loop, set poster to the opening frame (0).`);
    const dir = path.join(ROOT, 'review'); mkdir(dir);
    fs.writeFileSync(path.join(dir, `loop_${fmt}.json`), JSON.stringify({ rule: 'frame at DUR equals frame 0; position and velocity carry through the seam', pixels: px, dom, fails }, null, 1));
    console.log(fails.length ? `LOOP SEAM (${fmt}): ${fails.length} problem(s) → review/loop_${fmt}.json` : `loop (${fmt}): seamless, position and velocity match → review/loop_${fmt}.json`);
    for (const f of fails) console.log('  ' + f);
    if (fails.length) process.exitCode = 1;
  } else if (has('poster')) {
    const m = posterOf(fmt);
    if (m == null) { console.error('no "poster" in timeline.json: set it to the mark or beat of the settled signature-moment frame'); process.exitCode = 1; }
    else {
      const t = await F.secOf(m), dir = path.join(ROOT, 'renders'); mkdir(dir);
      const pngF = path.join(dir, `poster_${fmt}.png`); fs.writeFileSync(pngF, await F.png(t));
      run('ffmpeg', ['-y', '-loglevel', 'error', '-i', pngF, '-q:v', '2', path.join(dir, `poster_${fmt}.jpg`)]);
      console.log(`wrote renders/poster_${fmt}.jpg  (${m} = ${t.toFixed(3)}s)`);
    }
  } else if (has('reading')) {
    // Every line the viewer must read stays FULLY visible (opacity ≥ 0.95, inside its mask and the frame) for at least
    // max(0.8 s, 0.3 s per word), counted from the moment the whole line is on screen. Checked lines: TYPE.line blocks
    // (.line), anything marked data-read, and any other text rendered at ≥ 36 px (font size × camera scale). data-texture on an ancestor opts text out.
    const step = 1 / 30, N = Math.floor(F.DUR / step);
    await F.page.evaluate(() => {
      const ids = new WeakMap(); let n = 0;
      const stage = document.getElementById('stage') || document.body;
      const fully = (el, W, H) => {
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return false;
        if (r.left < -2 || r.top < -2 || r.right > W + 2 || r.bottom > H + 2) return false;
        if (getComputedStyle(el).visibility !== 'visible') return false;
        let o = 1;
        for (let a = el; a && a !== document.body; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if (cs.display === 'none') return false;
          o *= +cs.opacity;
          if (a !== el && cs.overflow !== 'visible') {
            const q = a.getBoundingClientRect();
            if (r.left < q.left - 2 || r.top < q.top - 2 || r.right > q.right + 2 || r.bottom > q.bottom + 2) return false;
          }
        }
        return o >= 0.95;
      };
      window.__readProbe = () => {
        const W = innerWidth, H = innerHeight, blocks = new Map();
        const tw = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
        for (let tn; (tn = tw.nextNode());) {
          const el = tn.parentElement;
          if (!tn.textContent.trim() || !el || el.closest('[data-texture]')) continue;
          const b = el.closest('[data-read], .line');
          if (!b) {   // unmarked text counts only when it renders big: font size × the camera's scale ≥ 36 px
            const r = el.getBoundingClientRect(), k = el.offsetHeight ? r.height / el.offsetHeight : 1;
            if (parseFloat(getComputedStyle(el).fontSize) * k < 36) continue;
          }
          const k = b || el;
          if (!blocks.has(k)) blocks.set(k, []);
          blocks.get(k).push(el);
        }
        const out = [];
        for (const [b, els] of blocks) {
          if (!ids.has(b)) ids.set(b, ++n);
          const text = b.textContent.replace(/\s+/g, ' ').trim();
          if (text && els.every((e) => fully(e, W, H))) out.push([ids.get(b), text]);
        }
        return out;
      };
    });
    // A run that turns straight into different text in the same element (typewriter, counter) is motion, not a line to
    // read: only the text it lands on is judged.
    const runs = new Map(), prev = new Map();   // id|text → run;  id → text at the previous sample
    const close = (r) => { if (r.last - r.from >= r.best[1] - r.best[0]) { r.best = [r.from, r.last]; r.bestMorphed = r.morphed; } };
    for (let i = 0; i <= N; i++) {
      const t = i * step, now = new Map(await F.page.evaluate((t) => { window.seek(t); return window.__readProbe(); }, t));
      for (const [id, text] of now) {
        const k = id + '|' + text, r = runs.get(k);
        const was = prev.get(id);
        if (was != null && was !== text) { const o = runs.get(id + '|' + was); if (o && o.last >= t - step * 1.5) o.morphed = true; }
        if (r && t - r.last <= step * 1.5) r.last = t;
        else if (r) { close(r); r.from = r.last = t; r.morphed = false; }
        else runs.set(k, { text, from: t, last: t, best: [t, t], morphed: false, bestMorphed: false });
      }
      prev.clear(); for (const [id, text] of now) prev.set(id, text);
    }
    const rows = [];
    for (const r of runs.values()) {
      close(r);
      if (r.bestMorphed) continue;
      const words = r.text.split(' ').length, need = Math.max(0.8, 0.3 * words);
      const atEnd = r.best[1] >= F.DUR - 2 * step;
      const held = +(r.best[1] - r.best[0] + step).toFixed(2);
      rows.push({ text: r.text.slice(0, 90), words, need_s: +need.toFixed(2), held_s: held, from_s: +r.best[0].toFixed(2), ok: held >= need - 0.02 || atEnd });
    }
    // a typewriter line passes through every prefix: only judge the final text of each element
    const full = rows;
    full.sort((a, b) => a.from_s - b.from_s);
    const short = full.filter((r) => !r.ok);
    const dir = path.join(ROOT, 'review'); mkdir(dir);
    fs.writeFileSync(path.join(dir, `reading_${fmt}.json`), JSON.stringify({ rule: 'fully visible ≥ max(0.8 s, 0.3 s/word), from when the whole line is on screen', short: short.length, lines: full }, null, 1));
    console.log(`reading (${fmt}): ${full.length - short.length}/${full.length} lines held long enough → review/reading_${fmt}.json`);
    for (const r of short) console.log(`  SHORT  ${r.from_s.toFixed(2)}s  held ${r.held_s}s, needs ${r.need_s}s (${r.words} words)  "${r.text}"`);
  } else if (has('audit')) {
    // the film's declared facts (C.check), each judged on real frames
    const list = await F.page.evaluate(() => window.__checks());
    if (!list.length) console.log(`audit (${fmt}): no C.check() in film.js. Declare the numbers the film promises (ENGINE.md "Assertions").`);
    const fps = F.FPS, rows = [];
    const judge = (v, o) => {
      if (typeof v === 'boolean') return v;
      if (typeof v !== 'number' || !Number.isFinite(v)) return false;
      if (o.eq != null && Math.abs(v - o.eq) > 1e-6) return false;
      if (o.near != null && Math.abs(v - o.near) > (o.tol ?? 0.5)) return false;
      if (o.min != null && v < o.min) return false;
      if (o.max != null && v > o.max) return false;
      return true;
    };
    for (const c of list) {
      const frames = Array.isArray(c.when)
        ? (() => { const a = Math.ceil(c.when[0] * fps - 1e-6), b = Math.min(Math.floor(c.when[1] * fps + 1e-6), Math.round(F.DUR * fps) - 1); const out = []; for (let f = Math.max(0, a); f <= b; f++) out.push(f); return out; })()
        : [Math.max(0, Math.ceil(c.when * fps - 1e-6))];
      let fail = null, n = 0, worst = null;
      for (const f of frames) {
        const r = await F.page.evaluate(async ({ t, i }) => { await window.seek(t); return window.__check(i); }, { t: f / fps, i: c.i });
        n++;
        if (r.err) { fail = { frame: f, err: r.err }; break; }
        if (typeof r.v === 'number' && (worst == null || Math.abs(r.v - (c.o.eq ?? c.o.near ?? 0)) > Math.abs(worst - (c.o.eq ?? c.o.near ?? 0)))) worst = r.v;
        if (!judge(r.v, c.o)) { fail = { frame: f, t: +(f / fps).toFixed(3), value: r.v }; break; }
      }
      rows.push({ name: c.name, frames: n, ok: !fail, ...(fail ? { fail } : {}), ...(worst != null ? { worst } : {}), expect: c.o });
    }
    const bad = rows.filter((r) => !r.ok);
    const dir = path.join(ROOT, 'review'); mkdir(dir);
    fs.writeFileSync(path.join(dir, `audit_${fmt}.json`), JSON.stringify({ fps, checks: rows }, null, 1));
    console.log(`audit (${fmt}): ${rows.length - bad.length}/${rows.length} checks pass → review/audit_${fmt}.json`);
    for (const r of bad) console.log(`  FAIL  ${r.name}: frame ${r.fail.frame}${r.fail.t != null ? ` (${r.fail.t}s)` : ''} ${r.fail.err ? 'error ' + r.fail.err : `value ${JSON.stringify(r.fail.value)}, expected ${JSON.stringify(r.expect)}`}`);
    if (bad.length) process.exitCode = 1;
  } else if (has('onion')) {
    // onion skin: n frames over [a, b] stacked; earlier frames fainter. Even spacing = linear; spacing that tightens
    // into the key = easing that works.
    const [a, b] = String(opt('onion')).split(',').map(Number), n = Math.max(2, +opt('n', 8));
    const frames = [];
    for (let i = 0; i < n; i++) frames.push(decodePNG(await F.png(a + (b - a) * i / (n - 1))));
    const W = F.W, H = F.H, out = new Uint8Array(W * H * 3);
    // light film: darken (min) with ghosts lifted toward white; dark film: lighten (max) with ghosts sunk toward black
    const bg = frames[0][0] + frames[0][1] + frames[0][2] > 384;
    out.fill(bg ? 255 : 0);
    frames.forEach((px, i) => {
      const w = 0.22 + 0.78 * (i / (n - 1)) ** 1.5, base = bg ? 255 : 0;
      for (let q = 0; q < out.length; q++) { const v = base + (px[q] - base) * w; out[q] = bg ? Math.min(out[q], v) : Math.max(out[q], v); }
    });
    const dir = path.join(ROOT, 'review'); mkdir(dir);
    const f = path.join(dir, `onion_${fmt}_${a}-${b}.png`); writePNG(f, out, W, H);
    console.log('wrote', path.relative(ROOT, f), `(${n} frames, ${(((b - a) / (n - 1)) * 1000).toFixed(0)} ms apart; the last is darkest)`);
  } else if (has('graph')) {
    // speed graph: per frame, every C.probe() value, every [data-probe] (or --sel) element's centre x/y and scale,
    // and whole-frame motion energy (mean pixel change, 1/4 res). Flags linear runs and dead starts/stops.
    const [a, b] = String(opt('graph')).split(',').map(Number), fps = +opt('fps', F.FPS), sel = opt('sel', '[data-probe]');
    const names = await F.page.evaluate(() => window.__probes());
    const series = {}, put = (k, i, v) => { (series[k] ||= [])[i] = v; };
    let prev = null; const N = Math.max(2, Math.round((b - a) * fps) + 1);
    for (let i = 0; i < N; i++) {
      const t = a + i / fps;
      const r = await F.page.evaluate(async ({ t, sel }) => {
        await window.seek(t);
        const els = [...document.querySelectorAll(sel)].map((e, k) => { const q = e.getBoundingClientRect(); return [e.getAttribute('data-probe') || `${sel}#${k}`, q.left + q.width / 2, q.top + q.height / 2, q.width]; });
        return { p: window.__probe(), els };
      }, { t, sel: typeof sel === 'string' ? sel : '[data-probe]' });
      r.p.forEach((v, k) => v.forEach((x, j) => put(names[k] + (v.length > 1 ? `[${j}]` : ''), i, x)));
      for (const [k, x, y, w] of r.els) { put(`${k}.x`, i, x); put(`${k}.y`, i, y); put(`${k}.scale`, i, w); }
      const px = decodePNG(await F.png(t));
      if (prev) { let d = 0, c = 0; for (let q = 0; q < px.length; q += 12) { d += Math.abs(px[q] - prev[q]) + Math.abs(px[q + 1] - prev[q + 1]) + Math.abs(px[q + 2] - prev[q + 2]); c++; } put('motion energy', i, d / c / 3); }
      else put('motion energy', i, 0);
      prev = px;
    }
    const report = { fps, from: a, to: b, curves: {} };
    for (const [k, v] of Object.entries(series)) {
      const vals = v.map((x) => (typeof x === 'number' ? x : NaN));
      report.curves[k] = { values: vals.map((x) => +x.toFixed(3)), flags: k === 'motion energy' ? [] : motionFlags(vals.map((x) => (Number.isFinite(x) ? x : 0)), fps) };
    }
    // motion energy: frames where nothing moves (a "dead" hold) inside the range
    const me = report.curves['motion energy'].values; let still = 0;
    for (let i = 1; i <= me.length; i++) { if (i < me.length && me[i] < 0.05) still++; else { if (still >= Math.round(fps * 0.6)) report.curves['motion energy'].flags.push({ kind: 'static', from: i - still, to: i - 1, seconds: +(still / fps).toFixed(2) }); still = 0; } }
    // chart: one small multiple per curve, frames on x; flags shaded
    const keys = Object.keys(report.curves), CW = 1400, RH = 150, PADL = 220;
    const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${keys.length * RH + 40}" font-family="Helvetica, Arial" font-size="13"><rect width="100%" height="100%" fill="#fff"/>`];
    keys.forEach((k, r) => {
      const v = report.curves[k].values, ok = v.filter(Number.isFinite), lo = Math.min(...ok), hi = Math.max(...ok), y0 = 20 + r * RH, h = RH - 34;
      const X = (i) => PADL + (i / (v.length - 1)) * (CW - PADL - 20), Y = (x) => y0 + h - (hi > lo ? (x - lo) / (hi - lo) : 0.5) * h;
      for (const f of report.curves[k].flags) {
        const f0 = f.frame ?? f.from, f1 = f.frame ?? f.to, col = f.kind === 'linear' ? '#ffd8a8' : f.kind === 'static' ? '#d0ebff' : '#ffc9c9';
        svg.push(`<rect x="${X(f0) - (f.frame != null ? 3 : 0)}" y="${y0}" width="${Math.max(6, X(f1) - X(f0))}" height="${h}" fill="${col}"/>`);
      }
      svg.push(`<text x="12" y="${y0 + 16}" font-weight="600">${k.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text><text x="12" y="${y0 + 34}" fill="#888">${lo.toFixed(2)} … ${hi.toFixed(2)}</text>`);
      svg.push(`<text x="12" y="${y0 + 52}" fill="#c92a2a">${report.curves[k].flags.map((f) => f.kind).filter((x, i, A) => A.indexOf(x) === i).join(', ')}</text>`);
      svg.push(`<polyline fill="none" stroke="#1c1b1a" stroke-width="1.6" points="${v.map((x, i) => (Number.isFinite(x) ? `${X(i).toFixed(1)},${Y(x).toFixed(1)}` : '')).filter(Boolean).join(' ')}"/>`);
      svg.push(`<line x1="${PADL}" x2="${CW - 20}" y1="${y0 + h}" y2="${y0 + h}" stroke="#ddd"/>`);
    });
    svg.push(`<text x="${PADL}" y="${keys.length * RH + 30}" fill="#888">frames ${Math.round(a * fps)}–${Math.round(b * fps)} at ${fps} fps · orange: linear run · red: dead start/stop · blue: static ≥ 0.6 s</text></svg>`);
    const dir = path.join(ROOT, 'review'); mkdir(dir);
    const base = path.join(dir, `graph_${fmt}_${a}-${b}`);
    fs.writeFileSync(base + '.json', JSON.stringify(report, null, 1));
    const gp = await browser.newPage({ viewport: { width: CW, height: keys.length * RH + 40 } });
    await gp.setContent(svg.join(''));
    await gp.screenshot({ path: base + '.png' }); await gp.close();
    console.log('wrote', path.relative(ROOT, base) + '.png/.json', `(${keys.length} curves, ${N} frames)`);
    for (const k of keys) for (const f of report.curves[k].flags) console.log(`  ${f.kind.padEnd(10)} ${k}: ${f.frame != null ? `frame ${Math.round(a * fps) + f.frame}` : `frames ${Math.round(a * fps) + f.from}–${Math.round(a * fps) + f.to}`}${f.seconds ? ` (${f.seconds} s)` : ''}`);
  } else if (has('at')) {
    const dir = path.join(ROOT, 'review/stills', fmt); mkdir(dir);
    for (const t of String(opt('at', '0')).split(',').map(Number)) {
      const f = path.join(dir, `t${t.toFixed(3)}.png`); fs.writeFileSync(f, await F.png(t)); console.log('wrote', path.relative(ROOT, f));
    }
  } else {
    const fps = +opt('fps', DRAFT ? 30 : F.FPS);
    const blur = !DRAFT && String(opt('blur', '1')) !== '0';
    const [a, b] = has('range') ? String(opt('range')).split(',').map(Number) : [0, F.DUR];
    const out = path.join(ROOT, 'renders', has('range') ? `clip_${fmt}_${a}-${b}.mp4` : `${DRAFT ? 'draft_' : ''}${fmt}.mp4`);
    mkdir(path.dirname(out));
    const withAudio = hasAudio && !has('range');
    const { p, done } = ffmpeg([
      '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${F.W}x${F.H}`, '-framerate', String(fps), '-probesize', '100M', '-i', '-',
      ...(withAudio ? ['-i', AUDIO] : []),
      '-c:v', 'libx264', '-preset', DRAFT ? 'veryfast' : 'slow', '-crf', String(opt('crf', DRAFT ? 22 : 16)), '-pix_fmt', 'yuv420p', '-profile:v', 'high',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
      ...(withAudio ? ['-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '320k', '-shortest'] : []),
      '-movflags', '+faststart', out,
    ]);
    const pm = !DRAFT && !has('range') ? posterOf(fmt) : null;
    const posterT = pm != null ? await F.secOf(pm) : null;
    if (!DRAFT && !has('range') && posterT == null) console.log(`note: no timeline.poster, so frame 0 is the thumbnail on X/Slack/Discord. Set it to the settled signature-moment beat.`);
    const N = Math.round((b - a) * fps), hist = {};
    const savePoster = (pngP) => {
      mkdir(path.join(ROOT, 'renders')); fs.writeFileSync(path.join(ROOT, `renders/poster_${fmt}.png`), pngP);
      run('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(ROOT, `renders/poster_${fmt}.png`), '-q:v', '2', path.join(ROOT, `renders/poster_${fmt}.jpg`)]);
    };
    const hashes = has('hashes') ? [] : null;   // --hashes: md5 of every raw frame → review/hashes_<fmt>.txt (compare renders exactly)
    const emit = async (i, rgb, sub, posterPng) => {
      if (hashes) hashes.push(`${i} ${crypto.createHash('md5').update(rgb).digest('hex')} ${sub}`);
      if (posterPng) savePoster(Buffer.from(posterPng));
      else if (blur) hist[sub] = (hist[sub] || 0) + 1;
      await write(p.stdin, Buffer.from(rgb.buffer, rgb.byteOffset, rgb.length));
      if (i % 60 === 0) process.stdout.write(`\r${fmt} frame ${i}/${N}  ${((Date.now() - t0) / 1000).toFixed(0)}s   `);
    };
    // Parallel workers: each runs its own Chromium on the same film and claims frames from a shared queue; frames
    // are written to ffmpeg strictly in order, so the encoder sees the same frames as a serial render.
    const WORKERS = Math.max(1, Math.min(N, +opt('workers', Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 3))))));
    if (WORKERS === 1) {
      const paint = frameRenderer(F, { fps, blur, a, posterT });
      for (let i = 0; i < N; i++) { const r = await paint(i); await emit(i, r.rgb, r.sub, r.posterPng); }
    } else {
      const shared = new SharedArrayBuffer(8), q = new Int32Array(shared), WIN = WORKERS * 3 + 4;
      const pending = new Map(); let next = 0, alive = WORKERS, wake = null, lastProgress = Date.now();
      const exits = [];
      const ws = Array.from({ length: WORKERS }, () => {
        const w = new Worker(new URL('./render-worker.mjs', import.meta.url), { workerData: {
          renderWorker: true, root: ROOT, url: filmURL(fmt), W: F.W, H: F.H, fps, blur, a, posterT, N, window: WIN, shared } });
        w.on('message', (m) => {
          if (m.log) console.log(m.log);
          else if (m.done) alive--;
          else pending.set(m.i, m);
          if (wake) { const f = wake; wake = null; f(); }
        });
        w.on('error', (e) => { console.error('[worker]', e); process.exit(1); });
        exits.push(new Promise((r) => w.once('exit', r)));   // listen from birth: a worker may exit before the writer catches up
        return w;
      });
      while (next < N) {
        const m = pending.get(next);
        if (!m) {
          if (!alive) throw new Error(`workers stopped before frame ${next}`);
          if (Date.now() - lastProgress > 180000) throw new Error(`no frame for 180 s while waiting for frame ${next} (${pending.size} buffered): a worker is stuck`);
          await new Promise((r) => { wake = r; setTimeout(r, 5000); });
          continue;
        }
        pending.delete(next);
        await emit(next, m.rgb, m.sub, m.posterPng);
        next++; lastProgress = Date.now(); Atomics.store(q, 1, next); Atomics.notify(q, 1);
      }
      await Promise.all(exits);
      console.log(`\n${WORKERS} workers`);
    }
    p.stdin.end(); await done;
    if (hashes) { mkdir(path.join(ROOT, 'review')); fs.writeFileSync(path.join(ROOT, `review/hashes_${fmt}.txt`), hashes.join('\n') + '\n'); }
    if (posterT != null) console.log(`\nposter: frame 0 = t ${posterT.toFixed(3)}s (${pm}) → renders/poster_${fmt}.jpg`);
    console.log(`\nwrote ${path.relative(ROOT, out)}  ${N} frames @ ${fps} fps${blur ? '  sub-frames ' + JSON.stringify(hist) : ''}${withAudio ? '  + ' + path.relative(ROOT, AUDIO) : '  (silent)'}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await F.page.close();
}
await browser.close(); server.close();
