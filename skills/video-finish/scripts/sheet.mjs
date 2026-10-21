#!/usr/bin/env node
// Contact sheet of any video, for LOOKING (and for the critic): one frame per beat (from beats.json) or every N s,
// in reading order with the times in <out>.json (no burned labels: works without drawtext), plus a phone-size version.
//
//   node sheet.mjs video.mp4 [--every 1.5 | --beats beats.json] [--out review/sheet.jpg] [--cols 6]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { args, ff, probe } from '../lib/ff.mjs';

const a = args();
const src = a._[0];
if (!src) { console.log('node sheet.mjs video.mp4 [--every 1.5 | --beats beats.json] [--out review/sheet.jpg] [--cols 6]'); process.exit(1); }
const p = probe(src);
let times;
if (a.beats) {
  const B = JSON.parse(fs.readFileSync(a.beats, 'utf8'));
  const beats = B.beats || B; const period = B.beat || (beats[1] - beats[0]) || 0.5;
  times = beats.filter((t) => t < p.duration - 0.05).map((t) => Math.min(p.duration - 0.05, t + period * 0.25));
} else {
  const every = +(a.every || 1.5);
  times = []; for (let t = 0; t < p.duration - 0.02; t += every) times.push(t);
}
const out = path.resolve(a.out || src.replace(/\.\w+$/, '') + '_sheet.jpg');
fs.mkdirSync(path.dirname(out), { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vs-sheet-'));
const wide = p.width >= p.height;
const tw = wide ? 480 : 270, th = Math.round((tw * p.height) / p.width / 2) * 2;
times.forEach((t, i) => ff(['-ss', t.toFixed(3), '-i', src, '-frames:v', '1', '-vf', `scale=${tw}:${th}:flags=lanczos`, path.join(tmp, `s${String(i).padStart(4, '0')}.png`)]));
const cols = +(a.cols || (wide ? 6 : 8)), rows = Math.ceil(times.length / cols);
ff(['-framerate', '1', '-i', path.join(tmp, 's%04d.png'), '-vf', `tile=${cols}x${rows}:padding=6:color=0x202020`, '-frames:v', '1', '-q:v', '3', out]);
ff(['-i', out, '-vf', `scale=${Math.round((360 / tw) * (cols * tw + (cols + 1) * 6))}:-2`, '-q:v', '4', out.replace(/\.jpg$/, '_phone.jpg')]);
fs.writeFileSync(out.replace(/\.jpg$/, '.json'), JSON.stringify({ src, times: times.map((t) => +t.toFixed(3)), cols, rows }, null, 1));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`✓ ${path.relative(process.cwd(), out)}  ${times.length} frames (${cols}×${rows}), times in ${path.basename(out).replace(/\.jpg$/, '.json')}; read left→right, top→bottom`);
