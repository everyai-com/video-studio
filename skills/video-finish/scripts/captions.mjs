#!/usr/bin/env node
// Captions as a pure function of time, rendered in headless Chromium with real fonts and springs.
// No libass needed: frames are screenshots with a transparent background, encoded with alpha.
//
//   node captions.mjs words.json --fmt 9x16 [--style pop|line|karaoke] [--theme theme.json]
//        [--out captions_9x16.mov] [--burn video.mp4 --burn-out video_captioned.mp4] [--fps 30] [--dur S]
//
// words.json: [{ "w": "Hello", "s": 0.10, "e": 0.42 }, ...] or { "words": [...] } (seconds).
// Make it with transcribe.mjs (from audio) or from a script with known line timings.
//
// Styles
//   pop      1–3 words at a time, big, the spoken word in the accent colour (Shorts/Reels/TikTok)
//   line     one or two clean lines, sentence case (explainers, interviews, YouTube)
//   karaoke  a full line on screen, words light up as they are spoken
//
// theme.json (all optional): { "font": "path/to/display.woff2" | "Inter", "weight": 800, "color": "#fff",
//   "accent": "#ffd400", "stroke": "#000", "shadow": true, "upper": true, "size": 0.075, "y": 0.62,
//   "maxChars": 18, "box": false, "boxColor": "rgba(0,0,0,.6)" }
// size is a fraction of frame width; y is the caption centre as a fraction of frame height.
// Defaults keep captions inside every platform's safe zone (PLATFORMS.md).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { args, size, ff, probe } from '../lib/ff.mjs';
import { chromium } from '../lib/pw.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const a = args();
if (!a._[0]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 21).join('\n')); process.exit(1); }

const fmt = a.fmt || '9x16';
const [W, H] = size(fmt);
const fps = +(a.fps || 30);
const style = a.style || (fmt === '9x16' ? 'pop' : 'line');
let words = JSON.parse(fs.readFileSync(a._[0], 'utf8'));
if (!Array.isArray(words)) words = words.words || [];
words = words.filter((w) => w && String(w.w).trim()).map((w) => ({ w: String(w.w).trim(), s: +w.s, e: +w.e }));
if (!words.length) { console.error('no words'); process.exit(1); }

const defaults = {
  pop: { weight: 800, upper: true, size: fmt === '9x16' ? 0.085 : 0.05, maxChars: fmt === '9x16' ? 16 : 22, maxWords: 3, y: fmt === '9x16' ? 0.64 : 0.8 },
  line: { weight: 600, upper: false, size: fmt === '9x16' ? 0.052 : 0.032, maxChars: fmt === '9x16' ? 28 : 42, maxWords: 14, y: fmt === '9x16' ? 0.7 : 0.86 },
  karaoke: { weight: 700, upper: false, size: fmt === '9x16' ? 0.06 : 0.04, maxChars: fmt === '9x16' ? 24 : 38, maxWords: 10, y: fmt === '9x16' ? 0.68 : 0.84 },
}[style];
if (!defaults) { console.error(`unknown style ${style}`); process.exit(1); }
const theme = { color: '#ffffff', accent: '#ffd400', stroke: '#000000', shadow: true, font: 'Inter, "Helvetica Neue", Arial, sans-serif', box: false, boxColor: 'rgba(0,0,0,.62)', ...defaults, ...(a.theme ? JSON.parse(fs.readFileSync(a.theme, 'utf8')) : {}) };

