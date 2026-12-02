// Opener: a 10–15 s animated title in front of a walkthrough (opt-in via film.opener).
// Built the motion-reel way: the page is a pure function of time, window.seek(t) paints frame t,
// closed-form springs (no state), kinetic type. Rendered frame by frame in Chromium, encoded with ffmpeg.
//
// film.opener = {
//   role: 'Shipping & Receiving',             // big kinetic title
//   kicker: 'Acme Tasks · Training',    // small line above it
//   stake: 'Your count becomes the weight of every pallet.',   // one line; wrap a word in <em> to underline it
//   can: ['Stage a load', 'Fix a short load', 'Put bags away'],  // 2–3 "you'll be able to" items
//   canTitle: 'In this video you’ll learn to',  // optional
//   vo: [{ at: 0.8, text: '…' }],             // optional narrator lines, placed at seconds into the opener
//   seconds: 12,                               // length (grown to fit the vo)
//   colors: { bg, bg2, ink, accent, mark },    // brand colours
//   font: '/path/display.woff2', fontBody: '/path/body.woff2'
// }
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const FPS = 30;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/&lt;(\/?)em&gt;/g, '<$1em>');

function html(o, seconds) {
  const c = { bg: '#1A2A22', bg2: '#22362B', ink: '#F7F6F2', accent: '#4E6F55', mark: '#E0B93A', soft: '#B9C7BD', ...(o.colors || {}) };
  const font = f => f && fs.existsSync(f) ? `url(data:font/woff2;base64,${fs.readFileSync(f).toString('base64')})` : null;
  const fd = font(o.font), fb = font(o.fontBody || o.font);
  const roleWords = String(o.role).split(/\s+/);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fd ? `@font-face{font-family:OpD;src:${fd};font-weight:600}` : ''}${fb ? `@font-face{font-family:OpB;src:${fb};font-weight:400}` : ''}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1920px;height:1080px;overflow:hidden;background:${c.bg};color:${c.ink};font-family:OpB,Inter,system-ui,sans-serif}
