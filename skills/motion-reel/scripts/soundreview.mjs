// The sound engineer's review (reference/AUDIO.md §8): every measurement the kit and its sound tools make, in one report
// to read, LOOK at and score. Run from the project root after sfx-real.mjs, and again after the final mux.
//   node scripts/soundreview.mjs [--fmt 16x9] [--no-ears] [--no-sheet]
// It re-mixes (mix.py is deterministic, so the report always matches the stems), runs soundcheck.py, real-sfx's critique,
// verify and review picture, judges every recording by ear (ears.py: does each take sound like its cue?), and runs
// earshot's critique and sheet on the film as heard. Writes review/sound/: report.md (problems worst first, then the
// numbers), takes.json, design.png, sheet.png. It measures and lists; the sound engineer decides and fixes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REAL_SFX = process.env.REAL_SFX_DIR || path.join(os.homedir(), 'tools/clipwing-skills/skills/real-sfx');
const EAR_PY = process.env.EARSHOT_PY || path.join(os.homedir(), 'tools/earshot/.venv/bin/python');
const EARSHOT = process.env.EARSHOT || path.join(os.homedir(), 'tools/earshot/.venv/bin/earshot');
const LEDGER = path.join(process.env.MOTION_REEL_HOME || path.join(os.homedir(), '.motion-reel'), 'ledger.json');
const argv = process.argv.slice(2), has = (k) => argv.includes(k), one = (k, d) => (has(k) ? argv[argv.indexOf(k) + 1] : d);
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const sh = (cmd, args, cwd) => {   // stdout either way: critique.py exits 1 on a FIX verdict, its scores still on stdout
  try { return execFileSync(cmd, args, { cwd, maxBuffer: 1 << 27, stdio: ['ignore', 'pipe', 'pipe'] }).toString(); }
  catch (e) { return String(e.stdout || ''); }
};
const abs = (p) => path.resolve(p), base = (f) => path.basename(f || '');
const mtime = (f) => (fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0);

const TL = readJSON('timeline.json');
if (!TL) { console.error('run from the project root (no timeline.json)'); process.exit(1); }
if (!fs.existsSync('audio/sfx.wav') || !fs.existsSync('cues.json')) { console.error('needs cues.json and audio/sfx.wav: sync.mjs, then sfx-real.mjs'); process.exit(1); }
const fmt = one('--fmt', TL.formats[0]), OUT = 'review/sound';
fs.mkdirSync(OUT, { recursive: true });
const problems = [];   // sev 0 blocker, 1 major, 2 minor
const P = (sev, text) => problems.push({ sev, text });
const md = [];

// 0. stale stages: every later file must be newer than the one it is made from
if (mtime('timeline.json') > mtime('cues.json')) P(0, 'timeline.json changed after cues.json: node scripts/sync.mjs, then sfx-real.mjs');
else if (mtime('cues.json') > mtime('audio/sfx.wav')) P(0, 'cues.json changed after audio/sfx.wav: node scripts/sfx-real.mjs');

// 1. music: real, credited, never another film's
const tr = TL.music?.track, film = path.basename(process.cwd());
if (TL.music?.source === 'synth' || TL.music?.source === 'audition') P(1, `music is ${TL.music.source === 'synth' ? 'the synth scratch score' : 'not picked yet'}: run the audition (AUDIO.md §1) before the finals`);
if (tr) {
  const key = `${tr.source}:${tr.id}`, other = readJSON(LEDGER, { music: [] }).music.filter((m) => m.key === key && m.film !== film);
  if (other.length) P(0, `music "${tr.title}" is also in ${other.map((m) => m.film).join(', ')}: the ledger allows one film per track`);
  if (!fs.existsSync('audio/CREDITS.md')) P(1, 'no audio/CREDITS.md for the supplied track');
}

