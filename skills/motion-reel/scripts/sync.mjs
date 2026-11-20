// timeline.json (+ beats.json, audio/vo_placed.json) → cues.json (seconds) + film/data.js (window.TL / BEATS / VO).
// Run after ANY change to timeline.json, beats.json or the VO. Run from the project root.
//
// Beat → seconds uses the MEASURED grid (beats.json). Before the music exists it falls back to a nominal grid from
// timeline.bpm, so the film can be blocked out early. A cue lands on the nearest measured hit within ±40 ms of its
// beat time, otherwise on the beat itself. sfx events: { at: beat|mark, type, gain?, pitch?, pan?, what, take?, nudge? }
// Repeats: { at, to, every: beats, ... } expands to one cue per step (typing ticks, rolls).
//
// SFX in the music's key: with the synth score (or music.key set for a supplied track, e.g. "Am", "Eb"), every pitched
// sound (pop, click, tick, thump, riser) is tuned to a tone of the chord playing at its beat, so the effects sound like
// part of the track instead of laid on top. Successive pops/clicks walk the chord tones (root, 5th, 3rd…) for a small
// melody; typing ticks stay on the root with ±1.5 % humanising. An explicit `pitch` on an event wins; music.tune_sfx: false turns tuning off.
import fs from 'node:fs';

const TL = JSON.parse(fs.readFileSync('timeline.json', 'utf8'));
const measured = fs.existsSync('beats.json');
const G = measured ? JSON.parse(fs.readFileSync('beats.json', 'utf8'))
  : { bpm: TL.bpm, beat: 60 / TL.bpm, offset: 0, beats: [], hits: [], nominal: true };
const P = G.beat || 60 / TL.bpm;
const B = G.beats || [];
const beatOf = (m) => {
  if (typeof m === 'number') return m;
  if (!(m in TL.marks)) throw new Error(`unknown mark "${m}"`);
  return TL.marks[m];
};
const beatTime = (x) => {
  if (!B.length) return (G.offset || 0) + x * P;
  if (x <= 0) return B[0] + x * P;
  const i = Math.floor(x), f = x - i;
  if (i >= B.length - 1) return B[B.length - 1] + (x - B.length + 1) * P;
  return B[i] + f * (B[i + 1] - B[i]);
};
const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = mulberry32(2026);

