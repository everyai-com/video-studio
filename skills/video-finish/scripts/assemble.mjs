#!/usr/bin/env node
// Assemble a master from a cut list: clips in order (hard cuts only), alpha overlays on top,
// clip audio + VO + music (ducked under speech) + SFX, loudness to -14 LUFS / -1 dBTP, and the
// poster frame baked in as frame 0. Then runs qc.mjs on the result.
//
//   node assemble.mjs cut.json [--draft]
//
// cut.json (paths relative to the file):
// {
//   "fmt": "9x16", "fps": 30, "bg": "#0b0b0c",
//   "clips": [
//     { "src": "footage/hook.mp4", "in": 0.4, "out": 3.1, "fit": "cover", "focus": [0.5, 0.4], "audio": true, "gain": 0 },
//     { "src": "reel/renders/9x16.mp4" },                                 // whole file
//     { "src": "footage/wide.mp4", "out": 4, "reframe": [[0, 0.3], [2.1, 0.7]] },  // spring-smoothed pan, see reframe.mjs
//     { "src": "stills/card.png", "dur": 1.6 }
//   ],
//   "overlays": [ { "src": "captions_9x16.mov", "at": 0 }, { "src": "reel/renders/callout.mov", "at": 2.4 } ],
//   "audio": {
//     "music": { "src": "audio/music.wav", "gain": -4, "in": 0 },
//     "vo":    { "src": "audio/vo.wav", "at": 0.15 },
//     "duck":  0.3,                              // music level under speech (0..1); 1 = no ducking
//     "sfx":   [ { "src": "sfx/hit.wav", "at": 2.95, "gain": -8 } ]
//   },
//   "loudness": -14,
//   "poster": 6.2,                               // seconds into the master; baked in as frame 0
//   "out": "renders/master_9x16.mp4"
// }
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { args, size, ff, probe, normalize, rel } from '../lib/ff.mjs';
import { focusCommands } from '../lib/reframe.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const a = args();
if (!a._[0]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 30).join('\n')); process.exit(1); }
const cutFile = path.resolve(a._[0]);
const base = path.dirname(cutFile);
const cut = JSON.parse(fs.readFileSync(cutFile, 'utf8'));
const fmt = cut.fmt || '16x9';
const [W, H] = size(cut.size || fmt);
const fps = +(cut.fps || 30);
const bg = cut.bg || '#000000';
const draft = !!a.draft;
const out = rel(base, cut.out || `renders/master_${fmt}.mp4`);
fs.mkdirSync(path.dirname(out), { recursive: true });
const work = fs.mkdtempSync(path.join(path.dirname(out), '.assemble-'));
// One lossy generation only: every intermediate is lossless and fast, the final encode is the only slow one.
const mid = ['-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0'];
const enc = draft ? ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22'] : ['-c:v', 'libx264', '-preset', 'slow', '-crf', '16'];
const vfmt = ['-pix_fmt', 'yuv420p', '-r', String(fps)];

