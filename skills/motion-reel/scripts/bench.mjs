// Regression bench for the KIT itself: re-run pinned finished films through the current scripts and engine, and
// compare their measurable health with the stored baseline. Run it after changing anything in the skill, before a
// client film depends on the change. Run from the kit root (the folder holding videos/).
//   node <skill>/scripts/bench.mjs              compare against bench/baseline/<film>.json
//   node <skill>/scripts/bench.mjs --update     accept the current numbers as the new baseline
//   options: --only <slug-substring>   --keep (leave the temp copies for inspection)
// Each film is copied to a temp folder (never touched in place). The copy gets the skill's current scripts/ and
// engine (core.js, type.js, lib/motion.js, and anatomy.js for anatomy films; the film's own film.js and index.html stay),
// then: music → beats (synth-scored films, timeline.music.source 'synth': the score is regenerated with the current
// music.py, so score changes are benched) → anatomy build (if any) → sync → sfx → mix →
// render --verify → render --draft → review.py → render --reading → render --audit → soundcheck.py. Numbers only; LOOK at the sheets yourself when a
// number moves.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SKILL = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const KIT = process.cwd();
const argv = process.argv.slice(2);
const has = (k) => argv.includes(`--${k}`);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : null;
const { films } = JSON.parse(fs.readFileSync(path.join(SKILL, 'bench/films.json'), 'utf8'));
const BASE = path.join(SKILL, 'bench/baseline'); fs.mkdirSync(BASE, { recursive: true });

const sh = (cwd, cmd, args) => {
  const t0 = Date.now(), r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 64e6 });
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || ''), s: (Date.now() - t0) / 1000 };
};
const num = (x) => (typeof x === 'string' ? parseFloat(x) : x);

// lower is better unless noted; tol = change that counts as a regression
const CHECKS = [
  ['deterministic', (m) => m.verify, 'bool'],
  ['near_blank_runs', (m) => m.metrics?.near_blank_frames?.length, 0],
  ['max_gap_s', (m) => m.metrics?.max_gap_between_visual_events?.seconds, 0.3],
  ['longest_static_s', (m) => m.metrics?.longest_static?.seconds, 0.3],
  ['sync_hits_mean_ms', (m) => m.metrics?.sync?.hits_mean_abs_ms, 8],
  ['lufs_off', (m) => { const i = num(String(m.metrics?.loudness?.I || '').split(' ')[0]); return Number.isFinite(i) ? +Math.abs(i + 14).toFixed(2) : null; }, 0.3],
  ['reading_short', (m) => m.reading_short, 0],
  ['sfx_warnings', (m) => m.sfx_warnings, 0],
  ['audit_fails', (m) => m.audit_fails, 0],
  ['soundcheck_warnings', (m) => m.soundcheck_warnings, 0],
  ['draft_render_s', (m) => m.draft_s, 'time'],
];