// 2. the mix (re-made from the stems) and its warnings
const mixLog = sh('python3', [path.join(HERE, 'mix.py')]);
const mixLines = mixLog.split('\n');
mixLines.forEach((l, i) => {
  if (!l.startsWith('WARNING')) return;
  const more = []; for (let j = i + 1; j < mixLines.length && mixLines[j].startsWith('  '); j++) more.push(mixLines[j].trim());
  P(1, `mix.py: ${l.replace(/^WARNING:\s*/, '')}${more.length ? ` ${more.join('; ')}` : ''}`);
});

// 3. soundcheck: hits vs the bed, timing, phone band, seams, mono, edges, the decoded MP4
sh('python3', [path.join(HERE, 'soundcheck.py'), '--fmt', fmt]);
const SC = readJSON('review/soundcheck.json', { checks: {}, warnings: [] }), C = SC.checks;
const mp4off = C.mp4?.[fmt]?.offset_ms;
for (const w of SC.warnings) {
  if (/off the mix after decoding/.test(w) && Math.abs(mp4off) > 50) P(0, `renders/${fmt}.mp4 still carries an older mix: node scripts/render.mjs --mux`);
  else P(/off the mix|true peak .* after AAC/.test(w) ? 0 : 1, `soundcheck: ${w}`);
}

// 4. real-sfx's own judges, when it made the SFX
const RES = 'audio/real/result/film_sfx_resolved_cues.json', TRK = 'audio/real/result/film_sfx_sfx_track.wav';
const real = fs.existsSync(RES) && fs.readFileSync('audio/sfx.source', 'utf8').trim() === 'real-sfx';
let axes = [], listen = [], takes = [];
if (real) {
  const crit = sh('python3', ['scripts/critique.py', abs(RES), abs(TRK)], REAL_SFX);
  axes = crit.split('\n').filter((l) => /^\| [a-z_]+ \| [\d.]+ \|/.test(l)).map((l) => l.split('|').map((s) => s.trim())).map(([, axis, score, basis]) => ({ axis, score: +score, basis }));
  // match and loudness judge real-sfx's intermediate render against a replaced layer; in the kit mix.py sets both
  for (const a of axes) if (a.score < 8 && !['match', 'loudness'].includes(a.axis)) P(1, `real-sfx ${a.axis} ${a.score}/10: ${a.basis}`);
  const li = crit.split('\n'), at = li.findIndex((l) => l.startsWith('Listen to these'));
  if (at >= 0) for (let j = at + 1; j < li.length && /^\s+\d\./.test(li[j]); j++) listen.push(li[j].trim());
  const V = JSON.parse(sh('python3', ['scripts/verify.py', abs(RES), abs(TRK), '--json'], REAL_SFX) || '{"rows":[]}');
  for (const r of V.rows.filter((r) => r.judged && !r.ok)) P(1, `${r.label} at ${r.t}s lands ${r.off_ms} ms off its frame (tolerance ${r.tol_ms})`);
  if (V.peak_db > -1) P(0, `the SFX track clips (peak ${V.peak_db.toFixed(1)} dBFS before the master)`);
  sh('python3', ['scripts/review.py', abs(RES), abs(TRK), '--out', abs(`${OUT}/design.png`)], REAL_SFX);

  // 5. every recording by ear: is the pop a pop?
  const R = readJSON(RES).cues, cues = readJSON('cues.json').cues, uses = {};
  for (const c of R) if (c.file) (uses[c.file] ||= []).push(c.t);
  let ears = {};
  if (!has('--no-ears') && fs.existsSync(EAR_PY)) {
    const job = [...new Map(R.filter((c) => c.file && fs.existsSync(c.file)).map((c) => [c.file, { file: c.file, role: c.role || c.label.split(' ')[0] }])).values()];
    fs.writeFileSync(`${OUT}/.ears_job.json`, JSON.stringify(job));
    sh(EAR_PY, ['-I', path.join(HERE, 'ears.py'), `${OUT}/.ears_job.json`, '--out', `${OUT}/takes.json`]);
    ears = Object.fromEntries(readJSON(`${OUT}/takes.json`, []).map((e) => [e.file, e]));
  }
  takes = R.map((c) => {
    const k = cues.find((q) => Math.abs(q.t - c.t) < 0.03 && c.label?.startsWith(q.type)), e = ears[c.file] || {};
    return { t: +c.t.toFixed(3), type: k?.type ?? c.role, what: k?.what ?? '', take: base(c.file), file: c.file, pinned: !!k?.take, uses: uses[c.file]?.length ?? 1,
      role: e.role, ok: e.ok, p: e.p, verdict: e.verdict, like: e.like, lost_to: e.lost_to };
  });
  const wrong = new Map();
  for (const r of takes.filter((r) => r.ok === false)) (wrong.get(r.file) || wrong.set(r.file, []).get(r.file)).push(r);
  for (const [, rs] of wrong) {
    const r = rs[0], hook = rs.some((x) => x.t < 0.5) ? ' (the first sound: the hook)' : '';
    P(1, `${r.take} plays as the ${r.type} at ${rs.map((x) => `${x.t}s`).join(', ')}${hook} but sounds like ${r.lost_to || r.like?.[0]} (p ${r.p}, ${r.verdict}): pin another take`);
  }
  for (const [f, ts] of Object.entries(uses)) if (ts.length > 3) P(2, `${base(f)} plays ${ts.length} times (${ts.map((t) => t.toFixed(2)).join(', ')} s)`);
}

