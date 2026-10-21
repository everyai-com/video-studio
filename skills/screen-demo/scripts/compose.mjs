#!/usr/bin/env node
// Compose a recorded take (record.mjs) into a finished demo: brand background, a rounded window, a spring camera that
// pushes in on every action and pulls back when things go quiet, a smooth cursor with a press on click, and waits
// squeezed out. Rendered as a pure function of output time in headless Chromium, like every film in the studio.
//
//   node compose.mjs <take-dir> [--fmt 16x9|9x16|1x1|4x5] [--fps 30] [--theme theme.json] [--out demo_<fmt>.mp4]
//                    [--zoom 1.55] [--draft]
//
// theme.json (optional): { "bg": "#0e0f12", "pad": 0.055, "radius": 18, "shadow": true, "cursor": "#111111",
//   "cursorEdge": "#ffffff", "cursorSize": 26, "skipTo": 0.15, "idle": 2.6 }
// Camera grammar: push in (default preset, the camera's spring) toward each click/type target ~0.1 s before the
// pointer starts to move; pull back to the full window after `idle` seconds without an action, on a 'goto', or on a
// { "do": "zoom", "to": 1 } step. Waits marked skip compress to `skipTo` seconds (a hard jump, never a speed ramp).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from '../lib/pw.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]; };
if (!argv[0]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 14).join('\n')); process.exit(1); }
const takeDir = path.resolve(argv[0]);
const take = JSON.parse(fs.readFileSync(path.join(takeDir, 'take.json'), 'utf8'));
const fmt = opt('fmt', '16x9');
const SIZES = { '16x9': [1920, 1080], '9x16': [1080, 1920], '1x1': [1080, 1080], '4x5': [1080, 1350] };
const [W, H] = SIZES[fmt] || (() => { throw new Error('fmt: 16x9, 9x16, 1x1, 4x5'); })();
const fps = +opt('fps', 30);
const draft = argv.includes('--draft');
const theme = { bg: '#0e0f12', pad: 0.055, radius: 18, shadow: true, cursor: '#111111', cursorEdge: '#ffffff', cursorSize: 26, skipTo: 0.15, idle: 2.6,
  ...(opt('theme') ? JSON.parse(fs.readFileSync(opt('theme'), 'utf8')) : {}) };
const ZOOM = +opt('zoom', fmt === '16x9' ? 1.55 : 1.25);
const outFile = path.resolve(opt('out', path.join(path.dirname(takeDir), `demo_${fmt}.mp4`)));

// ---- time: squeeze skipped waits. out(r) maps recording time → output time; rec(T) the inverse ---------------------
const [VW, VH] = take.viewport;
const skips = take.events.filter((e) => e.type === 'wait' && e.skip && e.end - e.t > theme.skipTo).map((e) => [e.t, e.end]);
const out = (r) => { let T = r; for (const [a, b] of skips) { if (r >= b) T -= (b - a) - theme.skipTo; else if (r > a) T -= (r - a) * (1 - theme.skipTo / (b - a)); } return T; };
const DUR = out(take.duration);

