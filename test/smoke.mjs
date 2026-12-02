#!/usr/bin/env node
// End-to-end smoke test of every department, offline, no paid calls. Needs Node, ffmpeg, Playwright Chromium.
//   npm test            (or: node test/smoke.mjs [--keep])
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SK = path.join(ROOT, 'skills');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'video-studio-smoke-'));
let failed = 0;
const step = (name, cmd, args, opts = {}) => {
  const t0 = Date.now();
  const r = spawnSync(cmd, args, { cwd: opts.cwd || T, encoding: 'utf8', maxBuffer: 1 << 26 });
  const ok = r.status === 0 && (!opts.expect || opts.expect(r.stdout + r.stderr));
  console.log(`${ok ? '✓' : '✗'} ${name.padEnd(42)} ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (!ok) { failed++; console.log((r.stdout + r.stderr).split('\n').slice(-15).map((l) => '    ' + l).join('\n')); }
  return r.stdout + r.stderr;
};
const ff = (args) => spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { cwd: T });
const node = process.execPath;

// ---- studio
step('studio: new production', node, [path.join(SK, 'video-studio/scripts/new.mjs'), 'prod', '--recipe', 'product-demo', '--fmt', '16x9,9x16']);
step('studio: ledger set + board', node, [path.join(SK, 'video-studio/scripts/ledger.mjs'), 'prod', 'set', 'shots', JSON.stringify([{ id: 's1', dept: 'screen', dur: 6, status: 'draft', what: 'create a project' }])]);
step('studio: ledger prints', node, [path.join(SK, 'video-studio/scripts/ledger.mjs'), 'prod'], { expect: (o) => /s1\s+screen/.test(o) });
step('studio: doctor (json)', node, [path.join(SK, 'video-studio/scripts/doctor.mjs'), '--json'], { expect: (o) => JSON.parse(o).length > 5 });

// ---- finish: synthetic sources
ff(['-f', 'lavfi', '-i', 'testsrc2=s=1920x1080:r=30:d=4', '-f', 'lavfi', '-i', 'sine=f=330:d=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', 'wide.mp4']);
ff(['-f', 'lavfi', '-i', 'sine=f=110:d=10,volume=0.4', 'music.wav']);
ff(['-f', 'lavfi', '-i', 'sine=f=500:d=3', 'vo.wav']);
fs.writeFileSync(path.join(T, 'script.json'), JSON.stringify({ beats: [{ t: [0.2, 2.6], vo: 'Most launch videos lose people in two seconds.' }, { t: [3, 5.4], vo: "Here's how the studio fixes that." }] }));
step('finish: transcribe --script', node, [path.join(SK, 'video-finish/scripts/transcribe.mjs'), '--script', 'script.json', '--out', 'words.json'], { expect: () => fs.existsSync(path.join(T, 'words.srt')) });
step('finish: captions (pop, 9x16)', node, [path.join(SK, 'video-finish/scripts/captions.mjs'), 'words.json', '--fmt', '9x16', '--out', 'cap.mov', '--dur', '6']);
step('finish: reframe 16x9 → 9x16', node, [path.join(SK, 'video-finish/scripts/reframe.mjs'), 'wide.mp4', '--fmt', '9x16', '--keys', '[[0,0.1],[1.5,0.9]]', '--out', 'tall.mp4']);
fs.mkdirSync(path.join(T, 'prod/finish'), { recursive: true });
fs.writeFileSync(path.join(T, 'prod/finish/cut.json'), JSON.stringify({
  fmt: '9x16', fps: 30, clips: [{ src: '../../wide.mp4', out: 3, reframe: [[0, 0.2], [1, 0.8]], audio: true }, { src: '../../tall.mp4', in: 1, out: 4 }],
  overlays: [{ src: '../../cap.mov', at: 0 }], audio: { music: { src: '../../music.wav' }, vo: { src: '../../vo.wav', at: 0.2 }, duck: 0.3 },
  poster: 2.5, out: 'master_9x16.mp4' }));
step('finish: assemble + QC', node, [path.join(SK, 'video-finish/scripts/assemble.mjs'), 'prod/finish/cut.json'], { expect: (o) => /QC PASS/.test(o) });
step('finish: contact sheet', node, [path.join(SK, 'video-finish/scripts/sheet.mjs'), 'prod/finish/master_9x16.mp4', '--every', '1', '--out', 'prod/review/sheet.jpg']);
fs.writeFileSync(path.join(T, 'prod/delivery/share-copy.txt'), 'Smoke test.\n');
step('finish: deliver (reels, tiktok)', node, [path.join(SK, 'video-finish/scripts/deliver.mjs'), 'prod', '--platforms', 'reels,tiktok'], { expect: () => fs.existsSync(path.join(T, 'prod/delivery/manifest.json')) });

// ---- screen-demo against the fixture app
const app = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(fs.readFileSync(path.join(ROOT, 'test/fixtures/app/index.html'))); });
await new Promise((r) => app.listen(0, '127.0.0.1', r));
fs.mkdirSync(path.join(T, 'prod/screen'), { recursive: true });
fs.writeFileSync(path.join(T, 'prod/screen/steps.json'), JSON.stringify({
  url: `http://127.0.0.1:${app.address().port}`, viewport: [1280, 800], scale: 1,
  steps: [{ do: 'goto', url: '/' }, { do: 'click', sel: 'text=New project' }, { do: 'type', sel: '#name', text: 'Q4 launch', delay: 30 },
    { do: 'press', key: 'Enter' }, { do: 'wait', for: 'text=Created', skip: true }, { do: 'hold', ms: 500 }, { do: 'zoom', to: 1 }] }));
