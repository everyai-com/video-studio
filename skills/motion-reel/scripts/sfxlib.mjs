// The shared library of REAL sound effects every film draws from: ~/.motion-reel/sfx/<library>/<type>/*.wav, each library
// with a catalog.json that real-sfx (github.com/Clipwing/skills, skills/real-sfx) indexes. Breadth is what keeps films
// from sounding alike: real-sfx's critique scores "variety" by how many distinct recordings a film uses, and a type with
// five takes repeats itself in any film with more than five of those cues.
//
//   node scripts/sfxlib.mjs status                         what each library holds, per type
//   node scripts/sfxlib.mjs grow [--types pop,whoosh] [--per 16]   add Mixkit recordings (Mixkit Sound Effects Free License)
//   node scripts/sfxlib.mjs heygen --type whoosh --query "fast air whoosh, short" [--n 8]   HeyGen SFX (HyperFrames sign-in)
//   node scripts/sfxlib.mjs tidy                           keep only clean single hits for pop / click / camera (grow does it)
//   node scripts/sfxlib.mjs ears [--dry] [--force]         every file must sound like its type, by ear (grow does it)
//   node scripts/sfxlib.mjs index                          rebuild real-sfx's index after any change (grow and heygen do it)
//
// Every new file is gated by earshot realness (a code-synthesized-sounding file is moved to ~/.motion-reel/sfx-rejected/).
// Already-held ids are skipped, so `grow` can be re-run to add more.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hf } from './lib/hf.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

const HOME = process.env.MOTION_REEL_HOME || path.join(os.homedir(), '.motion-reel');
const ROOT = path.join(HOME, 'sfx'), REJECTED = path.join(HOME, 'sfx-rejected');   // rejects live OUTSIDE the library: real-sfx indexes every folder in it
const REAL_SFX = process.env.REAL_SFX_DIR || path.join(os.homedir(), 'tools/clipwing-skills/skills/real-sfx');
const EARSHOT = process.env.EARSHOT || path.join(os.homedir(), 'tools/earshot/.venv/bin/earshot');
const UA = { 'User-Agent': 'Mozilla/5.0 (motion-reel sfxlib)' };
// catalog type (real-sfx PACK_TYPE_ROLES) → Mixkit /free-sound-effects/<page>/ pages that hold it
const MIXKIT = {
  pop: ['pop', 'bubbles'], click: ['click', 'mouse', 'interface', 'tap'], whoosh: ['whoosh', 'swoosh', 'swish', 'transition', 'zoom'],
  riser: ['swell', 'cinematic'], impact: ['impact', 'hit', 'thud', 'boom'], camera: ['camera'], typing: ['keyboard', 'typewriter'],
  chime: ['chimes', 'notification', 'ding', 'sparkle'], paper: ['paper', 'page'], glass: ['glass'],
};

const argv = process.argv.slice(2), cmd = argv[0];
const one = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d), has = (k) => argv.includes(k);
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

function catalog(lib) { const f = path.join(ROOT, lib, 'catalog.json'); return { f, rows: readJSON(f, []) }; }
const rejects = (lib) => readJSON(path.join(REJECTED, lib, 'catalog.json'), []);
function reject(lib, r, why) {
  const src = path.join(ROOT, lib, r.file), rows = rejects(lib).filter((x) => x.file !== r.file);
  const dst = path.join(REJECTED, lib, r.file);   // keeps its folder: two libraries' copies of one id can't collide
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  if (fs.existsSync(src)) fs.renameSync(src, dst);
  fs.writeFileSync(path.join(REJECTED, lib, 'catalog.json'), JSON.stringify([...rows, { ...r, rejected: why }], null, 1));
}
function save(lib, rows) { fs.mkdirSync(path.join(ROOT, lib), { recursive: true }); fs.writeFileSync(path.join(ROOT, lib, 'catalog.json'), JSON.stringify(rows, null, 1)); }

