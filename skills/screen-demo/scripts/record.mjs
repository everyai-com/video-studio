#!/usr/bin/env node
// Record a scripted product flow in a real browser: every painted frame (CDP screencast, at device scale) plus an
// event log of where each action happened, for compose.mjs to turn into a camera that follows the action.
//
//   node record.mjs steps.json [--out take] [--headed]
//
// steps.json
// {
//   "url": "http://localhost:3000",            // base for relative goto
//   "viewport": [1440, 900], "scale": 2,        // CSS px and device scale (2 keeps zooms sharp)
//   "format": "jpeg",                           // jpeg (q 95, fast) or png (lossless, slower)
//   "steps": [
//     { "do": "goto", "url": "/dashboard" },
//     { "do": "click", "sel": "text=New project", "zoom": 1.6 },
//     { "do": "type", "sel": "#name", "text": "Q4 launch", "delay": 55 },
//     { "do": "press", "key": "Enter" },
//     { "do": "wait", "for": "text=Created", "skip": true },   // waits are squeezed out in compose (skip)
//     { "do": "hover", "sel": ".card:first-child" },
//     { "do": "scroll", "y": 640 },
//     { "do": "hold", "ms": 1400 },                             // a deliberate beat on screen (kept)
//     { "do": "zoom", "to": 1 }                                 // camera back out
//   ]
// }
// Every pointer action first glides the real mouse to its target (hover states appear on camera), then acts.
// Use demo accounts and fictional data only: whatever is on screen ends up in the video.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '../lib/pw.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]; };
if (!argv[0]) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 27).join('\n')); process.exit(1); }
const spec = JSON.parse(fs.readFileSync(argv[0], 'utf8'));
const out = path.resolve(opt('out', path.join(path.dirname(argv[0]), 'take')));
const [VW, VH] = spec.viewport || [1440, 900];
const SCALE = spec.scale || 2;
const FORMAT = spec.format || 'jpeg';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'frames'), { recursive: true });

const browser = await (await chromium()).launch({ headless: !argv.includes('--headed'), args: ['--force-color-profile=srgb', '--hide-scrollbars'] });
const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: SCALE, colorScheme: spec.colorScheme || 'light' });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);

const frames = [];
let t0 = null;
const now = () => (Date.now() - t0) / 1000;
let n = 0;
const pendingWrites = [];
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  if (t0 == null) return;
  const t = metadata.timestamp ? metadata.timestamp - t0 / 1000 : now();
  const file = `f${String(n++).padStart(6, '0')}.${FORMAT === 'png' ? 'png' : 'jpg'}`;
  pendingWrites.push(fs.promises.writeFile(path.join(out, 'frames', file), Buffer.from(data, 'base64')));
  frames.push({ t: Math.max(0, t), file });
});

const base = spec.url || '';
const abs = (u) => (/^https?:/.test(u) ? u : base.replace(/\/$/, '') + '/' + String(u || '').replace(/^\//, ''));
await page.goto(abs(spec.steps?.[0]?.do === 'goto' ? spec.steps[0].url : '/'), { waitUntil: 'networkidle' }).catch(() => page.goto(abs('/')));
await page.mouse.move(VW * 0.62, VH * 0.58);
let mouse = [VW * 0.62, VH * 0.58];

t0 = Date.now();
await cdp.send('Page.startScreencast', { format: FORMAT, quality: 95, maxWidth: VW * SCALE, maxHeight: VH * SCALE, everyNthFrame: 1 });
await page.waitForTimeout(400);   // a settled first frame
const events = [{ t: 0, type: 'start', x: mouse[0], y: mouse[1] }];

async function target(sel) {
  const loc = page.locator(sel).first();
  await loc.waitFor({ state: 'visible', timeout: 15000 });
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  return { loc, box: b, x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
async function glide(x, y, ms = 520) {
  const t = now();
  const steps = Math.max(8, Math.round(ms / 16));
  await page.mouse.move(x, y, { steps });
  mouse = [x, y];
  return t;
}

for (const [i, s] of (spec.steps || []).entries()) {
  if (i === 0 && s.do === 'goto') continue;
  const ev = { i, type: s.do, zoom: s.zoom };
  switch (s.do) {
    case 'goto': ev.t = now(); await page.goto(abs(s.url), { waitUntil: 'networkidle' }); ev.end = now(); break;
    case 'click': case 'dblclick': case 'hover': {
      const tg = await target(s.sel);
      ev.move = await glide(tg.x, tg.y, s.moveMs);
      ev.t = now(); Object.assign(ev, { x: tg.x, y: tg.y, box: tg.box });
      if (s.do === 'click') await page.mouse.click(tg.x, tg.y);
      if (s.do === 'dblclick') await page.mouse.dblclick(tg.x, tg.y);
      await page.waitForTimeout(s.after ?? 350);
      ev.end = now(); break;
    }
    case 'type': {
      const tg = await target(s.sel);
      ev.move = await glide(tg.x, tg.y, s.moveMs);
      await page.mouse.click(tg.x, tg.y);
      ev.t = now(); Object.assign(ev, { x: tg.x, y: tg.y, box: tg.box });
      await page.keyboard.type(String(s.text), { delay: s.delay ?? 55 });
      await page.waitForTimeout(s.after ?? 250);
      ev.end = now(); break;
    }
    case 'press': ev.t = now(); await page.keyboard.press(s.key); await page.waitForTimeout(s.after ?? 300); ev.end = now(); break;
    case 'scroll': {
      ev.t = now(); Object.assign(ev, { x: mouse[0], y: mouse[1] });
      const total = s.y || 0, steps = Math.max(12, Math.round(Math.abs(total) / 18));
      for (let k = 0; k < steps; k++) { await page.mouse.wheel(0, total / steps); await page.waitForTimeout(14); }
      await page.waitForTimeout(s.after ?? 350); ev.end = now(); break;
    }
    case 'wait':
      ev.t = now();
      if (s.for) await page.locator(s.for).first().waitFor({ state: 'visible', timeout: s.timeout || 30000 });
      else await page.waitForTimeout(s.ms || 500);
      ev.end = now(); ev.skip = s.skip !== false; break;
    case 'hold': ev.t = now(); await page.waitForTimeout(s.ms || 1000); ev.end = now(); break;
    case 'zoom': ev.t = now(); ev.to = s.to ?? 1; ev.x = s.x; ev.y = s.y; ev.end = ev.t; break;
    default: throw new Error(`step ${i}: unknown "do": ${s.do}`);
  }
  events.push(ev);
  process.stdout.write(`\r  step ${i + 1}/${spec.steps.length} ${s.do}${s.sel ? ' ' + s.sel : ''}                    `);
}
await page.waitForTimeout(600);
const dur = now();
await cdp.send('Page.stopScreencast');
await Promise.all(pendingWrites);
await browser.close();
frames.sort((a, b) => a.t - b.t);
fs.writeFileSync(path.join(out, 'take.json'), JSON.stringify({ viewport: [VW, VH], scale: SCALE, duration: dur, frames, events }, null, 1));
console.log(`\n✓ ${path.relative(process.cwd(), out)}  ${frames.length} frames over ${dur.toFixed(1)} s, ${events.length - 1} events → node compose.mjs ${path.relative(process.cwd(), out)} --fmt 16x9`);
