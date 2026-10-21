// Crew mode: the editor's edit decision list (docs/edl.json) → timeline.json (reference/CREW.md). Run from the project root.
//   node scripts/edl.mjs check      the editor's rules: lanes, cuts on the grid, pacing, reading holds, hook, end card
//   node scripts/edl.mjs compile    check, then write timeline.json (duration, marks, music sections, sfx, poster, edl)
//                                   and the shot <script> block in film/index.html. Then run sync.mjs as usual.
//   node scripts/edl.mjs new <id> --lane brush|anatomy|clayzo|engine    start film/shots/<id>.js from the shot template
// sfx entries take an optional nudge (beats, + later) for sync without moving the mark.
// Shots are in order; every beat inside a shot is LOCAL (0 = the shot's first beat). Compiled marks:
//   <id> (start), <id>_end, and <id>.<mark> for each local mark, all in film beats.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SKILL = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [cmd, arg] = process.argv.slice(2);
const opt = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const LANES = ['engine', 'clayzo', 'anatomy', 'brush'];
// cut → how the engine overlaps the two shots (beats of pre-roll on the incoming shot, post-roll on the outgoing)
const CUTS = { hard: { pre: 0, post: 0 }, match: { pre: 0, post: 0 }, whip: { pre: 0.25, post: 0.25 }, wipe: { pre: 0.5, post: 0.5 }, push: { pre: 0.5, post: 0.5 } };
const SFX_FOR_CUT = { whip: 'whoosh', wipe: 'whoosh', push: 'whoosh' };

const read = () => {
  const f = path.join(ROOT, 'docs/edl.json');
  if (!fs.existsSync(f)) { console.error('no docs/edl.json (template: <skill>/templates/crew/edl.json)'); process.exit(1); }
  return JSON.parse(fs.readFileSync(f, 'utf8'));
};
const cutOf = (s) => (typeof s.in === 'string' ? { cut: s.in } : { cut: 'hard', ...(s.in || {}) });