// earshot realness on many files in one model load → { path: {verdict, p_real} }
function realness(files) {
  if (!files.length || !fs.existsSync(EARSHOT)) return {};
  try {
    const R = JSON.parse(execFileSync(EARSHOT, ['realness', ...files, '--json'], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString());
    const list = Array.isArray(R) ? R : R.results || R.files || [R];
    return Object.fromEntries(list.map((r) => [path.resolve(r.path), { verdict: r.verdict, p_real: r.p_real }]));
  } catch (e) { console.log(`  earshot realness failed: ${String(e.message).split('\n')[0]}`); return {}; }
}
function gate(lib, added) {
  const R = realness(added.map((r) => path.join(ROOT, lib, r.file)));
  const keep = [];
  for (const r of added) {
    const v = R[path.resolve(path.join(ROOT, lib, r.file))];
    if (v) r.realness = v;
    if (v && !/real/.test(v.verdict) && (v.p_real ?? 1) < 0.5) { reject(lib, r, 'sounds synthesized (earshot realness)'); console.log(`  rejected (sounds synthesized): ${r.title}`); }
    else keep.push(r);
  }
  return keep;
}
// Pops, clicks and shutters must be ONE clean hit: real-sfx's routes ask for a single onset, and the cue's picture
// lands on its crest. Mixkit's category pages mix in sounds that are not (a pour, a bird whistle, a lava bubble), and
// each one that stays in the catalog only narrows the takes real-sfx can rotate. Kept: a first crest within 6 dB of the
// peak, within 25 ms of the onset (a press and a louder release still pass), and nothing before it louder than 12 dB
// under the peak. Length is real-sfx's call: it trims tails per route.
const HIT_TYPES = { pop: 1, click: 1, camera: 1 };
const HIT_PY = `
import json, sys, soundfile as sf, numpy as np
out = {}
for p, maxd in json.loads(sys.argv[1]):
    y, sr = sf.read(p, always_2d=True); a = np.abs(y).max(1); pk = a.max() + 1e-12
    on = int(np.argmax(a > pk * 10 ** (-30 / 20))); hit = int(np.argmax(a > pk * 0.5))
    pre = float(20 * np.log10(a[on:hit - int(0.012 * sr)].max() / pk)) if hit - on > int(0.012 * sr) else -99.0
    att = (hit - on) / sr * 1000
    why = 'slow attack (%.0f ms)' % att if att > 25 else 'a sound before the hit' if pre > -12 else ''
    out[p] = why
print(json.dumps(out))`;
// Every recording starts at its sound: leading silence (under -50 dB of the peak) is cut to 2 ms. real-sfx aligns a
// cue on the file's onset and then pitches tonal sounds onto the music's notes by resampling, which stretches that
// silence: a 104 ms lead-in put a pop 11 ms before its picture. Trimmed files can't drift. Safe for every kind.
const TRIM_PY = `
import json, sys, soundfile as sf, numpy as np
n = 0
for p in json.loads(sys.argv[1]):
    y, sr = sf.read(p, always_2d=True, dtype='float32'); a = np.abs(y).max(1); pk = a.max() + 1e-12
    on = int(np.argmax(a > pk * 10 ** (-50 / 20))); cut = max(0, on - int(0.002 * sr))
    if cut > int(0.004 * sr): sf.write(p, y[cut:], sr, subtype='PCM_24'); n += 1
print(n)`;
function trim(lib) {
  const files = catalog(lib).rows.map((r) => path.join(ROOT, lib, r.file)).filter((f) => fs.existsSync(f));
  return files.length ? +execFileSync('python3', ['-c', TRIM_PY, JSON.stringify(files)], { maxBuffer: 1 << 26 }).toString().trim() : 0;
}
function tidy(libs = ['mixkit', 'hf-pixabay', 'heygen']) {
  let moved = 0, back = 0, trimmed = 0;
  for (const lib of libs) {
    if (!fs.existsSync(path.join(ROOT, lib, 'catalog.json'))) continue;
    // earlier tidy rejects go back first, so they're judged by today's rule (earshot rejects stay out)
    const at = (r) => [path.join(REJECTED, lib, r.file), path.join(REJECTED, lib, path.basename(r.file))].find((f) => fs.existsSync(f));
    const old = rejects(lib), redo = old.filter((r) => /^not a single hit/.test(r.rejected || '') && at(r));
    for (const r of redo) {
      const src = at(r); if (!src) continue;
      const { rejected, ...row } = r; fs.mkdirSync(path.dirname(path.join(ROOT, lib, r.file)), { recursive: true });
      fs.renameSync(src, path.join(ROOT, lib, r.file));
      save(lib, [...catalog(lib).rows, row]); back++;
    }
    // one recording, one row: the same Mixkit or HeyGen id brought in twice (two libraries merged) keeps its first copy
    const seen = new Set(), uniq = [];
    for (const r of catalog(lib).rows) {
      const id = r.mixkit_id ?? r.heygen_id ?? r.file;
      if (seen.has(id)) { reject(lib, r, 'duplicate of a recording already in the library'); continue; }
      seen.add(id); uniq.push(r);
    }
    save(lib, uniq);
    if (redo.length) fs.writeFileSync(path.join(REJECTED, lib, 'catalog.json'), JSON.stringify(old.filter((r) => !redo.includes(r)), null, 1));
    const { rows } = catalog(lib); if (!rows.length) continue;
    const check = rows.filter((r) => HIT_TYPES[r.type] && fs.existsSync(path.join(ROOT, lib, r.file))).map((r) => [path.join(ROOT, lib, r.file), HIT_TYPES[r.type]]);
    if (!check.length) continue;
    const W = JSON.parse(execFileSync('python3', ['-c', HIT_PY, JSON.stringify(check)], { maxBuffer: 1 << 26 }).toString());
    const keep = [];
    for (const r of rows) {
      const why = W[path.join(ROOT, lib, r.file)];
      if (!why) { keep.push(r); continue; }
      reject(lib, r, `not a single hit: ${why}`); moved++;
    }
    save(lib, keep);
    trimmed += trim(lib);
  }
  console.log(`tidy: ${back} earlier rejects re-judged; ${moved} not single hits now (in ${REJECTED}); leading silence cut on ${trimmed} file(s)`);
}

// By ear: a pop must sound like a pop. Mixkit's pop page holds a liquid bubble that passes every measured gate (one clean
// hit, real) and plays as bubbles under water; its riser shelf holds short whooshes. ears.py runs earshot's forced choice
// against the readings a wrong file would match. Each file is judged once (row.ears); a wrong one goes to the rejects
// with what it sounds like, so `grow` never fetches it again.
const EAR_ROLE = { pop: 'pop', click: 'click', camera: 'camera', impact: 'hit', thump: 'hit', whoosh: 'whoosh', riser: 'riser', chime: 'chime' };
function ears(libs = fs.readdirSync(ROOT).filter((d) => fs.existsSync(path.join(ROOT, d, 'catalog.json'))), dry = has('--dry')) {
  const py = path.join(path.dirname(EARSHOT), 'python');
  if (!fs.existsSync(py)) return console.log(`earshot not found at ${EARSHOT}: ears skipped`);
  for (const lib of libs) {
    const { rows } = catalog(lib);
    const todo = rows.filter((r) => EAR_ROLE[r.type] && (!r.ears || has('--force')) && fs.existsSync(path.join(ROOT, lib, r.file)));
    if (!todo.length) continue;
    const job = path.join(os.tmpdir(), `sfxlib-ears-${lib}.json`), out = job.replace(/\.json$/, '.out.json');
    fs.writeFileSync(job, JSON.stringify(todo.map((r) => ({ file: path.join(ROOT, lib, r.file), role: EAR_ROLE[r.type] }))));
    execFileSync(py, ['-I', path.join(HERE, 'ears.py'), job, '--out', out], { stdio: 'ignore' });
    const res = Object.fromEntries(readJSON(out, []).map((e) => [e.file, e]));
    for (const r of todo) {
      const e = res[path.join(ROOT, lib, r.file)];
      if (e && !e.error) r.ears = { ok: e.ok, p: e.p, verdict: e.verdict, like: e.lost_to || e.like?.[0] };
    }
    const bad = todo.filter((r) => r.ears && !r.ears.ok);
    for (const r of bad) console.log(`  ${dry ? 'would reject' : 'reject'} ${lib}/${r.file}: sounds like ${r.ears.like} (p ${r.ears.p}, ${r.ears.verdict})`);
    if (dry) { console.log(`${lib}: ${todo.length} judged by ear, ${bad.length} would go (--dry: nothing moved, nothing saved)`); continue; }
    for (const r of bad) reject(lib, r, `by ear: sounds like ${r.ears.like}, not a ${r.type} (p ${r.ears.p})`);
    save(lib, rows.filter((r) => !bad.includes(r)));
    console.log(`${lib}: ${todo.length} judged by ear, ${bad.length} moved to ${path.join(REJECTED, lib)}`);
  }
  if (dry) return;
  const by = {};
  for (const lib of libs) for (const r of catalog(lib).rows) if (EAR_ROLE[r.type]) by[r.type] = (by[r.type] || 0) + 1;
  const thin = Object.entries(by).filter(([, k]) => k < 8);
  if (thin.length) console.log(`thin shelves: ${thin.map(([t, k]) => `${t} ${k}`).join(', ')}: a film repeats takes there (grow --types ${thin.map(([t]) => t).join(',')}, or heygen)`);
}

function index() {
  if (!fs.existsSync(path.join(REAL_SFX, 'scripts/build_index.py'))) return console.log(`real-sfx not found at ${REAL_SFX}: set REAL_SFX_DIR`);
  // make sure real-sfx knows every library under ROOT
  const cf = path.join(REAL_SFX, 'config.json'), C = readJSON(cf, { libraries: [] });
  for (const lib of fs.readdirSync(ROOT).filter((d) => fs.existsSync(path.join(ROOT, d, 'catalog.json')))) {
    const p = path.join(ROOT, lib);
    if (!C.libraries.some((l) => path.resolve(l.path) === p)) { C.libraries = C.libraries.filter((l) => l.name !== lib); C.libraries.push({ name: lib, path: p, tier: 'main' }); }
  }
  fs.writeFileSync(cf, JSON.stringify(C, null, 2));
  // --full: build_index.py otherwise reuses a file's old measurements by path, and tidy rewrites files in place (the
  // trimmed lead-in), so a reused peak time lands every trimmed hit late
  console.log(execFileSync('python3', ['scripts/build_index.py', '--full'], { cwd: REAL_SFX, maxBuffer: 1 << 26 }).toString().trim().split('\n').slice(-3).join('\n'));
}

async function mixkitPage(page, n) {
  const out = [];
  for (let p = 1; out.length < n && p <= 3; p++) {
    const r = await fetch(`https://mixkit.co/free-sound-effects/${page}/${p > 1 ? `?page=${p}` : ''}`, { headers: UA });
    if (!r.ok) break;
    const h = await r.text(), cards = h.split('class="item-grid__item"').slice(1);
    if (!cards.length) break;
    for (const c of cards) {
      const id = (/data-audio-player-item-id-value="(\d+)"/.exec(c) || [])[1];
      const title = ((/<h2[^>]*>\s*([\s\S]*?)\s*<\/h2>/.exec(c) || [])[1] || '').replace(/<[^>]+>/g, '').trim();
      const dur = ((/data-test-id="duration">\s*(\d+):(\d+)/.exec(c)) || []).slice(1).map(Number);
      if (id && title) out.push({ id: +id, title, secs: dur.length ? dur[0] * 60 + dur[1] : null, page });
    }
  }
  return out;
}

async function grow() {
  const types = one('--types', Object.keys(MIXKIT).join(',')).split(','), per = +one('--per', 16);
  const { rows } = catalog('mixkit'), have = new Set([...rows, ...rejects('mixkit')].map((r) => r.mixkit_id));   // rejects are never fetched again
  const added = [];
  for (const type of types) {
    const pages = MIXKIT[type]; if (!pages) { console.log(`no Mixkit pages for type "${type}"`); continue; }
    let n = 0;
    for (const page of pages) {
      if (n >= per) break;
      for (const it of await mixkitPage(page, per * 2)) {
        if (n >= per) break;
        if (have.has(it.id) || (it.secs != null && it.secs > (type === 'riser' ? 12 : 6))) continue;
        const rel = `${type}/mixkit-${it.id}_${slug(it.title)}.wav`, dst = path.join(ROOT, 'mixkit', rel);
        const r = await fetch(`https://assets.mixkit.co/active_storage/sfx/${it.id}/${it.id}.wav`, { headers: UA });
        if (!r.ok) continue;
        fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, Buffer.from(await r.arrayBuffer()));
        have.add(it.id); n++;
        added.push({ type, file: rel, source: `Mixkit ${it.id} ${it.title}`, mixkit_id: it.id, title: it.title, need: type,
          licence: 'Mixkit Sound Effects Free License', page: `https://mixkit.co/free-sound-effects/${page}/` });
      }
    }
    console.log(`${type}: +${n}`);
  }
  const keep = gate('mixkit', added);
  save('mixkit', [...rows.filter((r) => fs.existsSync(path.join(ROOT, 'mixkit', r.file))), ...keep]);
  console.log(`mixkit: ${keep.length} new recordings kept (${added.length - keep.length} rejected)`);
  tidy(['mixkit']);
  ears(['mixkit']);
  index();
}