const rows = [];
for (const rel of films) {
  const src = path.join(KIT, rel), slug = path.basename(rel);
  if (only && !slug.includes(only)) continue;
  if (!fs.existsSync(path.join(src, 'timeline.json'))) { console.log(`skip ${rel}: not found`); continue; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `bench-${slug}-`));
  sh(KIT, 'rsync', ['-a', '--exclude', 'renders', '--exclude', 'review', '--exclude', 'refs', '--exclude', 'node_modules', src + '/', tmp + '/']);
  for (const f of fs.readdirSync(path.join(SKILL, 'scripts'))) if (f !== 'bench.mjs' && f !== 'init.sh') fs.cpSync(path.join(SKILL, 'scripts', f), path.join(tmp, 'scripts', f), { recursive: true });
  for (const f of ['core.js', 'type.js', 'lib/motion.js']) fs.copyFileSync(path.join(SKILL, 'engine', f), path.join(tmp, 'film', f));
  // anatomy-lane films get the current lane runtime, and their figures are rebuilt against the current kit
  if (fs.existsSync(path.join(tmp, 'film/anatomy.js'))) fs.copyFileSync(path.join(SKILL, 'engine/anatomy.js'), path.join(tmp, 'film/anatomy.js'));
  const nm = [path.join(src, 'node_modules'), path.join(KIT, 'node_modules'), path.join(SKILL, 'node_modules')].find((p) => fs.existsSync(path.join(p, 'playwright')));
  if (nm) fs.symlinkSync(nm, path.join(tmp, 'node_modules'));
  if (!fs.existsSync(path.join(tmp, 'package.json'))) fs.writeFileSync(path.join(tmp, 'package.json'), '{}');

  process.stdout.write(`${slug}: `);
  const m = { film: rel, at: new Date().toISOString() }, log = [];
  const step = (name, cmd, args) => { const r = sh(tmp, cmd, args); log.push(`$ ${cmd} ${args.join(' ')}\n${r.out}`); process.stdout.write(r.ok ? `${name} ` : `${name}(FAILED) `); return r; };
  m.music = JSON.parse(fs.readFileSync(path.join(tmp, 'timeline.json'), 'utf8')).music?.source === 'synth' ? 'regenerated' : 'stored';
  if (m.music === 'regenerated') { step('music', 'python3', ['scripts/music.py']); step('beats', 'python3', ['scripts/beats.py', 'audio/music.wav', '--stem', 'audio/drums.wav']); }
  if (fs.existsSync(path.join(tmp, 'anatomy'))) step('anatomy', 'node', ['scripts/anatomy.mjs', 'build']);
  step('sync', 'node', ['scripts/sync.mjs']);
  step('sfx', 'node', ['scripts/sfx.mjs']);
  const mix = step('mix', 'python3', ['scripts/mix.py']);
  m.sfx_warnings = (mix.out.match(/^\s+\d+\.\d+s \w+\s+(too loud|harsh)/gm) || []).length;
  const ver = step('verify', 'node', ['scripts/render.mjs', '--verify']);
  m.verify = ver.ok && /deterministic:/.test(ver.out);
  const dr = step('draft', 'node', ['scripts/render.mjs', '--draft']);
  m.draft_s = +dr.s.toFixed(1);
  if (dr.ok) { step('review', 'python3', ['scripts/review.py', 'bench', '--draft']); try { m.metrics = JSON.parse(fs.readFileSync(path.join(tmp, 'review/rbench/metrics.json'), 'utf8')); } catch {} }
  const knowsReading = /--reading/.test(fs.readFileSync(path.join(tmp, 'scripts/render.mjs'), 'utf8'));
  const rd = knowsReading ? step('reading', 'node', ['scripts/render.mjs', '--reading']) : { ok: false, out: '' };
  const rm = rd.ok && rd.out.match(/(\d+)\/(\d+) lines held/);
  m.reading_short = rm ? +rm[2] - +rm[1] : null;   // null: this kit version has no reading check
  // the film's own C.check facts (0 when it declares none) and the measured sound checks on the draft mix
  const au = step('audit', 'node', ['scripts/render.mjs', '--audit']);
  m.audit_fails = (au.out.match(/^\s+FAIL /gm) || []).length;
  const sc = fs.existsSync(path.join(tmp, 'scripts/soundcheck.py')) ? step('soundcheck', 'python3', ['scripts/soundcheck.py']) : null;
  m.soundcheck_warnings = sc ? (sc.out.match(/^\s+WARN /gm) || []).length : null;
  console.log(`(${tmp})`);
  fs.writeFileSync(path.join(tmp, 'bench.log'), log.join('\n'));

  const bf = path.join(BASE, `${slug}.json`), base = fs.existsSync(bf) ? JSON.parse(fs.readFileSync(bf, 'utf8')) : null;
  for (const [k, get, tol] of CHECKS) {
    const now = get(m), was = base ? get(base) : undefined;
    let flag = '';
    if (base && now != null && was != null) {
      if (tol === 'bool') flag = was && !now ? 'REGRESSION' : '';
      else if (tol === 'time') flag = now > was * 1.5 + 5 ? 'slower' : '';
      else flag = now > was + tol ? 'REGRESSION' : now < was - tol ? 'better' : '';
    }
    rows.push({ film: slug, check: k, baseline: was ?? '—', now: now ?? '—', flag });
  }
  if (has('update') || !base) { fs.writeFileSync(bf, JSON.stringify(m, null, 1)); console.log(`  baseline ${base ? 'updated' : 'created'}: ${path.relative(KIT, bf)}`); }
  if (!has('keep')) fs.rmSync(tmp, { recursive: true, force: true });
}

const w = (s, n) => String(s).padEnd(n);
console.log('\n' + w('film', 34) + w('check', 20) + w('baseline', 12) + w('now', 12) + 'flag');
for (const r of rows) console.log(w(r.film, 34) + w(r.check, 20) + w(r.baseline, 12) + w(r.now, 12) + r.flag);
const bad = rows.filter((r) => r.flag === 'REGRESSION');
console.log(bad.length ? `\n${bad.length} regression(s): LOOK at the film before shipping the kit change (--keep, then review/rbench/).` : '\nno regressions');
if (bad.length) process.exitCode = 1;