// ---- group words into caption cards ------------------------------------------------------------
// A card breaks on: max words, max chars, a pause over 0.35 s, or sentence punctuation.
const groups = [];
let cur = [];
const flush = () => { if (cur.length) groups.push(cur); cur = []; };
for (let i = 0; i < words.length; i++) {
  const w = words[i];
  const prev = cur[cur.length - 1];
  const chars = cur.reduce((n, x) => n + x.w.length + 1, 0) + w.w.length;
  if (cur.length && (cur.length >= theme.maxWords || chars > theme.maxChars || (prev && w.s - prev.e > 0.35))) flush();
  cur.push(w);
  if (/[.!?;:]$/.test(w.w) || (style === 'pop' && /,$/.test(w.w))) flush();
}
flush();
// Timing: a card enters on its first word and holds until the next card (or its reading time).
const minHold = (n) => Math.max(0.8, 0.3 * n);
const cards = groups.map((g, i) => {
  const s = g[0].s;
  const next = groups[i + 1]?.[0].s ?? Infinity;
  let e = Math.max(g[g.length - 1].e + 0.15, s + (style === 'pop' ? 0 : minHold(g.length)));
  e = Math.min(e, next);
  return { s, e, words: g, short: style !== 'pop' && e - s < minHold(g.length) - 0.01 };
});
const short = cards.filter((c) => c.short);
if (short.length) console.warn(`READING: ${short.length} card(s) hold less than max(0.8 s, 0.3 s/word) because speech moves on. Fine for spoken captions; shorten them if they must be read.`);

const lastEnd = cards[cards.length - 1].e;
const DUR = a.dur ? +a.dur : a.burn ? probe(a.burn).duration : lastEnd + 0.5;
const N = Math.round(DUR * fps);

// ---- page ------------------------------------------------------------------------------------------
let fontFace = '';
let family = theme.font;
if (/\.(woff2?|ttf|otf)$/i.test(theme.font)) {
  const fp = path.resolve(path.dirname(a.theme || '.'), theme.font);
  const ext = path.extname(fp).slice(1).toLowerCase();
  const fmtName = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' }[ext];
  fontFace = `@font-face{font-family:CapFace;src:url(data:font/${ext};base64,${fs.readFileSync(fp).toString('base64')}) format('${fmtName}');font-weight:100 900;}`;
  family = 'CapFace';
}
const motionJs = fs.readFileSync(path.join(here, '../lib/motion.js'), 'utf8');
const px = Math.round(theme.size * W);
const html = `<!doctype html><html><head><style>
${fontFace}
html,body{margin:0;width:${W}px;height:${H}px;background:transparent;overflow:hidden}
#cap{position:absolute;left:${Math.round(W * 0.07)}px;right:${Math.round(W * 0.07)}px;top:${Math.round(theme.y * H)}px;
  transform-origin:50% 50%;text-align:center;font-family:${family};font-weight:${theme.weight};font-size:${px}px;line-height:1.12;
  color:${theme.color};letter-spacing:${theme.upper ? '0.01em' : '0'};${theme.upper ? 'text-transform:uppercase;' : ''}
  -webkit-text-stroke:${theme.stroke && !theme.box ? Math.max(2, Math.round(px * 0.07)) + 'px ' + theme.stroke : '0'};paint-order:stroke fill;
  ${theme.shadow && !theme.box ? `text-shadow:0 ${Math.round(px * 0.06)}px ${Math.round(px * 0.12)}px rgba(0,0,0,.45);` : ''}}
#cap .card{display:inline-block;transform:translateY(-50%);${theme.box ? `background:${theme.boxColor};padding:.18em .45em;border-radius:.28em;` : ''}}
#cap span{display:inline-block;margin:0 .14em;transform-origin:50% 70%}
</style></head><body><div id="cap"></div><script>${motionJs}
const CARDS=${JSON.stringify(cards)}, STYLE=${JSON.stringify(style)}, ACC=${JSON.stringify(theme.accent)}, COL=${JSON.stringify(theme.color)}, EM=${px};
const cap=document.getElementById('cap'); let built=-1, spans=[];
function build(i){ cap.innerHTML=''; spans=[]; built=i; if(i<0) return;
  const card=document.createElement('div'); card.className='card';
  CARDS[i].words.forEach(w=>{const s=document.createElement('span'); s.textContent=w.w; card.appendChild(s); spans.push(s);});
  cap.appendChild(card); }
window.seek=function(t){
  let i=-1; for(let k=0;k<CARDS.length;k++){ if(t>=CARDS[k].s && t<CARDS[k].e){ i=k; break; } }
  // a card that ends in silence leaves on a spring (drop + shrink) over 0.18 s; a card replaced by the next one cuts
  let leaving=null;
  if(i<0){ for(let k=CARDS.length-1;k>=0;k--){ const c=CARDS[k]; if(t>=c.e && t<c.e+0.18 && !(CARDS[k+1] && CARDS[k+1].s<=c.e+0.001)){ i=k; leaving=t-c.e; } if(c.e<=t) break; } }
  if(i!==built) build(i);
  if(i<0) return 'none';
  const c=CARDS[i]; const tc=t-c.s;
  const enter=Motion.step(tc,'snappy');
  let y=(1-enter)*0.35*EM, sc=0.9+0.1*enter, op=Math.min(1,tc/0.05);
  if(leaving!=null){ const k=Motion.step(leaving,'snappy'); y+=k*0.3*EM; sc-=0.06*k; op*=1-Math.min(1,leaving/0.18); }
  cap.style.transform='translateY('+y.toFixed(1)+'px) scale('+sc.toFixed(4)+')'; cap.style.opacity=op.toFixed(3);
  let key=i+':'+y.toFixed(1)+':'+sc.toFixed(3)+':'+op.toFixed(2);
  spans.forEach((s,j)=>{ const w=c.words[j]; const on=t>=w.s; const k=on?Motion.step(t-w.s,'snappy'):0;
    if(STYLE==='pop'){ s.style.color = on && (j===spans.length-1 || t<c.words[j+1].s) ? ACC : COL; s.style.transform='scale('+(1+0.08*k*(1-Motion.step(t-w.s-0.12,'snappy'))).toFixed(4)+')'; }
    else if(STYLE==='karaoke'){ s.style.color = on ? ACC : COL; s.style.opacity = on ? 1 : 0.55; }
    key+='|'+(on?1:0)+(STYLE==='pop'?s.style.transform:'')+s.style.color; });
  return key; };
</script></body></html>`;