async function heygen() {
  const type = one('--type'), query = one('--query'), n = +one('--n', 8);
  if (!type || !query) throw new Error('--type <catalog type> --query "<concrete sound>" (e.g. "glass tap, short, bright")');
  const h = await hf(); if (!h.signedIn) throw new Error(`HeyGen SFX need the HyperFrames sign-in: ${h.why}`);
  const { rows } = catalog('heygen'), have = new Set([...rows, ...rejects('heygen')].map((r) => r.heygen_id));
  const added = [];
  for (const r of (await h.search(query, 'sound_effects', 25)).slice(0, n * 2)) {
    const id = String(r.id ?? slug(r.name)); if (have.has(id) || added.length >= n) continue;
    const tmp = path.join(ROOT, 'heygen', type, `.tmp-${slug(id)}`), rel = `${type}/heygen-${slug(r.name || id)}.wav`;
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    await h.download(r.audio_url, tmp);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-ar', '48000', path.join(ROOT, 'heygen', rel)]); fs.rmSync(tmp);
    added.push({ type, file: rel, source: `HeyGen ${r.name}`, heygen_id: id, title: r.name, description: r.description || '', need: type,
      licence: 'HeyGen sound effects (HyperFrames sign-in)', query });
  }
  const keep = gate('heygen', added);
  save('heygen', [...rows, ...keep]);
  console.log(`heygen ${type}: ${keep.length} kept for "${query}"`);
  tidy(['heygen']);
  ears(['heygen']);
  index();
}

function status() {
  if (!fs.existsSync(ROOT)) return console.log(`no library yet at ${ROOT}: node scripts/sfxlib.mjs grow`);
  for (const lib of fs.readdirSync(ROOT).filter((d) => fs.existsSync(path.join(ROOT, d, 'catalog.json')))) {
    const by = {}; for (const r of catalog(lib).rows) by[r.type] = (by[r.type] || 0) + 1;
    console.log(`${lib.padEnd(12)} ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([t, k]) => `${t} ${k}`).join(' · ')}`);
  }
}

const run = { status, grow, heygen, index, tidy: () => { tidy(); index(); }, ears: () => { ears(); if (!has('--dry')) index(); } }[cmd];
if (!run) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n').replace(/^\/\/ ?/gm, '')); process.exit(1); }
Promise.resolve(run()).catch((e) => { console.error(e.message); process.exit(1); });
