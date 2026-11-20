// Real sound effects for cues.json → audio/sfx.wav, through real-sfx (github.com/Clipwing/skills, skills/real-sfx) and the
// shared library in ~/.motion-reel/sfx (scripts/sfxlib.mjs). Replaces `node scripts/sfx.mjs` (the synth) whenever real-sfx
// is installed. Run from the project root after sync.mjs.
//   node scripts/sfx-real.mjs [--video renders/draft_16x9.mp4] [--keys-db N] [--critique]
// Every cue keeps its time and kind; real-sfx picks a recording per cue (rotating takes, matched brightness, pitched to
// the music by whole semitones when it is tonal), levels each one to its role against audio/music.wav, and writes the
// track. With --video it also checks the cue list belongs to that render. Its working files go to audio/real/.
// Then: python3 scripts/mix.py (levels in timeline.mix) and python3 scripts/soundcheck.py.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const REAL_SFX = process.env.REAL_SFX_DIR || path.join(os.homedir(), 'tools/clipwing-skills/skills/real-sfx');
const argv = process.argv.slice(2), one = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
if (!fs.existsSync(path.join(REAL_SFX, 'scripts/from_cues.py'))) {
  console.error(`real-sfx not found at ${REAL_SFX} (set REAL_SFX_DIR). Synth fallback: node scripts/sfx.mjs`); process.exit(1);
}
if (!fs.existsSync('cues.json')) { console.error('no cues.json: run node scripts/sync.mjs first'); process.exit(1); }
const TL = JSON.parse(fs.readFileSync('timeline.json', 'utf8'));
const abs = (p) => path.resolve(p), W = abs('audio/real/work'), R = abs('audio/real/result');
fs.rmSync(W, { recursive: true, force: true }); fs.mkdirSync(R, { recursive: true });
const video = one('--video');
const py = (script, args) => execFileSync('python3', [`scripts/${script}`, ...args], { cwd: REAL_SFX, maxBuffer: 1 << 27 }).toString();

const fromArgs = [abs('cues.json'), '--out', `${W}/cues.json`, '--ui', 'library', '--seed', String(hash(path.basename(process.cwd())))];
if (video) fromArgs.push('--video', abs(video));
if (one('--keys-db')) fromArgs.push('--keys-db', one('--keys-db'));
const log1 = py('from_cues.py', fromArgs);
const sheet = JSON.parse(fs.readFileSync(`${W}/cues.json`, 'utf8'));
if (!video) sheet.duration = +TL.duration;
// the kit's riser PEAKS on its cue (AUDIO.md §2: the cue sits on the drop); real-sfx's own default starts it there
for (const s of sheet.cues) if (s.label?.startsWith('riser')) s.anchor = 'peak';
// A pinned take (timeline.sfx[].take: a file, relative to the shared library or absolute) replaces real-sfx's own pick
// for that cue. The sound engineer pins one when soundreview.mjs hears the automatic take as the wrong sound.
const LIB = path.join(process.env.MOTION_REEL_HOME || path.join(os.homedir(), '.motion-reel'), 'sfx');
for (const c of JSON.parse(fs.readFileSync('cues.json', 'utf8')).cues.filter((c) => c.take)) {
  const file = path.isAbsolute(c.take) ? c.take : path.join(LIB, c.take);
  const s = sheet.cues.find((x) => Math.abs(x.t - c.t) < 0.03 && x.label?.startsWith(c.type));
  if (!fs.existsSync(file) || !s) { console.error(`take ${c.take} at ${c.t}s: ${s ? 'no such file' : 'no cue there'}`); process.exit(1); }
  const role = s.pick?.role ?? s.role;   // real-sfx levels a named file by its role, like its own picks
  delete s.pick; delete s.slice; Object.assign(s, { file, role });
}
fs.writeFileSync(`${W}/cues.json`, JSON.stringify(sheet, null, 1));

// real-sfx's per-film analysis cache fills a miss from the library index and keeps it by file mtime, so a stale index
// survives in it; the index (sfxlib, always --full) is the fresh source, and re-reading it costs nothing
fs.rmSync(`${R}/_work/analysis_cache.json`, { force: true });
const mixArgs = [`${W}/cues.json`, '--out', `${R}/film_sfx.mp4`];
if (fs.existsSync('audio/music.wav')) mixArgs.push('--base-audio', abs('audio/music.wav'), '--music-ref', abs('audio/music.wav'));
if (!video) mixArgs.push('--no-match-layer');
const log2 = py('mix.py', mixArgs);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${R}/film_sfx_sfx_track.wav`, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_f32le', 'audio/sfx.wav']);
fs.writeFileSync('audio/sfx.source', 'real-sfx\n');   // soundcheck.py judges crest timing per source

const pick = (log, re) => log.split('\n').filter((l) => re.test(l));
for (const l of [...pick(log1, /^(routed|declared|routes|picture moments)/), ...pick(log2, /^(cues:|WARN|tonal fit)/)]) console.log(l);
if (argv.includes('--critique')) {
  let c;   // critique.py exits 1 on a FIX verdict; the scores are on stdout either way
  try { c = py('critique.py', [`${R}/film_sfx_resolved_cues.json`, `${R}/film_sfx_sfx_track.wav`]); } catch (e) { c = String(e.stdout || ''); }
  console.log(pick(c, /^\| [a-z_]+ \|/).join('\n'));
  const fix = c.split('\n').findIndex((l) => l.startsWith('Three worst'));
  if (fix >= 0) console.log(c.split('\n').slice(fix, fix + 4).join('\n'));
}
console.log(`audio/sfx.wav ← real-sfx (${sheet.cues?.length ?? '?'} cues; report audio/real/result/film_sfx_cue_report.md)\nnext: python3 scripts/mix.py && python3 scripts/soundcheck.py`);

// a stable per-film seed: the same film always picks the same takes, two films start from different ones
function hash(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h % 100000; }
