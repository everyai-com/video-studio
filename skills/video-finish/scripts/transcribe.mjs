#!/usr/bin/env node
// Word timings for captions and edits. Uses the best engine available, in order:
//   1. whisper.cpp   (whisper-cli on PATH; model from --model or $WHISPER_MODEL)       local, free
//   2. faster-whisper (python module)                                                   local, free
//   3. OpenAI        (OPENAI_API_KEY; whisper-1 with word timestamps)                    paid, small
//   4. --script script/script.json: no recognition; words spread over each beat's VO window by syllables
//      (good enough for captions of a generated or recorded VO that follows the script exactly)
//
//   node transcribe.mjs <audio-or-video> [--out words.json] [--lang en] [--engine whisper.cpp|faster-whisper|openai]
//   node transcribe.mjs --script script/script.json [--out words.json]
//
// Output: [{ "w": "Hello", "s": 0.12, "e": 0.44 }, ...] plus <out>.txt (plain transcript) and <out>.srt.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { args, ff } from '../lib/ff.mjs';

const a = args();
const outFile = path.resolve(a.out || 'words.json');
const has = (c) => spawnSync('which', [c]).status === 0;
let words = null, engine = a.engine;

const syll = (w) => Math.max(1, (w.toLowerCase().replace(/[^a-z]/g, '').match(/[aeiouy]+/g) || []).length);
if (a.script) {
  const S = JSON.parse(fs.readFileSync(a.script, 'utf8'));
  words = [];
  for (const b of S.beats || []) {
    if (!b.vo || !b.t) continue;
    const ws = b.vo.split(/\s+/).filter(Boolean), total = ws.reduce((n, w) => n + syll(w) + 0.6, 0);
    let t = b.t[0]; const span = (b.t[1] - b.t[0]) * 0.94;
    for (const w of ws) { const d = (span * (syll(w) + 0.6)) / total; words.push({ w, s: +t.toFixed(3), e: +(t + d * 0.9).toFixed(3) }); t += d; }
  }
  engine = 'script';
} else {
  const src = a._[0];
  if (!src) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 14).join('\n')); process.exit(1); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vs-asr-'));
  const wav = path.join(tmp, 'a.wav');
  ff(['-i', src, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav]);
  const tryCpp = () => {
    const bin = has('whisper-cli') ? 'whisper-cli' : has('whisper-cpp') ? 'whisper-cpp' : null;
    const model = a.model || process.env.WHISPER_MODEL;
    if (!bin || !model) return null;
    const r = spawnSync(bin, ['-m', model, '-f', wav, '-ml', '1', '-sow', '-oj', '-of', path.join(tmp, 'o'), ...(a.lang ? ['-l', a.lang] : [])], { encoding: 'utf8' });
    if (r.status !== 0) return null;
    const j = JSON.parse(fs.readFileSync(path.join(tmp, 'o.json'), 'utf8'));
    return (j.transcription || []).map((x) => ({ w: x.text.trim(), s: x.offsets.from / 1000, e: x.offsets.to / 1000 })).filter((x) => x.w);
  };
  const tryFaster = () => {
    const code = `import json,sys\nfrom faster_whisper import WhisperModel\nm=WhisperModel(${JSON.stringify(a.model || 'small')},compute_type='int8')\nseg,_=m.transcribe(sys.argv[1],word_timestamps=True${a.lang ? `,language=${JSON.stringify(a.lang)}` : ''})\nprint(json.dumps([{'w':w.word.strip(),'s':round(w.start,3),'e':round(w.end,3)} for s in seg for w in s.words]))`;
    const r = spawnSync('python3', ['-c', code, wav], { encoding: 'utf8', maxBuffer: 1 << 26 });
    return r.status === 0 ? JSON.parse(r.stdout.trim().split('\n').pop()) : null;
  };
  const tryOpenAI = async () => {
    if (!process.env.OPENAI_API_KEY) return null;
    const fd = new FormData();
    fd.append('file', new Blob([fs.readFileSync(wav)]), 'a.wav');
    fd.append('model', 'whisper-1'); fd.append('response_format', 'verbose_json'); fd.append('timestamp_granularities[]', 'word');
    if (a.lang) fd.append('language', a.lang);
    const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: fd });
    if (!r.ok) { console.error('openai:', r.status, await r.text()); return null; }
    return (await r.json()).words.map((x) => ({ w: x.word, s: x.start, e: x.end }));
  };
  const order = engine ? [engine] : ['whisper.cpp', 'faster-whisper', 'openai'];
  for (const e of order) {
    words = e === 'whisper.cpp' ? tryCpp() : e === 'faster-whisper' ? tryFaster() : await tryOpenAI();
    if (words?.length) { engine = e; break; }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  if (!words?.length) {
    console.error('No transcription engine worked. Install one: brew install whisper-cpp (+ a ggml model, WHISPER_MODEL=path), or pip install --user faster-whisper, or set OPENAI_API_KEY. For a VO that follows the script: --script script/script.json');
    process.exit(2);
  }
}

// punctuation from the recogniser stays on the word; merge leading-apostrophe fragments ("'s")
words = words.reduce((acc, w) => { if (/^['’]/.test(w.w) && acc.length) { acc[acc.length - 1].w += w.w; acc[acc.length - 1].e = w.e; } else acc.push({ ...w }); return acc; }, []);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(words, null, 0).replace(/},{/g, '},\n{'));
const base = outFile.replace(/\.json$/, '');
fs.writeFileSync(base + '.txt', words.map((w) => w.w).join(' ') + '\n');
// SRT sidecar: sentence-ish lines of ≤ 42 chars, ≤ 7 s
const pad = (n, l = 2) => String(Math.floor(n)).padStart(l, '0');
const stamp = (t) => `${pad(t / 3600)}:${pad((t % 3600) / 60)}:${pad(t % 60)},${pad((t % 1) * 1000, 3)}`;
const lines = []; let cur = [];
for (const w of words) {
  const len = cur.reduce((n, x) => n + x.w.length + 1, 0) + w.w.length;
  if (cur.length && (len > 42 || w.e - cur[0].s > 7)) { lines.push(cur); cur = []; }
  cur.push(w);
  if (/[.!?]$/.test(w.w)) { lines.push(cur); cur = []; }
}
if (cur.length) lines.push(cur);
fs.writeFileSync(base + '.srt', lines.map((l, i) => `${i + 1}\n${stamp(l[0].s)} --> ${stamp(l[l.length - 1].e)}\n${l.map((x) => x.w).join(' ')}\n`).join('\n'));
console.log(`✓ ${path.relative(process.cwd(), outFile)}  ${words.length} words via ${engine}  (+ .txt, .srt)`);