function check(E, { quiet = false } = {}) {
  const errs = [], warns = [], P = 60 / E.bpm;
  const say = (a, m) => a.push(m);
  if (!E.bpm) say(errs, 'edl.bpm is required');
  if (!Array.isArray(E.shots) || !E.shots.length) say(errs, 'edl.shots is empty');
  const ids = new Set();
  let b = 0;
  const rows = [];
  for (const [i, s] of (E.shots || []).entries()) {
    const c = cutOf(s);
    if (!s.id || !/^[a-z][a-z0-9_]*$/.test(s.id)) say(errs, `shot ${i}: id must be lower_snake_case`);
    if (ids.has(s.id)) say(errs, `shot ${s.id}: duplicate id`); ids.add(s.id);
    if (!LANES.includes(s.lane)) say(errs, `shot ${s.id}: lane must be one of ${LANES.join(', ')}`);
    if (!(s.beats > 0)) say(errs, `shot ${s.id}: beats must be > 0`);
    if (!CUTS[c.cut]) say(errs, `shot ${s.id}: cut "${c.cut}" is not a house cut (${Object.keys(CUTS).join(', ')}). Crossfades are banned.`);
    if (i === 0 && c.cut !== 'hard') say(warns, `shot ${s.id}: the first shot has nothing to cut from; its cut is ignored`);
    if (c.cut === 'match' && !c.on) say(errs, `shot ${s.id}: a match cut names the shape it matches on (in.on)`);
    // cuts land on the grid: every shot boundary on a beat (half-beats allowed with a reason: in.offbeat)
    if (Math.abs(b - Math.round(b)) > 1e-6 && !c.offbeat) say(warns, `shot ${s.id}: starts on beat ${b}, off the grid (set in.offbeat: true if intended)`);
    const secs = s.beats * P;
    // something new every 2–4 s: a long shot needs internal events
    const events = Object.values(s.marks || {}).map(Number).filter((x) => x > 0 && x < s.beats).sort((a, z) => a - z);
    const gaps = [0, ...events, s.beats].map((x, k, A) => (k ? (x - A[k - 1]) * P : 0)).slice(1);
    const longest = Math.max(...gaps);
    if (longest > 4.01) say(warns, `shot ${s.id}: ${longest.toFixed(1)} s with nothing new (house rule: 2–4 s). Add a mark for the next event.`);
    // reading: every must-read line needs max(0.8, 0.3 s/word) fully on, plus ~0.5 s to enter and leave
    // a line is "text" or { say, at: mark|beat, out?: mark|beat }: it holds from at (default 0) to out (default the shot's end)
    const local = (x, d) => (x == null ? d : typeof x === 'string' ? (s.marks || {})[x] : x);
    for (const item of s.text || []) {
      const line = typeof item === 'string' ? item : item.say;
      const a = typeof item === 'string' ? 0 : local(item.at, 0), z = typeof item === 'string' ? s.beats : local(item.out, s.beats);
      if (a == null || z == null) { say(errs, `shot ${s.id}: text "${line}" names a mark that doesn't exist`); continue; }
      const words = String(line).trim().split(/\s+/).length, need = Math.max(0.8, 0.3 * words) + 0.5, has = (z - a) * P;
      if (has < need - 1e-6) say(warns, `shot ${s.id}: "${line}" needs ~${need.toFixed(1)} s on screen; it has ${has.toFixed(1)} s (beats ${a}–${z})`);
    }
    for (const [k, v] of Object.entries(s.marks || {})) if (!(v >= 0 && v <= s.beats)) say(errs, `shot ${s.id}: mark ${k} = ${v} is outside the shot (0–${s.beats})`);
    for (const e of s.sfx || []) if (typeof e.at === 'string' && !(e.at in (s.marks || {}))) say(errs, `shot ${s.id}: sfx at "${e.at}" is not one of its marks`);
    rows.push({ id: s.id, lane: s.lane, cut: c.cut, from: b, beats: s.beats, secs: +secs.toFixed(2) });
    b += s.beats;
  }
  const total = b * P;
  const first = E.shots?.[0];
  if (first && !((first.text || []).length || Object.values(first.marks || {}).some((x) => x <= 4))) say(warns, `hook: the first shot shows no text and no event by beat 4 (2 s at 120 bpm)`);
  const last = E.shots?.[E.shots.length - 1];
  if (last && last.beats * P > 4.01) say(warns, `end card: the last shot runs ${(last.beats * P).toFixed(1)} s (keep the hold short; something must still move)`);
  if (E.poster != null && typeof E.poster !== 'number' && !/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)?$/.test(E.poster)) say(errs, `poster "${E.poster}" must be a film beat, <shot> or <shot>.<mark>`);
  if (!quiet) {
    console.log(`edl: ${E.shots?.length || 0} shots, ${b} beats = ${total.toFixed(2)} s at ${E.bpm} bpm`);
    for (const r of rows) console.log(`  b${String(r.from).padEnd(5)} ${r.id.padEnd(14)} ${r.lane.padEnd(8)} ${r.cut.padEnd(6)} ${String(r.beats).padStart(4)} beats  ${r.secs.toFixed(2)} s`);
    for (const m of errs) console.log('  ERROR', m);
    for (const m of warns) console.log('  WARN ', m);
  }
  return { errs, warns, total, beats: b };
}

