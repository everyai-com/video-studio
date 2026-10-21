// ffmpeg / ffprobe helpers shared by the video-finish scripts.
import { spawnSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function run(cmd, args, { quiet = true } = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.error) throw new Error(`${cmd} not found: ${r.error.message}`);
  if (r.status !== 0) {
    const tail = (r.stderr || '').trim().split('\n').slice(-12).join('\n');
    throw new Error(`${cmd} failed (${r.status})\n  ${cmd} ${args.join(' ')}\n${tail}`);
  }
  if (!quiet && r.stderr) process.stderr.write(r.stderr);
  return r.stdout + r.stderr;
}

export const ff = (args) => run('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args]);

/** { duration, width, height, fps, hasAudio, hasVideo, alpha } */
export function probe(file) {
  if (!fs.existsSync(file)) throw new Error(`missing file: ${file}`);
  const out = run('ffprobe', ['-v', 'error', '-show_entries',
    'format=duration:stream=codec_type,width,height,r_frame_rate,pix_fmt,duration', '-of', 'json', file]);
  const j = JSON.parse(out.slice(out.indexOf('{')));
  const v = (j.streams || []).find((s) => s.codec_type === 'video');
  const a = (j.streams || []).find((s) => s.codec_type === 'audio');
  const [n, d] = (v?.r_frame_rate || '0/1').split('/').map(Number);
  return {
    duration: parseFloat(j.format?.duration ?? v?.duration ?? a?.duration ?? 0),
    width: v?.width || 0, height: v?.height || 0,
    fps: d ? n / d : 0, hasVideo: !!v, hasAudio: !!a,
    alpha: /a|rgba|argb|yuva/.test(v?.pix_fmt || '') && !/^yuv4[0-9]{2}p/.test(v?.pix_fmt || ''),
    image: /\.(png|jpe?g|webp)$/i.test(file),
  };
}

/** Integrated loudness, true peak and LRA of a file (EBU R128). */
export function loudness(file) {
  const out = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-']);
  const j = JSON.parse(out.slice(out.lastIndexOf('{'), out.lastIndexOf('}') + 1));
  return { I: +j.input_i, TP: +j.input_tp, LRA: +j.input_lra, thresh: +j.input_thresh, offset: +j.target_offset };
}

/** Two-pass loudnorm to a target (default -14 LUFS, -1 dBTP). Returns the measured result after. */
export function normalize(inFile, outFile, { I = -14, TP = -1, LRA = 11 } = {}) {
  const m = loudness(inFile);
  ff(['-i', inFile, '-af',
    `loudnorm=I=${I}:TP=${TP}:LRA=${LRA}:measured_I=${m.I}:measured_TP=${m.TP}:measured_LRA=${m.LRA}:measured_thresh=${m.thresh}:offset=${m.offset}:linear=true,aresample=48000`,
    '-ar', '48000', '-c:a', 'pcm_s24le', outFile]);
  return loudness(outFile);
}

/** Spawn ffmpeg reading raw frames on stdin. Returns { write(buf), end() → Promise }. */
export function framePipe(args) {
  const p = spawn('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => p.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`)))));
  return {
    write: (buf) => new Promise((res) => (p.stdin.write(buf) ? res() : p.stdin.once('drain', res))),
    end: () => { p.stdin.end(); return done; },
  };
}

export const FORMATS = {
  '16x9': [1920, 1080], '9x16': [1080, 1920], '1x1': [1080, 1080], '4x5': [1080, 1350],
  '4k': [3840, 2160], '21x9': [2560, 1080],
};

export function size(fmt) {
  if (Array.isArray(fmt)) return fmt;
  if (FORMATS[fmt]) return FORMATS[fmt];
  const m = /^(\d+)x(\d+)$/.exec(fmt || '');
  if (m && +m[1] > 64) return [+m[1], +m[2]];
  throw new Error(`unknown format "${fmt}" (use ${Object.keys(FORMATS).join(', ')} or WxH)`);
}

export function args(argv = process.argv.slice(2)) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const nx = argv[i + 1];
      if (nx === undefined || nx.startsWith('--')) o[k] = true; else { o[k] = nx; i++; }
    } else o._.push(a);
  }
  return o;
}

export const rel = (base, p) => (p == null ? p : path.isAbsolute(p) ? p : path.resolve(base, p));
export const fmtT = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