// 6. the film as heard: earshot's critique against professional launch films, and its sheet to LOOK at
const mp4 = `renders/${fmt}.mp4`;
let heard = fs.existsSync(mp4) && mp4off != null && Math.abs(mp4off) <= 2 ? mp4 : null;
if (!heard) {
  const v = [mp4, `renders/draft_${fmt}.mp4`].find((f) => fs.existsSync(f));
  heard = v ? `${OUT}/_film.mp4` : 'audio/mix.wav';
  if (v) sh('ffmpeg', ['-v', 'error', '-y', '-i', v, '-i', 'audio/mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-shortest', heard]);
}
let EC = null;
if (fs.existsSync(EARSHOT)) {
  sh(EARSHOT, ['critique', heard, '--json', '--out', `${OUT}/earshot_critique.json`]);
  EC = readJSON(`${OUT}/earshot_critique.json`);
  // its hit rate counts the music's own drums (a 128 bpm kick is 2.1/s by itself, AUDIO.md §7): mix.py's density judges the effects
  for (const a of EC?.actions || []) P(a.metric === 'hit_rate' ? 2 : a.weight === 'critical' ? 0 : a.weight === 'major' ? 1 : 2,
    `earshot ${a.metric}: ${a.action}${a.metric === 'hit_rate' ? " (counts the music's kick too: mix.py's hit density is the effects' number)" : ''}`);
  if (!has('--no-sheet')) {
    const cues = readJSON('cues.json').cues;
    fs.writeFileSync(`${OUT}/.cues_earshot.json`, JSON.stringify({ fps: TL.fps || 60, events: cues.map((c, i) => ({ f: Math.round(c.t * (TL.fps || 60)), kind: c.type, id: i })) }));
    sh(EARSHOT, ['sheet', heard, '--cues', `${OUT}/.cues_earshot.json`, '-o', `${OUT}/sheet.png`]);
  }
}

// 7. the report
problems.sort((a, b) => a.sev - b.sev);
const SEV = ['blocker', 'major', 'minor'], n = (s) => problems.filter((p) => p.sev === s).length;
const f1 = (v, d = 1) => (v == null ? '—' : typeof v === 'number' ? v.toFixed(d) : v);
md.push(`# Sound review: ${TL.title || film}`, '',
  `Heard: \`${heard}\`. Music: ${tr ? `"${tr.title}" by ${tr.artist || '?'} (${tr.source} ${tr.id})` : TL.music?.source || '?'}. SFX: ${real ? 'real-sfx' : 'synth (sfx.mjs)'}, ${readJSON('cues.json').cues.length} cues.`,
  `${problems.length} problems: ${n(0)} blocker, ${n(1)} major, ${n(2)} minor.`, '', '## Problems, worst first', '',
  ...(problems.length ? problems.map((p, i) => `${i + 1}. **${SEV[p.sev]}** ${p.text}`) : ['None measured. That is not the same as good: LOOK at the pictures and listen to the moments below.']), '');
