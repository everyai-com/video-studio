#!/usr/bin/env node
// Reframe one clip to another aspect (16:9 → 9:16, 1:1, 4:5) with a camera that follows the subject on springs.
// Each focus key is its own spring released at its time (never restarted), so the pan has weight and no jerks.
//
//   node reframe.mjs in.mp4 --fmt 9x16 [--keys '[[0,0.5],[3.2,0.8]]'] [--focus 0.5] [--preset default] [--out out.mp4]
//
// keys: [[seconds, focus], …], focus 0..1 across the spare width (0 = keep the left edge, 1 = the right edge).
// Pick keys by LOOKING at a contact sheet of the source (sheet.mjs) and noting where the subject is.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { args, size, ff, probe } from '../lib/ff.mjs';
import { focusCommands } from '../lib/reframe.mjs';

const a = args();
const src = a._[0];
if (!src || !a.fmt) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 9).join('\n')); process.exit(1); }
const [W, H] = size(a.fmt);
const p = probe(src);
const sc = Math.max(W / p.width, H / p.height);
const sw = Math.ceil((p.width * sc) / 2) * 2, sh = Math.ceil((p.height * sc) / 2) * 2;
const keys = a.keys ? JSON.parse(a.keys) : [[0, +(a.focus ?? 0.5)]];
const fps = p.fps || 30;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vs-reframe-'));
const cmds = path.join(tmp, 'focus.cmd');
const horizontal = sw - W >= sh - H;
fs.writeFileSync(cmds, focusCommands(keys, { dur: p.duration, fps, span: horizontal ? sw - W : sh - H, axis: horizontal ? 'x' : 'y', preset: a.preset || 'default' }));
const out = path.resolve(a.out || src.replace(/(\.\w+)$/, `_${a.fmt}$1`));
const crop = horizontal ? `crop=${W}:${H}:0:${Math.round((sh - H) / 2)}` : `crop=${W}:${H}:${Math.round((sw - W) / 2)}:0`;
ff(['-i', src, '-vf', `scale=${sw}:${sh}:flags=lanczos,sendcmd=f='${cmds}',${crop},setsar=1`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
  '-c:a', 'copy', '-movflags', '+faststart', out]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`✓ ${path.relative(process.cwd(), out)}  ${W}x${H}, ${keys.length} focus key(s), panning ${horizontal ? 'x' : 'y'}`);