function compile(E) {
  const r = check(E);
  if (r.errs.length) { console.log('not compiled: fix the errors first'); process.exit(1); }
  const tf = path.join(ROOT, 'timeline.json');
  const TL = fs.existsSync(tf) ? JSON.parse(fs.readFileSync(tf, 'utf8')) : {};
  TL.title = E.title || TL.title; TL.bpm = E.bpm; TL.fps = E.fps || TL.fps || 60;
  if (E.formats) TL.formats = E.formats;
  TL.duration = +r.total.toFixed(4);
  TL.marks = { hook: 0 };
  TL.sfx = [];
  const sections = [], shots = [];
  let b = 0;
  E.shots.forEach((s, i) => {
    const c = i === 0 ? { cut: 'hard' } : cutOf(s), ov = CUTS[c.cut];
    TL.marks[s.id] = b; TL.marks[`${s.id}_end`] = b + s.beats;
    for (const [k, v] of Object.entries(s.marks || {})) TL.marks[`${s.id}.${k}`] = b + v;
    const at = (x) => (typeof x === 'string' ? `${s.id}.${x}` : b + x);
    // nudge: the sound designer's fine offset in beats (+ later), so a hit can sit on the picture without moving its mark
    const atN = (e) => { const a = at(e.at); return e.nudge ? (typeof a === 'number' ? a : TL.marks[a] ?? (b + (s.marks || {})[e.at])) + e.nudge : a; };
    for (const e of s.sfx || []) { const { nudge, ...rest } = e; TL.sfx.push({ ...rest, at: atN(e), ...(e.to != null ? { to: at(e.to) } : {}), what: `${s.id}: ${e.what || e.type}${nudge ? ` (nudge ${nudge > 0 ? '+' : ''}${nudge})` : ''}` }); }
    if (i > 0 && SFX_FOR_CUT[c.cut] && !c.silent) TL.sfx.push({ at: s.id, type: SFX_FOR_CUT[c.cut], gain: 0.45, what: `${c.cut} into ${s.id}` });
    // L-cut: the next shot's music arrives before its picture (in.lead beats)
    if (s.music) sections.push({ at: Math.max(0, b - (c.lead || 0)), kind: s.music });
    shots.push({ id: s.id, lane: s.lane, from: b, to: b + s.beats, cut: c.cut, on: c.on || null, dir: c.dir || null, pre: i ? ov.pre : 0, post: 0, intent: s.intent || '' });
    b += s.beats;
  });
  // the outgoing shot stays up through the incoming shot's transition
  shots.forEach((s, i) => { if (shots[i + 1]) s.post = CUTS[shots[i + 1].cut].post; });
  TL.marks.done = b;
  if (sections.length) { TL.music = TL.music || { source: 'synth', chords: ['Am', 'F', 'C', 'G'] }; TL.music.sections = sections; }
  if (E.accents) { TL.music = TL.music || {}; TL.music.accents = E.accents; }
  if (E.poster != null) TL.poster = E.poster;
  TL.edl = { shots };
  fs.writeFileSync(tf, JSON.stringify(TL, null, 2));
  // shot scripts, in EDL order (DOM order = layer order: a later shot sits over an earlier one during an overlap)
  const ix = path.join(ROOT, 'film/index.html');
  let html = fs.readFileSync(ix, 'utf8');
  const block = `<!-- crew:shots (GENERATED by edl.mjs compile) -->\n${E.shots.map((s) => `<script src="shots/${s.id}.js"></script>`).join('\n')}\n<!-- /crew:shots -->`;
  if (html.includes('<!-- crew:shots')) html = html.replace(/<!-- crew:shots[\s\S]*?<!-- \/crew:shots -->/, block);
  else html = html.replace('<script src="film.js"></script>', `${block}\n<script src="film.js"></script>`);
  fs.writeFileSync(ix, html);
  const missing = E.shots.filter((s) => !fs.existsSync(path.join(ROOT, 'film/shots', `${s.id}.js`))).map((s) => s.id);
  console.log(`compiled → timeline.json (${b} beats, ${Object.keys(TL.marks).length} marks, ${TL.sfx.length} sfx) and film/index.html (${E.shots.length} shot scripts)`);
  if (missing.length) console.log(`  shots not written yet: ${missing.join(', ')}  (node scripts/edl.mjs new <id> --lane <lane>)`);
  console.log('next: node scripts/sync.mjs');
}

if (cmd === 'check') { const r = check(read()); process.exitCode = r.errs.length ? 1 : 0; }
else if (cmd === 'compile') compile(read());
else if (cmd === 'new') {
  const lane = opt('lane') || 'engine';
  const tpl = [path.join(ROOT, 'scripts/crew-templates', 'shot.js'), path.join(SKILL, 'templates/crew', 'shot.js')].find((f) => fs.existsSync(f));
  const dest = path.join(ROOT, 'film/shots', `${arg}.js`);
  if (!arg) { console.error('usage: edl.mjs new <id> --lane <lane>'); process.exit(1); }
  if (fs.existsSync(dest)) { console.error(`REFUSING: ${path.relative(ROOT, dest)} exists`); process.exit(2); }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, fs.readFileSync(tpl, 'utf8').replaceAll('__ID__', arg).replaceAll('__LANE__', lane));
  console.log(`wrote ${path.relative(ROOT, dest)}`);
} else console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 8).join('\n'));