if (takes.length) md.push('## Every take, by ear (ears.py)', '', '| t | cue | what | take | uses | sounds like | p | ok |', '|---|---|---|---|---|---|---|---|',
  ...takes.map((r) => `| ${r.t} | ${r.type}${r.pinned ? ' (pinned)' : ''} | ${r.what} | ${r.take} | ${r.uses} | ${(r.like || []).slice(0, 2).join('; ') || '—'} | ${f1(r.p, 2)} | ${r.ok == null ? '—' : r.ok ? 'yes' : '**no**'} |`), '');
if (C.hits?.cues) md.push('## Hits against the music as heard (soundcheck)', '', `Average ${C.hits.mean_over_bed_db} dB vs the bed (house rule: under it, never below ${C.hits.window_db[0]} dB). SFX bus ${readJSON('audio/sfx_balance.json', {}).sfx_bus_db ?? '?'} dB.`, '',
  '| t | cue | what | dB vs bed | crest ms |', '|---|---|---|---|---|', ...C.hits.cues.map((r) => `| ${r.t} | ${r.type} | ${r.what} | ${r.over_bed_db} | ${r.crest_ms ?? '—'} |`), '');
const lufs = EC?.metrics?.find((m) => m.metric === 'lufs_i'), tp = EC?.metrics?.find((m) => m.metric === 'true_peak');
md.push('## Numbers', '',
  `- Loudness ${f1(lufs?.value)} LUFS, true peak ${f1(tp?.value)} dBTP (as heard). Phone band ${f1(C.phone_band?.phone_minus_full_db)} dB vs full.`,
  `- Mono fold ${f1(C.mono?.fold_loss_db)} dB (worst 400 ms ${f1(C.mono?.worst_window_loss_db)} dB at ${f1(C.mono?.worst_at)} s). Edges: first 0.5 s ${f1(C.edges?.first_half_second_db)} dB vs the film, last 20 ms ${f1(C.edges?.last_20ms_peak_dbfs)} dBFS.`,
  `- Music seams: ${(C.music_seams || []).length ? C.music_seams.map((s) => `${s.t} s click ${s.click_x}x hole ${s.hole_db} dB`).join('; ') : 'one segment, no cuts'}.`,
  ...(axes.length ? [`- real-sfx: ${axes.map((a) => `${a.axis} ${a.score}`).join(', ')} (match and loudness are mix.py's call in the kit).`] : []),
  ...(EC ? [`- earshot: ${EC.verdict}, score ${f1(EC.score, 2)}, realness ${f1(EC.realness?.p_real, 2)}. ${EC.summary || ''}`, ...(EC.tips || []).map((t) => `  - tip: ${t}`)] : []), '',
  '## Look and listen', '',
  `- LOOK at \`${OUT}/design.png\` (SFX waveform and spectrogram, a red line per cue) and \`${OUT}/sheet.png\` (the film as heard: frames, spectrogram, events, loudness, sync).`,
  ...(listen.length ? ['- The moments the numbers are least sure of (real-sfx):', ...listen.map((l) => `  - ${l}`)] : []), '');
fs.writeFileSync(`${OUT}/report.md`, md.join('\n'));
console.log(`${problems.length} problems: ${n(0)} blocker, ${n(1)} major, ${n(2)} minor`);
problems.forEach((p, i) => console.log(`${String(i + 1).padStart(2)}. ${SEV[p.sev].padEnd(7)} ${p.text}`));
console.log(`→ ${OUT}/report.md (LOOK at design.png and sheet.png)`);