// the recorder runs in a child process, so the fixture server keeps serving from this event loop
const rec = await new Promise((resolve) => {
  const p = spawn(node, [path.join(SK, 'screen-demo/scripts/record.mjs'), 'prod/screen/steps.json'], { cwd: T });
  let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d));
  p.on('close', (c) => resolve({ c, o }));
});
console.log(`${rec.c === 0 ? '✓' : '✗'} screen-demo: record fixture flow`); if (rec.c) { failed++; console.log(rec.o.split('\n').slice(-10).join('\n')); }
app.close();
step('screen-demo: compose 16x9 (draft)', node, [path.join(SK, 'screen-demo/scripts/compose.mjs'), 'prod/screen/take', '--fmt', '16x9', '--draft']);
step('screen-demo: compose 9x16 (draft)', node, [path.join(SK, 'screen-demo/scripts/compose.mjs'), 'prod/screen/take', '--fmt', '9x16', '--draft']);

// ---- motion-reel: scaffold, a still, and serial vs parallel on raw frame hashes
const MR = path.join(SK, 'motion-reel');
step('motion-reel: init (blank preset)', 'sh', [path.join(MR, 'scripts/init.sh'), 'prod/reel', '--preset', path.join(MR, 'presets/blank')]);
const reel = path.join(T, 'prod/reel');
step('motion-reel: still', node, ['scripts/render.mjs', '--at', '0.5'], { cwd: reel });
step('motion-reel: render 1 s, 1 worker', node, ['scripts/render.mjs', '--range', '0,1', '--workers', '1', '--hashes'], { cwd: reel });
const h1 = fs.readFileSync(path.join(reel, 'review/hashes_16x9.txt'), 'utf8');
step('motion-reel: render 1 s, 3 workers', node, ['scripts/render.mjs', '--range', '0,1', '--workers', '3', '--hashes'], { cwd: reel });
const h3 = fs.readFileSync(path.join(reel, 'review/hashes_16x9.txt'), 'utf8');
console.log(`${h1 === h3 ? '✓' : '✗'} motion-reel: parallel frames identical to serial`); if (h1 !== h3) failed++;

// ---- anatomy lane: every worked figure checks, the front door opens a figure and its page, a Hero's proof film is deterministic
const kitOK = [process.env.ANATOMY_KIT_DIR, path.join(os.homedir(), '.agents/skills/anatomy/kit'), path.join(os.homedir(), '.claude/skills/anatomy/kit')]
  .some((d) => d && fs.existsSync(path.join(d, 'iso-kit.mjs')));
if (!kitOK) console.log('- anatomy: kit not installed (npx skills add wheresryan22/anatomy -g), skipped');
else {
  const A = (args, name, expect) => step(name, node, ['scripts/anatomy.mjs', ...args], { cwd: reel, expect });
  A(['check', '--templates'], 'anatomy: check every worked figure', (o) => !/✗/.test(o) && (o.match(/✓ part list stable/g) || []).length >= 9);
  A(['from', 'espresso machine', '--name', 'brava'], 'anatomy: from "espresso machine"', () => fs.existsSync(path.join(reel, 'anatomy/brava/brief.md')));
  A(['page', 'brava'], 'anatomy: interactive page', () => fs.statSync(path.join(reel, 'anatomy/brava/index.html')).size > 50000);
  A(['shots', 'brava'], 'anatomy: shots sheet (8 poses)', () => fs.existsSync(path.join(reel, 'review/anatomy/brava.png')));
  A(['build'], 'anatomy: build kit + figure');
  fs.copyFileSync(path.join(MR, 'templates/films/anatomy-proof.js'), path.join(reel, 'film/film.js'));
  const tl = JSON.parse(fs.readFileSync(path.join(reel, 'timeline.json'), 'utf8'));
  Object.assign(tl, { duration: 8, formats: ['16x9'], marks: { hook: 0, done: 16 }, sfx: [], anatomy: 'brava', poster: null });
  tl.music.sections = [{ at: 'hook', kind: 'full' }];
  fs.writeFileSync(path.join(reel, 'timeline.json'), JSON.stringify(tl, null, 1));
  step('anatomy: sync', node, ['scripts/sync.mjs'], { cwd: reel });
  step('anatomy: proof film --verify (shaders, layers)', node, ['scripts/render.mjs', '--verify'], { cwd: reel, expect: (o) => /deterministic:/.test(o) });
}

console.log(failed ? `\n${failed} step(s) failed. Work dir kept: ${T}` : `\nall green${process.argv.includes('--keep') ? `  (${T})` : ''}`);
if (!failed && !process.argv.includes('--keep')) fs.rmSync(T, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