// ---- camera and cursor keys (output time) -------------------------------------------------------------------------
const evs = take.events.map((e) => ({ ...e, T: out(e.t), M: e.move != null ? out(e.move) : null, E: out(e.end ?? e.t) }));
// The camera opens framed on the first action (tall formats show a slice, so the opening slice is where things will
// happen) and pulling back only changes the zoom: the focus stays on the last action, never jumps to the page centre.
const firstAct = evs.find((e) => ['click', 'dblclick', 'type', 'hover'].includes(e.type));
const zK = [[0, 0]], fxK = [[0, firstAct ? firstAct.x : VW / 2]], fyK = [[0, firstAct ? firstAct.y : VH / 2]], cxK = [[0, evs[0].x]], cyK = [[0, evs[0].y]], clicks = [];
const CURSOR = { response: 0.42, damping: 0.92 };
let lastAction = 0;
for (let i = 1; i < evs.length; i++) {
  const e = evs[i];
  const start = (e.M ?? e.T) - 0.1;
  if (lastAction && start - lastAction > theme.idle) zK.push([lastAction + 1.0, 0]);
  if (e.type === 'goto') zK.push([e.T, 0]);
  if (['click', 'dblclick', 'type', 'hover'].includes(e.type)) {
    const z = e.zoom ?? (e.type === 'hover' ? Math.sqrt(ZOOM) : ZOOM);
    zK.push([start, Math.log(z)]); fxK.push([start, e.x]); fyK.push([start, e.y]);
    cxK.push([e.M ?? e.T, e.x, CURSOR]); cyK.push([e.M ?? e.T, e.y, CURSOR]);
    if (e.type !== 'hover') clicks.push(e.T);
    lastAction = e.E;
  }
  if (e.type === 'zoom') { zK.push([e.T, Math.log(e.to || 1)]); if (e.x != null) fxK.push([e.T, e.x]); if (e.y != null) fyK.push([e.T, e.y]); }
  if (['press', 'scroll', 'hold'].includes(e.type)) lastAction = e.E;
}
const byT = (a, b) => a[0] - b[0];
[zK, fxK, fyK, cxK, cyK].forEach((k) => k.sort(byT));

// ---- layout: 16:9 fits the whole window; tall formats show a slice that the camera follows ------------------------
const pad = Math.round(Math.min(W, H) * theme.pad);
let cw, ch, base;
if (W / H >= (VW / VH) * 0.9) { base = Math.min((W - 2 * pad) / VW, (H - 2 * pad) / VH); cw = Math.round(VW * base); ch = Math.round(VH * base); }
else { cw = W - 2 * pad; ch = Math.round(Math.min(H - 2 * pad, cw * (fmt === '9x16' ? 1.22 : 0.98))); base = Math.max(cw / VW, ch / VH); }
const cx0 = Math.round((W - cw) / 2), cy0 = Math.round((H - ch) / 2 - (fmt === '9x16' ? H * 0.04 : 0));