// ---- 1. normalize every clip to W×H@fps, trimmed, plus its own audio (or silence) -----------------
const parts = [];
let T = 0;
cut.clips.forEach((c, i) => {
  const src = rel(base, c.src);
  const p = probe(src);
  const tin = +(c.in || 0);
  const dur = p.image ? +(c.dur || 2) : +((c.out ?? p.duration) - tin);
  if (!(dur > 0)) throw new Error(`clip ${i}: zero or negative duration`);
  const v = path.join(work, `v${i}.mkv`), au = path.join(work, `a${i}.wav`);
  const fit = c.fit || 'cover';
  const [fx, fy] = Array.isArray(c.focus) ? c.focus : [c.focus ?? 0.5, 0.5];
  let chain;
  if (c.reframe) {
    // pan a fixed-size crop over time with springs: crop x driven per frame by sendcmd
    const sc = Math.max(W / p.width, H / p.height);
    const sw = Math.ceil(p.width * sc / 2) * 2, sh = Math.ceil(p.height * sc / 2) * 2;
    const cmds = path.join(work, `r${i}.cmd`);
    fs.writeFileSync(cmds, focusCommands(c.reframe, { dur, fps, span: sw - W, axis: 'x', preset: c.preset || 'default' }));
    chain = `scale=${sw}:${sh}:flags=lanczos,sendcmd=f='${cmds.replace(/'/g, "\\'")}',crop=${W}:${H}:0:${Math.round((sh - H) * fy)}`;
  } else if (fit === 'contain') {
    chain = `scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=${bg}`;
  } else {
    chain = `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H}:(iw-${W})*${fx}:(ih-${H})*${fy}`;
  }
  const inArgs = p.image ? ['-loop', '1', '-framerate', String(fps), '-t', String(dur), '-i', src] : ['-ss', String(tin), '-t', String(dur), '-i', src];
  ff([...inArgs, '-vf', `${chain},setsar=1,fps=${fps}`, '-an', ...mid, ...vfmt, '-frames:v', String(Math.round(dur * fps)), v]);
  if (c.audio && p.hasAudio) {
    ff(['-ss', String(tin), '-t', String(dur), '-i', src, '-vn', '-af', `volume=${c.gain || 0}dB,aresample=48000,apad`, '-t', String(dur), '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', au]);
  } else {
    ff(['-f', 'lavfi', '-t', String(dur), '-i', 'anullsrc=r=48000:cl=stereo', '-c:a', 'pcm_s16le', au]);
  }
  parts.push({ v, au, at: T, dur: Math.round(dur * fps) / fps, src: c.src });
  T += Math.round(dur * fps) / fps;
});
const DUR = T;

// ---- 2. concat (hard cuts; the studio never crossfades) ----------------------------------------------
const listV = path.join(work, 'v.txt');
fs.writeFileSync(listV, parts.map((p) => `file '${p.v}'`).join('\n'));
const body = path.join(work, 'body.mkv');
ff(['-f', 'concat', '-safe', '0', '-i', listV, '-c', 'copy', body]);
const listA = path.join(work, 'a.txt');
fs.writeFileSync(listA, parts.map((p) => `file '${p.au}'`).join('\n'));
const clipAudio = path.join(work, 'clipaudio.wav');
ff(['-f', 'concat', '-safe', '0', '-i', listA, '-c:a', 'pcm_s16le', clipAudio]);