// ---- render ------------------------------------------------------------------------------------------
const outFile = a.out || `captions_${fmt}.mov`;
const tmp = fs.mkdtempSync(path.join(path.dirname(path.resolve(outFile)), '.cap-'));
const browser = await (await chromium()).launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
let prevKey = null, prevFile = null, shots = 0;
const t0 = Date.now();
for (let f = 0; f < N; f++) {
  const key = await page.evaluate((t) => window.seek(t), f / fps);
  const file = path.join(tmp, `f_${String(f).padStart(6, '0')}.png`);
  if (key === prevKey && prevFile) fs.linkSync(prevFile, file);
  else { await page.screenshot({ path: file, omitBackground: true }); shots++; prevKey = key; prevFile = file; }
  if (f % (fps * 5) === 0) process.stdout.write(`\r  captions ${Math.round((100 * f) / N)}%`);
}
await browser.close();
process.stdout.write(`\r  captions 100% (${shots} unique of ${N} frames, ${((Date.now() - t0) / 1000).toFixed(1)} s)\n`);
ff(['-framerate', String(fps), '-i', path.join(tmp, 'f_%06d.png'), '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0', outFile]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`✓ ${outFile}  ${cards.length} cards, ${style}, ${W}x${H}@${fps}`);

if (a.burn) {
  const bo = a['burn-out'] || a.burn.replace(/(\.\w+)$/, '_captioned$1');
  ff(['-i', a.burn, '-i', outFile, '-filter_complex', '[1:v]format=yuva444p10le[c];[0:v][c]overlay=0:0:format=auto,format=yuv420p[v]',
    '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-c:a', 'copy', '-movflags', '+faststart', bo]);
  console.log(`✓ burned → ${bo}`);
}