#st{position:absolute;inset:0;overflow:hidden}
#bars{position:absolute;left:-200px;right:-200px;bottom:120px;height:300px;display:flex;gap:14px;opacity:.07}
#bars i{display:block;background:${c.ink};height:100%}
#glow{position:absolute;width:1400px;height:1400px;border-radius:50%;background:radial-gradient(circle,${c.accent} 0%,transparent 62%);opacity:.55;left:900px;top:-500px}
.k{position:absolute;left:150px;top:210px;font:600 30px OpD,Inter,sans-serif;letter-spacing:.22em;text-transform:uppercase;color:${c.soft}}
.k span{display:inline-block}
#rule{position:absolute;left:150px;top:268px;height:6px;width:220px;background:${c.mark};transform-origin:0 50%;border-radius:3px}
#role{position:absolute;left:150px;top:300px;font:600 150px/1.02 OpD,Inter,sans-serif;letter-spacing:-.025em;white-space:nowrap;transform-origin:0 0}
#role .w{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.08em;margin-right:.24em}
#role .w span{display:inline-block}
#stake{position:absolute;left:150px;top:560px;width:1500px;font:600 72px/1.15 OpD,Inter,sans-serif;letter-spacing:-.015em}
#stake .w{display:inline-block;margin-right:.26em}
#stake em{font-style:normal;position:relative;color:${c.mark}}
#ul{position:absolute;height:9px;background:${c.mark};border-radius:5px;transform-origin:0 50%}
#can{position:absolute;left:150px;top:470px;width:1600px}
#can .t{font:600 30px OpD,Inter,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:${c.soft};margin-bottom:34px}
#can .i{display:flex;align-items:center;gap:34px;font:600 64px/1.1 OpD,Inter,sans-serif;margin:0 0 30px}
#can .n{flex:none;width:84px;height:84px;border-radius:50%;background:${c.accent};display:flex;align-items:center;justify-content:center;font:600 40px OpD,Inter,sans-serif;color:${c.ink}}
#can svg{position:absolute;left:0;top:0;width:84px;height:84px}
#can .n{position:relative}
#can path{fill:none;stroke:${c.mark};stroke-width:9;stroke-linecap:round;stroke-linejoin:round}
</style></head><body><div id="st">
<div id="glow"></div><div id="bars">${Array.from({ length: 90 }, (_, k) => `<i style="width:${[6, 14, 4, 22, 8, 4, 12][k % 7]}px"></i>`).join('')}</div>
<div class="k" id="kick">${esc(o.kicker || '').split('').map(ch => `<span>${ch === ' ' ? '&nbsp;' : ch}</span>`).join('')}</div>
<div id="rule"></div>
<div id="role">${roleWords.map(w => `<span class="w"><span>${esc(w)}</span></span>`).join('')}</div>
<div id="stake">${esc(o.stake || '').split(/\s+(?![^<]*<\/em>)/).map(w => `<span class="w">${w}</span>`).join('')}<div id="ul"></div></div>
<div id="can"><div class="t">${esc(o.canTitle || 'In this video you’ll learn to')}</div>${(o.can || []).map((x, k) => `<div class="i"><div class="n"><b>${k + 1}</b><svg viewBox="0 0 84 84"><path d="M24 44 L37 57 L61 30" pathLength="1"/></svg></div><div>${esc(x)}</div></div>`).join('')}</div>
</div><script>
const D = ${seconds};
// closed-form spring step response (motion-reel lib/motion.js), pure in t
function sp(tau, resp = .42, z = .82) { if (!(tau > 0)) return 0; const w = 2 * Math.PI / resp;
  if (z < 1) { const wd = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * tau) * (Math.cos(wd * tau) + (z * w / wd) * Math.sin(wd * tau)); }
  return 1 - Math.exp(-w * tau) * (1 + w * tau); }
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
// beats (seconds): role in, stake in (role lifts), list in, all out at the end
const B = { kick: .25, role: .55, lift: 3.1, stake: 3.4, swap: 6.6, can: 7.0, out: D - .55 };
window.seek = t => {
  // background never stops: slow drift of the glow and the barcode bars
  $('#glow').style.transform = 'translate(' + (-120 * Math.sin(t / 5)) + 'px,' + (80 * Math.sin(t / 7 + 1)) + 'px) scale(' + (1 + .08 * Math.sin(t / 3)) + ')';
  $('#bars').style.transform = 'translateX(' + (-t * 38) + 'px)';
  const out = 1 - ease((t - B.out) / .5);
  $('#st').style.opacity = out;
  $$('#kick span').forEach((e, k) => { const s = sp(t - B.kick - k * .022, .5, .9); e.style.opacity = cl(s * 1.4); e.style.transform = 'translateY(' + (24 * (1 - s)) + 'px)'; });
  $('#rule').style.transform = 'scaleX(' + sp(t - B.kick - .2, .55, .95) + ')';
  // role: words rise out of their masks, then the block lifts and shrinks to make room
  $$('#role .w span').forEach((e, k) => { const s = sp(t - B.role - k * .12, .55, .78); e.style.transform = 'translateY(' + (110 * (1 - s)) + '%)'; });
  const lift = sp(t - B.lift, .7, .95);
  $('#role').style.transform = 'translateY(' + (-10 * lift) + 'px) scale(' + (1 - .42 * lift) + ')';
  $('#role').style.opacity = 1 - .35 * sp(t - B.swap, .6, 1);
  // stake: word by word, then the key word gets a marker underline; it leaves when the list comes in
  const sw = $$('#stake .w'), gone = sp(t - B.swap, .5, .95);
  sw.forEach((e, k) => { const s = sp(t - B.stake - k * .09, .45, .8); e.style.opacity = cl(s * 1.3) * (1 - gone); e.style.transform = 'translateY(' + (46 * (1 - s) - 60 * gone) + 'px)'; });
  const em = $('#stake em');
  if (em) { const r = em.getBoundingClientRect(), p = $('#stake').getBoundingClientRect(), u = $('#ul');
    u.style.left = (r.left - p.left) + 'px'; u.style.top = (r.bottom - p.top + 2) + 'px'; u.style.width = r.width + 'px';
    u.style.transform = 'scaleX(' + ease((t - B.stake - sw.length * .09 - .3) / .55) + ')'; u.style.opacity = 1 - gone; }
  // list: title, then each item springs in from the right with a check that draws itself
  const ct = sp(t - B.can, .5, .9); $('#can .t').style.opacity = ct; $('#can .t').style.transform = 'translateX(' + (60 * (1 - ct)) + 'px)';
  $$('#can .i').forEach((e, k) => { const t0 = B.can + .45 + k * .95, s = sp(t - t0, .5, .72);
    e.style.opacity = cl(s * 1.5); e.style.transform = 'translateX(' + (220 * (1 - s)) + 'px)';
    const ck = ease((t - t0 - .45) / .35); e.querySelector('path').style.strokeDasharray = '1'; e.querySelector('path').style.strokeDashoffset = String(1 - ck);
    e.querySelector('b').style.opacity = 1 - ck; e.querySelector('.n').style.transform = 'scale(' + (1 + .12 * Math.sin(Math.PI * cl((t - t0 - .45) / .35))) + ')'; });
};
window.seek(0);
</script></body></html>`;
}

// renders the opener to an MP4 (silent, 1920x1080, 30 fps). Cached by its fields.
export async function renderOpener(o, dir, chromium, launch = {}) {
  const seconds = Math.max(o.seconds || 12, ...(o.vo || []).map(l => (l.at || 0) + (l.d || 0) + 1.2));
  const h = createHash('sha1').update(JSON.stringify([o, seconds, fs.statSync(new URL(import.meta.url)).mtimeMs])).digest('hex').slice(0, 10);
  const mp4 = path.join(dir, `opener_${h}.mp4`);
  if (fs.existsSync(mp4)) return { mp4, seconds };
  const fdir = path.join(dir, 'opener_frames'); fs.rmSync(fdir, { recursive: true, force: true }); fs.mkdirSync(fdir, { recursive: true });
  const b = await chromium.launch(launch); const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage();
  await p.setContent(html(o, seconds)); await p.evaluate(() => document.fonts.ready);
  const n = Math.round(seconds * FPS);
  for (let k = 0; k < n; k++) { await p.evaluate(t => window.seek(t), k / FPS); await p.screenshot({ path: path.join(fdir, `f${String(k).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 }); }
  await b.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(fdir, 'f%05d.jpg'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', mp4]);
  fs.rmSync(fdir, { recursive: true, force: true });
  return { mp4, seconds };
}

// one still of the opener at t (for STILLS dry runs)
export async function openerStill(o, file, t, chromium, launch = {}) {
  const b = await chromium.launch(launch); const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await p.setContent(html(o, o.seconds || 12)); await p.evaluate(() => document.fonts.ready); await p.evaluate(t => window.seek(t), t);
  await p.screenshot({ path: file }); await b.close();
}