// ---- 4. sound: clip audio + VO + music (ducked under speech) + SFX → -14 LUFS --------------------------
const A = cut.audio || {};
const ains = ['-i', clipAudio];
let ag = '[0:a]aresample=48000,aformat=channel_layouts=stereo[clip];';
const speech = ['[clip]'];
let n = 1;
if (A.vo) {
  const vo = typeof A.vo === 'string' ? { src: A.vo } : A.vo;
  ains.push('-i', rel(base, vo.src));
  ag += `[${n}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${vo.gain || 0}dB,adelay=${Math.round((vo.at || 0) * 1000)}:all=1[vo];`;
  speech.push('[vo]'); n++;
}
const beds = [];
if (A.music) {
  const m = typeof A.music === 'string' ? { src: A.music } : A.music;
  ains.push('-i', rel(base, m.src));
  ag += `[${n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=start=${m.in || 0},asetpts=PTS-STARTPTS,volume=${m.gain ?? -4}dB,adelay=${Math.round((m.at || 0) * 1000)}:all=1[mus];`;
  n++;
  const duck = A.duck ?? 0.3;
  if (duck < 1 && speech.length) {
    ag += `${speech.join('')}amix=inputs=${speech.length}:normalize=0,asplit=2[sp][key];`;
    const ratio = Math.min(20, Math.max(2, 1 / Math.max(duck, 0.05)));
    ag += `[mus][key]sidechaincompress=threshold=0.02:ratio=${ratio.toFixed(1)}:attack=15:release=320:makeup=1[musd];`;
    beds.push('[sp]', '[musd]');
  } else beds.push(...speech, '[mus]');
} else beds.push(...speech);
(A.sfx || []).forEach((s, i) => {
  ains.push('-i', rel(base, s.src));
  ag += `[${n}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${s.gain ?? -8}dB,adelay=${Math.round((s.at || 0) * 1000)}:all=1[s${i}];`;
  beds.push(`[s${i}]`); n++;
});
ag += `${beds.join('')}amix=inputs=${beds.length}:normalize=0:duration=longest,apad,atrim=0:${DUR}[aout]`;
const premix = path.join(work, 'premix.wav');
ff([...ains, '-filter_complex', ag, '-map', '[aout]', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s24le', premix]);
const mix = path.join(work, 'mix.wav');
const silent = probe(premix) && spawnSync('ffmpeg', ['-hide_banner', '-i', premix, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/max_volume: (-?[\d.inf]+) dB/)?.[1];
let lufs = null;
if (silent && silent !== '-inf' && +silent > -80) lufs = normalize(premix, mix, { I: cut.loudness ?? -14 }); else fs.copyFileSync(premix, mix);

// ---- 5. one final encode: overlays + poster as frame 0 + mix ---------------------------------------------
const ovs = (cut.overlays || []).map((o) => ({ ...o, src: rel(base, o.src) }));
const ins = ['-i', body];
let g = '', last = '0:v';
ovs.forEach((o, i) => {
  const p = probe(o.src);
  ins.push(...(p.image ? ['-loop', '1', '-framerate', String(fps), '-t', String(o.dur || DUR - (o.at || 0)), '-i', o.src] : ['-i', o.src]));
  const at = +(o.at || 0);
  const scale = o.fit === 'none' ? '' : `scale=${o.w ? `${Math.round(o.w * W)}:-1` : `${W}:${H}`}:flags=lanczos,`;
  g += `[${i + 1}:v]${scale}format=yuva420p,setpts=PTS-STARTPTS+${at}/TB[o${i}];`;
  const x = o.x != null ? Math.round(o.x * W) : 0, y = o.y != null ? Math.round(o.y * H) : 0;
  g += `[${last}][o${i}]overlay=${x}:${y}:eof_action=pass:format=auto[m${i}];`;
  last = `m${i}`;
});
if (cut.poster != null) {
  // the settled signature frame replaces frame 0: same frame count, audio untouched
  const pt = Math.min(Math.max(0, +cut.poster), DUR - 1 / fps);
  const pf = Math.round(pt * fps);
  g += `[${last}]split=2[pa][pb];[pa]trim=start_frame=${pf}:end_frame=${pf + 1},setpts=PTS-STARTPTS[pp];[pb]trim=start_frame=1,setpts=PTS-STARTPTS[pr];[pp][pr]concat=n=2:v=1[pc];`;
  last = 'pc';
}
g += `[${last}]format=yuv420p[vout]`;
const ai = ovs.length + 1;
ff([...ins, '-i', mix, '-filter_complex', g, '-map', '[vout]', '-map', `${ai}:a`, ...enc, ...vfmt, '-t', String(DUR),
  '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', out]);
if (cut.poster != null) {
  const posterBase = out.replace(/\.mp4$/, '') + '_poster';
  ff(['-i', out, '-frames:v', '1', posterBase + '.png']);
  ff(['-i', out, '-frames:v', '1', '-q:v', '2', posterBase + '.jpg']);
}
fs.rmSync(work, { recursive: true, force: true });
console.log(`✓ ${path.relative(process.cwd(), out)}  ${W}x${H}@${fps}  ${DUR.toFixed(2)} s  ${parts.length} clips, ${ovs.length} overlays${lufs ? `, ${lufs.I.toFixed(1)} LUFS / ${lufs.TP.toFixed(1)} dBTP` : ', no audio'}`);
const qc = spawnSync(process.execPath, [path.join(here, 'qc.mjs'), out, '--fmt', fmt], { stdio: 'inherit' });
process.exit(qc.status ?? 0);