// ---- harmony (same chord grammar as music.py: one chord per 4-beat bar, cycled)
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
function chordPcs(sym) {
  const m = /^([A-G])([#b]?)(m(?!aj))?(.*)$/.exec(sym); if (!m) throw new Error(`bad chord "${sym}"`);
  const pc = (PC[m[1]] + ({ '#': 1, b: -1 }[m[2]] || 0) + 12) % 12, minor = !!m[3], ext = m[4];
  let third = minor ? 3 : 4; if (/sus2/.test(ext)) third = 2; if (/sus4/.test(ext)) third = 5;
  return [pc, (pc + 7) % 12, (pc + third) % 12];          // root, 5th, 3rd: the order pops walk them in
}
const MU = TL.music || {};
const CH = MU.tune_sfx === false ? null
  : MU.key ? [chordPcs(MU.key)]
  : (MU.source || 'synth') === 'synth' ? (MU.chords || ['Am', 'F', 'C', 'G']).map(chordPcs) : null;
// characteristic frequency of each pitched sound at pitch 1 (see sfx.mjs), and which chord tones it may take
const NOMINAL = { pop: [1720, 3], click: [520, 3], tick: [650, 1], thump: [42, 1], riser: [880, 1] };
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const walk = {};
function tune(type, beat) {
  if (!CH || !NOMINAL[type]) return null;
  const [f0, ntones] = NOMINAL[type], pcs = CH[Math.floor(Math.max(0, beat) / 4) % CH.length].slice(0, ntones);
  const m0 = 69 + 12 * Math.log2(f0 / 440), cands = [];
  for (const pc of pcs) for (let m = Math.floor(m0) - 12; m <= m0 + 12; m++) if (((m % 12) + 12) % 12 === pc) cands.push(m);
  // the 3 nearest candidates within ±7 semitones (one per tone), walked in order: root, 5th, 3rd
  const near = pcs.map((pc) => cands.filter((m) => ((m % 12) + 12) % 12 === pc).sort((a, b) => Math.abs(a - m0) - Math.abs(b - m0))[0])
    .filter((m) => m != null && Math.abs(m - m0) <= 7);
  if (!near.length) return null;
  const k = (walk[type] = (walk[type] ?? -1) + 1), m = near[k % near.length];
  return { pitch: +(hz(m) / f0).toFixed(4), note: NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1) };
}

const events = [];
for (const ev of TL.sfx || []) {
  if (ev.every) {
    for (let x = beatOf(ev.at); x < beatOf(ev.to) - 1e-9; x += ev.every) events.push({ ...ev, at: +x.toFixed(4), mark: null });
  } else events.push({ ...ev, mark: typeof ev.at === 'string' ? ev.at : null });
}
const cues = events.map((ev) => {
  // nudge: the sound engineer's offset in beats (+ later) to sit a hit on its picture; a nudged cue is not snapped back
  const beat = beatOf(ev.at) + (ev.nudge || 0), target = beatTime(beat);
  let best = null;
  if (!ev.nudge) for (const h of G.hits || []) { const d = Math.abs(h.t - target); if (d <= 0.04 && (!best || d < Math.abs(best.t - target))) best = h; }
  const t = best ? best.t : target;
  const jitter = +(0.94 + rnd() * 0.12).toFixed(3), pan = ev.pan ?? +((rnd() - 0.5) * 0.5).toFixed(3);
  const tuned = ev.pitch == null ? tune(ev.type, beat) : null;
  if (tuned && ev.type === 'tick') tuned.pitch = +(tuned.pitch * (0.985 + (jitter - 0.94) * 0.25)).toFixed(4);   // typing: root ± 1.5 %, never robotic
  return {
    t: +t.toFixed(5), type: ev.type, gain: ev.gain ?? 0.8,
    pitch: ev.pitch ?? (tuned ? tuned.pitch : jitter), note: tuned ? tuned.note : null, pan,
    beat, mark: ev.mark, snapped_to_hit: !!best, snap_ms: +((t - target) * 1000).toFixed(2), what: ev.what || '',
    take: ev.take,   // a recording the sound engineer pinned (sfx-real.mjs); undefined is left out of cues.json
  };
}).filter((c) => c.t < TL.duration).sort((a, b) => a.t - b.t);
fs.writeFileSync('cues.json', JSON.stringify({ sr: 48000, duration: TL.duration, measured, cues }, null, 1));

const VO = fs.existsSync('audio/vo_placed.json') ? JSON.parse(fs.readFileSync('audio/vo_placed.json', 'utf8')) : [];
const { hits, ...grid } = G;
fs.mkdirSync('film', { recursive: true });
fs.writeFileSync('film/data.js', `// GENERATED by scripts/sync.mjs — do not edit\nwindow.TL = ${JSON.stringify(TL)};\nwindow.BEATS = ${JSON.stringify(grid)};\nwindow.VO = ${JSON.stringify(VO)};\n`);

console.log(`grid: ${measured ? `measured ${G.bpm} bpm, ${B.length} beats` : `NOMINAL ${TL.bpm} bpm (no beats.json yet)`}`);
console.log(`cues.json: ${cues.length} cues, ${cues.filter((c) => c.snapped_to_hit).length} on measured hits, ${cues.filter((c) => c.note).length} tuned to the chords${CH ? '' : ' (tuning off: set music.key for a supplied track)'} · film/data.js written${VO.length ? ` (${VO.length} VO phrases)` : ''}`);
for (const c of cues) console.log(`  ${c.t.toFixed(3)}s  b${String(c.beat).padEnd(6)} ${c.type.padEnd(7)} ${(c.note || '').padEnd(4)} ${c.snapped_to_hit ? 'hit ' + (c.snap_ms >= 0 ? '+' : '') + c.snap_ms + 'ms' : 'grid'}  ${c.what}`);
