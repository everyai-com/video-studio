#!/usr/bin/env node
// Quality control for any finished video: the studio rules, measured on the file itself.
//
//   node qc.mjs video.mp4 [--fmt 9x16] [--platform reels] [--dead 3.5] [--json]
//
// FAIL (exit 1): wrong size for the format, not H.264 yuv420p, loudness off target by > 1 LU,
//                true peak above -1 dBTP, frame 0 black (no poster), over the platform's length limit.
// WARN:          dead time (picture frozen longer than --dead s, default 3.5: something new every 2–4 s),
//                black stretches over 0.4 s, silence over 1.5 s, no audio track.
// Writes <video>.qc.json beside the file.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { args, size, probe, loudness, run } from '../lib/ff.mjs';

const PLATFORM_MAX = { reels: 180, tiktok: 600, shorts: 180, x: 140, linkedin: 600, youtube: Infinity };
const a = args();
const file = a._[0];
if (!file) { console.log('node qc.mjs video.mp4 [--fmt 9x16] [--platform reels|tiktok|shorts|x|linkedin|youtube] [--dead 3.5]'); process.exit(1); }
const p = probe(file);
const res = { file, duration: +p.duration.toFixed(3), size: `${p.width}x${p.height}`, fps: +p.fps.toFixed(3), checks: [] };
const add = (level, id, msg) => res.checks.push({ level, id, msg });

const vs = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,pix_fmt', '-of', 'json', file]).replace(/^[^{]*/, '')).streams?.[0] || {};
if (vs.codec_name !== 'h264' || vs.pix_fmt !== 'yuv420p') add('FAIL', 'codec', `${vs.codec_name} ${vs.pix_fmt}: deliver H.264 yuv420p`);
if (a.fmt) {
  const [W, H] = size(a.fmt);
  if (p.width !== W || p.height !== H) add('FAIL', 'size', `${p.width}x${p.height}, expected ${W}x${H} for ${a.fmt}`);
}
if (a.platform && p.duration > (PLATFORM_MAX[a.platform] ?? Infinity)) add('FAIL', 'length', `${p.duration.toFixed(1)} s is over ${a.platform}'s ${PLATFORM_MAX[a.platform]} s`);

if (!p.hasAudio) add('WARN', 'audio', 'no audio track');
else {
  const L = loudness(file);
  res.loudness = L;
  if (Math.abs(L.I + 14) > 1) add('FAIL', 'loudness', `${L.I.toFixed(1)} LUFS (target -14 ± 1)`);
  if (L.TP > -0.9) add('FAIL', 'peak', `true peak ${L.TP.toFixed(1)} dBTP (max -1)`);
}

const filt = (vf, af) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, ...(vf ? ['-vf', vf] : ['-vn']), ...(af ? ['-af', af] : ['-an']), '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr;
const dead = +(a.dead || 3.5);
const fr = filt(`freezedetect=n=0.002:d=${dead}`);
const freezes = [...fr.matchAll(/freeze_start: ([\d.]+)[\s\S]*?freeze_duration: ([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
freezes.forEach(([s, d]) => add('WARN', 'dead-time', `picture still for ${d.toFixed(1)} s from ${s.toFixed(1)} s: something new every 2–4 s`));
const bl = filt('blackdetect=d=0.4:pic_th=0.97');
[...bl.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].forEach((m) => {
  const s = +m[1], e = +m[2];
  if (s < 1 / (p.fps || 30)) add('FAIL', 'poster', 'frame 0 is black: bake the poster in as frame 0');
  else add('WARN', 'black', `black ${s.toFixed(2)}–${e.toFixed(2)} s`);
});
if (p.hasAudio) {
  const si = filt(null, 'silencedetect=n=-50dB:d=1.5');
  [...si.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].forEach((m) => add('WARN', 'silence', `silence ${(+m[1]).toFixed(1)}–${(+m[2]).toFixed(1)} s`));
}

res.pass = !res.checks.some((c) => c.level === 'FAIL');
fs.writeFileSync(file.replace(/\.\w+$/, '') + '.qc.json', JSON.stringify(res, null, 2));
if (a.json) console.log(JSON.stringify(res, null, 2));
else {
  console.log(`QC ${res.pass ? 'PASS' : 'FAIL'}  ${file}  ${res.size}@${res.fps}  ${res.duration} s${res.loudness ? `  ${res.loudness.I.toFixed(1)} LUFS ${res.loudness.TP.toFixed(1)} dBTP` : ''}`);
  for (const c of res.checks) console.log(`  ${c.level.padEnd(4)} ${c.id.padEnd(10)} ${c.msg}`);
}
process.exit(res.pass ? 0 : 1);