// ---- page ----------------------------------------------------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url));
const motionJs = fs.readFileSync(path.join(here, '../lib/motion.js'), 'utf8');
const html = `<!doctype html><html><head><style>
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:${theme.bg}}
#win{position:absolute;left:${cx0}px;top:${cy0}px;width:${cw}px;height:${ch}px;overflow:hidden;border-radius:${theme.radius}px;background:#fff;
  ${theme.shadow ? 'box-shadow:0 30px 80px rgba(0,0,0,.35),0 6px 18px rgba(0,0,0,.25);' : ''}}
#cam{position:absolute;left:0;top:0;width:${VW}px;height:${VH}px;transform-origin:0 0}
#cam img{position:absolute;left:0;top:0;width:${VW}px;height:${VH}px}
#cur{position:absolute;left:0;top:0;width:${theme.cursorSize}px;height:${Math.round(theme.cursorSize * 1.35)}px;transform-origin:2px 2px}
</style></head><body><div id="win"><div id="cam"><img id="a"><img id="b" style="visibility:hidden"></div>
<svg id="cur" viewBox="0 0 20 27"><path d="M2 2 L2 21 L7 16.5 L10.5 24.5 L13.8 23 L10.4 15.3 L17 15.3 Z" fill="${theme.cursor}" stroke="${theme.cursorEdge}" stroke-width="1.6" stroke-linejoin="round"/></svg></div>
<script>${motionJs}
const FR=${JSON.stringify(take.frames.map((f) => [f.t, 'frames/' + f.file]))}, SK=${JSON.stringify(skips)}, SKIPTO=${theme.skipTo};
const ZK=${JSON.stringify(zK)}, FXK=${JSON.stringify(fxK)}, FYK=${JSON.stringify(fyK)}, CXK=${JSON.stringify(cxK)}, CYK=${JSON.stringify(cyK)}, CL=${JSON.stringify(clicks)};
const VW=${VW}, VH=${VH}, CW=${cw}, CH=${ch}, BASE=${base};
// output time → recording time: inverse of the squeeze (each skipped wait plays its span in SKIPTO seconds)
function rec(T){ let shift=0; for(const [a,b] of SK){ const ao=a-shift; if(T<=ao) break; if(T<ao+SKIPTO) return a+(T-ao)*(b-a)/SKIPTO; shift+=(b-a)-SKIPTO; } return T+shift; }
function frameAt(r){ let lo=0,hi=FR.length-1,k=0; while(lo<=hi){ const m=(lo+hi)>>1; if(FR[m][0]<=r){k=m;lo=m+1;} else hi=m-1; } return FR[k][1]; }
const A=document.getElementById('a'), B=document.getElementById('b'), CAM=document.getElementById('cam'), CUR=document.getElementById('cur');
let front=A, back=B;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
window.seek=async function(T){
  const src=frameAt(rec(T));
  if(!front.src.endsWith(src)){ back.src=src; await back.decode(); back.style.visibility='visible'; front.style.visibility='hidden'; const t=front; front=back; back=t; }
  const s=BASE*Math.exp(Motion.track(T,ZK,'default'));
  const fx=Motion.track(T,FXK,'default'), fy=Motion.track(T,FYK,'default');
  const fit=(c,size,f)=> size*s<=c ? (c-size*s)/2 : clamp(c/2-f*s, c-size*s, 0);
  const tx=fit(CW,VW,fx), ty=fit(CH,VH,fy);
  CAM.style.transform='translate('+tx.toFixed(2)+'px,'+ty.toFixed(2)+'px) scale('+s.toFixed(5)+')';
  const mx=Motion.track(T,CXK,'default'), my=Motion.track(T,CYK,'default');
  let press=0; for(const c of CL){ press+=Motion.step(T-c+0.04,'snappy')-Motion.step(T-c-0.1,'snappy'); }
  const cs=(0.85+0.15*s/BASE)*(1-0.16*press);
  CUR.style.transform='translate('+(tx+mx*s-2).toFixed(2)+'px,'+(ty+my*s-2).toFixed(2)+'px) scale('+cs.toFixed(4)+')';
  return src+'|'+CAM.style.transform+'|'+CUR.style.transform;
};
</script></body></html>`;
const pageFile = path.join(takeDir, `.compose_${fmt}.html`);
fs.writeFileSync(pageFile, html);

// ---- render ---------------------------------------------------------------------------------------------------------
const browser = await (await chromium()).launch({ args: ['--force-color-profile=srgb', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => { console.error('[page]', e.message); process.exitCode = 1; });
await page.goto(pathToFileURL(pageFile).href);
const cdp = await page.context().newCDPSession(page);
const ff = spawn('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(fps), '-i', '-',
  '-c:v', 'libx264', '-preset', draft ? 'veryfast' : 'slow', '-crf', draft ? '22' : '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((r, j) => ff.on('close', (c) => (c ? j(new Error('ffmpeg ' + c)) : r())));
const write = (b) => new Promise((r) => (ff.stdin.write(b) ? r() : ff.stdin.once('drain', r)));
const N = Math.round(DUR * fps);
let prevKey = null, prevPng = null, shots = 0;
const t0 = Date.now();
for (let f = 0; f < N; f++) {
  const key = await page.evaluate((T) => window.seek(T), f / fps);
  if (key !== prevKey) { const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true }); prevPng = Buffer.from(data, 'base64'); prevKey = key; shots++; }
  await write(prevPng);
  if (f % fps === 0) process.stdout.write(`\r  ${fmt} ${Math.round((100 * f) / N)}%`);
}
ff.stdin.end(); await done; await browser.close(); fs.rmSync(pageFile, { force: true });
console.log(`\r✓ ${path.relative(process.cwd(), outFile)}  ${W}x${H}@${fps}  ${DUR.toFixed(1)} s (recorded ${take.duration.toFixed(1)} s, ${skips.length} wait(s) squeezed)  ${shots}/${N} frames painted  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
