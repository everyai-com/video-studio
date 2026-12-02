// Anatomy lane CLI (reference/ANATOMY.md). Run from the project root.
//   node scripts/anatomy.mjs from "<product>" [--photo p.jpg] [--like <template>] [--name slug]
//                                                     the front door: anatomy/<slug>/ with a brief, the closest worked
//                                                     figure to start from, and the reference photo
//   node scripts/anatomy.mjs new <name> [--from <template>]   start anatomy/<name>/figure.js from a template
//   node scripts/anatomy.mjs list                             the templates (worked figures) you can start from
//   node scripts/anatomy.mjs check [<name>|--templates]       build in Node: parts per stage and assembly, part list
//                                                             stable across poses and controls, draw cost
//   node scripts/anatomy.mjs build                            bundle the kit + every anatomy/*/figure.js → film/anatomy-data.js
//   node scripts/anatomy.mjs page <name> [--theme dark] [--out f.html] [--title "…"]
//                                                     the interactive web page: orbit, zoom, controls, explode, build,
//                                                     idle tour → anatomy/<name>/index.html (one self-contained file)
//   node scripts/anatomy.mjs shots <name>|--templates [--theme dark]
//                                                     LOOK at a figure: 8 poses (rest, turned, behind, controls min/max,
//                                                     apart, half built, macro) → review/anatomy/<name>.png
// The kit is the anatomy skill's (npx skills add wheresryan22/anatomy -g). Set ANATOMY_KIT_DIR to use another copy.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const SKILL = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const argv = process.argv.slice(2);
const [cmd] = argv;
const opt = (k) => { const i = argv.indexOf(`--${k}`); return i > 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
const has = (k) => argv.includes(`--${k}`);
const VALUED = ['from', 'photo', 'like', 'name', 'theme', 'out', 'title'];
const positional = argv.slice(1).filter((a, i, all) => !a.startsWith('--') && !(i > 0 && VALUED.includes(all[i - 1].slice(2))));
const arg = positional[0];
// works both from the skill and from a project's scripts/ copy (init.sh copies templates to scripts/anatomy-templates)
const firstDir = (...ds) => ds.find((d) => fs.existsSync(d));
const TEMPLATES = firstDir(path.join(ROOT, 'scripts/anatomy-templates'), path.join(SKILL, 'templates/anatomy'));
const RUNTIME = firstDir(path.join(ROOT, 'film/anatomy.js'), path.join(SKILL, 'engine/anatomy.js'));

function kitDir() {
  const tries = [process.env.ANATOMY_KIT_DIR, path.join(os.homedir(), '.agents/skills/anatomy/kit'), path.join(os.homedir(), '.claude/skills/anatomy/kit'), path.join(ROOT, '.claude/skills/anatomy/kit')].filter(Boolean);
  const hit = tries.find((d) => fs.existsSync(path.join(d, 'iso-kit.mjs')));
  if (!hit) { console.error(`anatomy kit not found (looked in ${tries.join(', ')}).\ninstall it:  npx skills add wheresryan22/anatomy -g   or set ANATOMY_KIT_DIR`); process.exit(2); }
  return hit;
}

// ------------------------------------------------------------------ the kit as one classic script (browser and Node)
// iso-kit, lathe (k.G: any-axis solids), tube (k.T: pipes and cables) and the GLSL prelude, each module in its own
// scope so their private helpers don't collide. window.ANATOMY_KIT = iso-kit's exports + { G, T, GLSL_ISO }.
const MODULES = ['iso-kit', 'lathe', 'tube', 'gl-shared'];
async function kitBundle() {
  const dir = kitDir();
  const out = ['window.ANATOMY_KIT = (function () {', 'const __m = {};'];
  for (const m of MODULES) {
    const file = path.join(dir, `${m}.mjs`);
    if (!fs.existsSync(file)) { if (m === 'iso-kit') throw new Error(`kit has no ${m}.mjs`); continue; }
    const names = Object.keys(await import(pathToFileURL(file).href));
    const src = fs.readFileSync(file, 'utf8')
      .replace(/^import\s*\{([^}]*)\}\s*from\s*["']\.\/([\w-]+)\.mjs["'];?/gm, (_, list, from) => `const {${list}} = __m[${JSON.stringify(from)}];`)
      .replace(/^import\s*\*\s*as\s*(\w+)\s*from\s*["']\.\/([\w-]+)\.mjs["'];?/gm, (_, n, from) => `const ${n} = __m[${JSON.stringify(from)}];`)
      .replace(/^export\s+/gm, '');
    if (/^\s*import\s/m.test(src)) throw new Error(`kit/${m}.mjs has an import this bundler does not handle`);
    out.push(`__m[${JSON.stringify(m)}] = (function () {\n${src}\nreturn { ${names.join(', ')} };\n})();`);
  }
  out.push(`return Object.assign({}, __m['iso-kit'], { G: __m['lathe'], T: __m['tube'], GLSL_ISO: (__m['gl-shared'] || {}).GLSL_ISO || '' });`, '})();');
  return { dir, src: out.join('\n') };
}

const figureFiles = () => {
  const dir = path.join(ROOT, 'anatomy');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((n) => fs.existsSync(path.join(dir, n, 'figure.js'))).map((n) => ({ name: n, file: path.join(dir, n, 'figure.js') }));
};
const templateFiles = () => fs.readdirSync(TEMPLATES).filter((f) => f.endsWith('.js')).map((f) => ({ name: f.replace(/\.js$/, ''), file: path.join(TEMPLATES, f) }));
// a figure by name: the film's anatomy/<name>/figure.js, else a template of that name
const figureFile = (name) => {
  const own = path.join(ROOT, 'anatomy', name, 'figure.js');
  if (fs.existsSync(own)) return own;
  const tpl = path.join(TEMPLATES, `${name}.js`);
  if (fs.existsSync(tpl)) return tpl;
  console.error(`no anatomy/${name}/figure.js and no template ${name}`); process.exit(1);
};
const slugOf = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 40) || 'object';

// Node sandbox with the kit bundle and the lane runtime, for check
async function sandbox() {
  const { src } = await kitBundle();
  const ctx = { console, performance };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'anatomy-kit.js' });
  vm.runInContext(fs.readFileSync(RUNTIME, 'utf8'), ctx, { filename: 'anatomy.js' });
  return ctx;
}

// closest worked figure for a product, by what it is made of and how it moves
const LIKE = [
  [/espresso|coffee|cappuccino|latte|grinder|toaster|blender|mixer|appliance|kitchen/, 'espresso-machine'],
  [/typewriter|piano|loom|linkage|sewing|press|stapler/, 'typewriter'],
  [/printer|router|console|computer|terminal|radio|camera|speaker|monitor|laptop|keyboard/, 'desk-computer'],
  [/engine|rocket|turbine|pump|compressor|valve|boiler|pipe|manifold|motor|jet|reactor|still/, 'raptor-engine'],
  [/cabinet|arcade|kiosk|vending|jukebox|locker|atm|machine/, 'arcade-cabinet'],
  [/gauge|meter|indicator|caliper|micrometer|scale|instrument|level|thermometer|barometer/, 'dial-indicator'],
  [/button|switch|key|keyboard|typewriter|trigger|lever|spring|pedal|stapler|mouse/, 'test-rig'],
  [/drop|liquid|glass|lens|bottle|perfume|ink|gel|resin/, 'spot-plate'],
  [/water|tank|aquarium|wave|fountain|pool|tide|fluid|kettle/, 'ripple-tank'],
  [/lock|safe|dial|knob|watch|clock|combination|crown|vault/, 'turning-dial'],
];

// ------------------------------------------------------------------ commands
if (cmd === 'new') {
  if (!arg) { console.error('usage: anatomy.mjs new <name> [--from <template>]   (anatomy.mjs list shows the templates)'); process.exit(1); }
  const from = opt('from') || 'blank';
  const src = path.join(TEMPLATES, `${from}.js`);
  if (!fs.existsSync(src)) { console.error(`no template ${from} (have: ${templateFiles().map((t) => t.name).join(', ')})`); process.exit(1); }
  const dest = path.join(ROOT, 'anatomy', arg, 'figure.js');
  if (fs.existsSync(dest)) { console.error(`REFUSING: ${path.relative(ROOT, dest)} exists`); process.exit(2); }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, fs.readFileSync(src, 'utf8').replace(/name: '[^']*'/, `name: '${arg}'`));
  console.log(`wrote ${path.relative(ROOT, dest)} from ${from}. Edit it, then: node scripts/anatomy.mjs check ${arg} && node scripts/anatomy.mjs shots ${arg}`);
} else if (cmd === 'list') {
  for (const t of templateFiles()) {
    const head = fs.readFileSync(t.file, 'utf8').split('\n')[0].replace(/^\/\/\s*/, '');
    console.log(`${t.name.padEnd(16)} ${head}`);
  }
} else if (cmd === 'from') {
  const product = arg;
  if (!product) { console.error('usage: anatomy.mjs from "<product name>" [--photo path] [--like <template>] [--name slug]'); process.exit(1); }
  const slug = opt('name') || slugOf(product);
  const dir = path.join(ROOT, 'anatomy', slug);
  if (fs.existsSync(path.join(dir, 'figure.js'))) { console.error(`REFUSING: anatomy/${slug}/figure.js exists`); process.exit(2); }
  const low = product.toLowerCase();
  const like = opt('like') || (LIKE.find(([re, t]) => re.test(low) && fs.existsSync(path.join(TEMPLATES, `${t}.js`))) || [null, 'dial-indicator'])[1];
  const tpl = path.join(TEMPLATES, `${like}.js`);
  if (!fs.existsSync(tpl)) { console.error(`no template ${like} (have: ${templateFiles().map((t) => t.name).join(', ')})`); process.exit(1); }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'figure.js'), fs.readFileSync(tpl, 'utf8').replace(/name: '[^']*'/, `name: '${slug}'`));
  let photo = null;
  if (opt('photo')) {
    const p = path.resolve(opt('photo'));
    if (!fs.existsSync(p)) { console.error(`no photo at ${p}`); process.exit(1); }
    photo = `reference${path.extname(p).toLowerCase() || '.jpg'}`;
    fs.copyFileSync(p, path.join(dir, photo));
  }
  const briefSrc = firstDir(path.join(ROOT, 'scripts/anatomy-brief.md'), path.join(SKILL, 'templates/anatomy-brief.md'));
  const text = fs.readFileSync(briefSrc, 'utf8')
    .replaceAll('{{product}}', product).replaceAll('{{slug}}', slug).replaceAll('{{like}}', like)
    .replaceAll('{{photo}}', photo ? `anatomy/${slug}/${photo}` : '(none: work from what the product really is; search for its real dimensions)');
  fs.writeFileSync(path.join(dir, 'brief.md'), text);
  console.log(`anatomy/${slug}/  brief.md · figure.js (from ${like})${photo ? ` · ${photo}` : ''}`);
  console.log(`next: fill brief.md (truth, parts, stages, assemblies, controls), redraw figure.js as the ${product}, then`);
  console.log(`  node scripts/anatomy.mjs check ${slug} && node scripts/anatomy.mjs shots ${slug}     LOOK at review/anatomy/${slug}.png`);
  console.log(`  node scripts/anatomy.mjs page ${slug}                                      the interactive page`);
  console.log(`  node scripts/anatomy.mjs build                                         before render.mjs`);
} else if (cmd === 'check') {
  const ctx = await sandbox();
  const list = has('templates') ? templateFiles() : figureFiles().filter((f) => !arg || f.name === arg);
  if (!list.length) { console.error(arg ? `no anatomy/${arg}/figure.js` : 'no anatomy/*/figure.js'); process.exit(1); }
  let bad = 0;
  for (const { name, file } of list) {
    // each figure in its own scope, as build does (two figures may share a top-level name)
    try { vm.runInContext(`(function () {\n${fs.readFileSync(file, 'utf8')}\n})();`, ctx, { filename: file }); } catch (e) { console.log(`✗ ${name}: ${e.message}`); bad++; continue; }
    const def = ctx.ANATOMY_FIGURES[name];
    if (!def) { console.log(`✗ ${name}: ${path.basename(file)} must call figure({ name: '${name}', … })`); bad++; continue; }
    const K = ctx.ANATOMY_KIT, cam = def.camera || {};
    const P = K.fitProjection(def.bounds, def.width, def.height, { pad: cam.pad ?? 24, azimuth: cam.azimuth ?? 45, elevation: cam.elevation ?? 30, headroom: cam.headroom ?? 0 });
    P.azimuth = cam.azimuth ?? 45; P.elevation = cam.elevation ?? 30;
    const vals = (pick) => Object.fromEntries(Object.entries(def.controls || {}).map(([k, c]) => [k, pick(c)]));
    const draw = (Q, v) => { const { f, parts } = ctx.ANAT._context(def, Q, v); def.draw(f, v); return parts; };
    let rest, ms;
    try { const t0 = performance.now(); rest = draw(P, vals((c) => c.value ?? 0)); ms = performance.now() - t0; } catch (e) { console.log(`✗ ${name}: draw failed at rest: ${e.message}`); bad++; continue; }
    const counted = rest.filter((p) => p.count);
    const stages = (def.stages || ['all']).map((s, i) => `${s} ${counted.filter((p) => p.stage === i).length}`);
    const asms = [...new Set(rest.map((p) => p.asm))];
    const noMove = asms.filter((a) => !def.assemblies?.[a]?.move);
    const front = counted.filter((p) => p.layer === 'front').length;
    console.log(`${name}: ${counted.length} parts (+${rest.length - counted.length} halos${front ? `, ${front} in front` : ''}), draw ${ms.toFixed(1)} ms${def.shaders ? `, shaders: ${Object.keys(def.shaders).join(', ')}` : ''}`);
    console.log(`  stages      ${stages.join(' · ')}`);
    console.log(`  assemblies  ${asms.map((a) => `${a} ${rest.filter((p) => p.asm === a && p.count).length}${def.assemblies?.[a]?.move ? '' : ' (no move)'}`).join(' · ')}`);
    const empty = (def.stages || []).filter((_, i) => !counted.some((p) => p.stage === i));
    if (empty.length) { console.log(`  ✗ empty stages: ${empty.join(', ')}`); bad++; }
    if (noMove.length && def.assemblies) console.log(`  note: no explode vector for ${noMove.join(', ')} (they stay put in an explode)`);
    const unknownFocus = Object.entries(def.focus || {}).filter(([, p]) => !Array.isArray(p) || p.length !== 3 || p.some((x) => !Number.isFinite(x)));
    if (unknownFocus.length) { console.log(`  ✗ focus points must be [x, y, z]: ${unknownFocus.map(([k]) => k).join(', ')}`); bad++; }
    if (counted.length < 40) console.log(`  note: ${counted.length} parts; the anatomy bar is 40–80 for a Figure, 80–150 for a Hero`);
    if (ms > 60) console.log(`  note: draw ${ms.toFixed(0)} ms; renders fine offline, but every pose change redraws`);
    // the part list must not depend on pose or controls (the film keys DOM nodes by part index)
    const poses = [[150, 26], [-90, 10], [30, 60], [180, -20]].map(([da, de]) => ({ ...P, azimuth: P.azimuth + da, elevation: Math.max(5, Math.min(85, P.elevation + de)) }));
    let trials;
    try {
      trials = [...poses.map((Q) => draw(Q, vals((c) => c.value ?? 0))), draw(P, vals((c) => c.min ?? c.value ?? 0)), draw(P, vals((c) => c.max ?? c.value ?? 0)),
        draw(P, vals((c) => (c.min != null && c.max != null ? (c.min + c.max) / 2 : c.value ?? 0)))];
    } catch (e) { console.log(`  ✗ draw failed at another pose or control value: ${e.message}`); bad++; continue; }
    const n = trials.map((p) => p.length);
    const layersMove = trials.some((tr) => tr.some((p, i) => rest[i] && p.layer !== rest[i].layer));
    const nan = trials.concat([rest]).some((tr) => tr.some((p) => /NaN|Infinity/.test(p.html)));
    if (n.some((x) => x !== rest.length)) { console.log(`  ✗ part count changes with pose/controls: rest ${rest.length}, trials ${n.join(' ')}`); bad++; }
    else if (layersMove) { console.log('  ✗ a part changes layer with pose/controls'); bad++; }
    else if (nan) { console.log('  ✗ NaN or Infinity in a path at some pose or control value'); bad++; }
    else console.log(`  ✓ part list stable across ${trials.length} poses/control values, no NaN`);
  }
  process.exitCode = bad ? 1 : 0;
} else if (cmd === 'build') {
  const { dir, src } = await kitBundle();
  const figs = figureFiles();
  const out = [
    '// GENERATED by scripts/anatomy.mjs build: the anatomy kit + this film\'s figures. Never edit.',
    `// kit: ${dir}`,
    src,
    ...figs.map(({ name, file }) => `// ---- anatomy/${name}/figure.js\n(function () {\n${fs.readFileSync(file, 'utf8')}\n})();`),
  ].join('\n');
  fs.mkdirSync(path.join(ROOT, 'film'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'film/anatomy-data.js'), out + '\n');
  console.log(`film/anatomy-data.js: kit + ${figs.length} figure(s)${figs.length ? ': ' + figs.map((f) => f.name).join(', ') : ''}`);
} else if (cmd === 'page') {
  if (!arg) { console.error('usage: anatomy.mjs page <name> [--theme dark] [--out file.html] [--title "…"]'); process.exit(1); }
  const out = path.resolve(opt('out') || (fs.existsSync(path.join(ROOT, 'anatomy', arg)) ? path.join(ROOT, 'anatomy', arg, 'index.html') : path.join(ROOT, 'review/anatomy', `${arg}.html`)));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, await pageHtml(arg, { theme: opt('theme') || 'light', title: opt('title') }));
  console.log(`${path.relative(ROOT, out)}  (open it: drag to turn, wheel to zoom, sliders for the controls, E explode, R reset)`);
} else if (cmd === 'shots') {
  const names = has('templates') ? templateFiles().map((t) => t.name).filter((n) => n !== 'blank') : [arg];
  if (!names[0]) { console.error('usage: anatomy.mjs shots <name>|--templates [--theme dark]'); process.exit(1); }
  let bad = 0;
  for (const n of names) bad += await shots(n, opt('theme') || 'light') ? 0 : 1;
  process.exitCode = bad ? 1 : 0;
} else {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 16).join('\n'));
}

// ------------------------------------------------------------------ the interactive page
async function pageHtml(name, { theme = 'light', title = null, still = false } = {}) {
  const { src: kit } = await kitBundle();
  const figSrc = fs.readFileSync(figureFile(name), 'utf8');
  const runtime = fs.readFileSync(RUNTIME, 'utf8');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
  const label = title || name.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
  return `<!doctype html>
<html lang="en" data-theme="${theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(label)}</title>
<style>
  :root { --bg: #efefec; --card: #fbfbfa; --ink: #1d1d1f; --ink-2: #66666b; --rule: #d6d6d3; --mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace; }
  :root[data-theme="dark"] { --bg: #0c0c0c; --card: #131313; --ink: #ededed; --ink-2: #9a9a9a; --rule: #2a2a2a; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: var(--bg); color: var(--ink); }
  body { font: 16px/1.5 ui-sans-serif, -apple-system, "Helvetica Neue", Arial, sans-serif; -webkit-font-smoothing: antialiased; }
  .wrap { max-width: 1180px; margin: 0 auto; padding: 24px 16px 48px; }
  .plate { position: relative; background: var(--card); box-shadow: 0 0 0 1px var(--rule); overflow: hidden; touch-action: none; cursor: grab; user-select: none; }
  .plate.drag { cursor: grabbing; }
  .plate .stage { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  .corner { position: absolute; font: 12px/1 var(--mono); color: var(--ink-2); letter-spacing: .02em; z-index: 2; pointer-events: none; }
  .tl { left: 16px; top: 16px; } .tr { right: 16px; top: 16px; color: var(--ink); }
  .bl { left: 16px; bottom: 16px; } .br { right: 16px; bottom: 16px; color: var(--ink); text-align: right; }
  .controls { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px 32px; margin-top: 24px; }
  .controls label { display: block; font: 12px/1.4 var(--mono); color: var(--ink-2); }
  .controls label b { font-weight: 400; color: var(--ink); float: right; }
  input[type=range] { width: 100%; accent-color: var(--ink); margin: 4px 0 0; }
  .bar { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 24px; }
  button { font: 12px/1 var(--mono); color: var(--ink); background: transparent; border: 1px solid var(--rule); padding: 8px 12px; cursor: pointer; }
  button[aria-pressed="true"] { background: var(--ink); color: var(--card); border-color: var(--ink); }
  .caption { margin-top: 24px; max-width: 65ch; color: var(--ink-2); font-size: 16px; }
  @media (max-width: 600px) { .corner { font-size: 11px; } .tr { max-width: 55%; text-align: right; } }
</style>
</head>
<body>
<div class="wrap">
  <div class="plate" id="plate" tabindex="0" aria-label="${esc(label)}, interactive figure">
    <div class="corner tl">Fig. 1</div><div class="corner tr">${esc(label)}</div>
    <div class="corner bl" id="hint">Drag to turn · wheel to zoom</div><div class="corner br" id="readout"></div>
    <div class="stage" id="stage"></div>
  </div>
  <div class="bar">
    <button id="tour" aria-pressed="true">Tour</button><button id="apartBtn" aria-pressed="false">Explode</button><button id="reset">Reset</button><button id="themeBtn">Theme</button>
  </div>
  <div class="controls" id="controls"></div>
  <p class="caption" id="caption"></p>
</div>
<script>${safe(kit)}</script>
<script>${safe(runtime)}</script>
<script>${safe(figSrc)}</script>
<script>
(() => {
  const NAME = ${JSON.stringify(name)}, STILL = ${still ? 'true' : 'false'};
  const def = ANAT.DEFS[NAME];
  const SW = 1200, SH = Math.round(Math.max(600, Math.min(900, SW * def.height / def.width)));
  const plate = document.getElementById('plate'), stage = document.getElementById('stage');
  stage.style.width = SW + 'px'; stage.style.height = SH + 'px';
  const fw = Math.min(SW * 0.86, (SH * 0.86) * def.width / def.height);
  const fig = ANAT.mount(stage, NAME, { x: (SW - fw) / 2, y: (SH - fw * def.height / def.width) / 2, w: fw, theme: document.documentElement.dataset.theme, stage: [SW, SH] });
  const ctl = Object.entries(def.controls || {});
  const rest = () => ({ az: fig.P.azimuth, el: fig.P.elevation, zoom: 1, apart: 0, landed: fig.total, values: { ...fig.defaults } });
  let cur = rest(), want = rest(), touched = 0, tourOn = !STILL && !matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
  const fit = () => { const k = plate.clientWidth / SW; plate.style.height = SH * k + 'px'; stage.style.transform = 'scale(' + k + ')'; };
  addEventListener('resize', fit); fit();
  document.getElementById('caption').textContent = (def.meta && def.meta.caption) || (fig.total + ' parts in ' + (def.stages || []).length + ' stages, ' + fig.asms.length + ' assemblies.');

  // controls: one slider per control value, plus explode and build
  const box = document.getElementById('controls'), sliders = {};
  const slider = (key, label, min, max, get, set) => {
    const L = document.createElement('label'); L.innerHTML = label + ' <b></b>';
    const I = document.createElement('input'); I.type = 'range'; I.min = min; I.max = max; I.step = (max - min) / 400 || 1;
    I.addEventListener('input', () => { touch(); set(+I.value); });
    L.appendChild(I); box.appendChild(L); sliders[key] = { I, out: L.querySelector('b'), get };
  };
  for (const [key, c] of ctl) slider(key, key, c.min ?? 0, c.max ?? 1, () => cur.values[key], (x) => { want.values[key] = x; });
  slider('apart', 'explode', 0, 1, () => cur.apart, (x) => { want.apart = x; });
  slider('landed', 'build', 0, fig.total, () => cur.landed, (x) => { want.landed = x; });
  const fmt = (x) => (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(2));

  // idle tour: build, work every control, come apart, come back, turn a little. Stops when touched; resumes after 6 s.
  const tour = (s) => {
    const T = 22, u = (s % T) / T, w = {}, seg = (a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)));
    const sm = (x) => x * x * (3 - 2 * x);
    w.landed = fig.total * sm(seg(0, 0.18));
    w.values = { ...fig.defaults };
    ctl.forEach(([key, c], i) => { const n = ctl.length, a = 0.2 + (0.35 * i) / n, b = a + 0.35 / n; const p = seg(a, b);
      const lo = c.min ?? 0, hi = c.max ?? 1, v0 = c.value ?? lo; w.values[key] = p <= 0 ? v0 : p < 0.5 ? v0 + (hi - v0) * sm(p * 2) : hi + (lo - hi) * sm((p - 0.5) * 2); if (p >= 1) w.values[key] = v0 + (lo - v0) * 0; });
    w.apart = sm(seg(0.6, 0.68)) - sm(seg(0.8, 0.86));
    w.az = fig.P.azimuth + 24 * Math.sin(u * Math.PI * 2);
    w.el = fig.P.elevation + 6 * Math.sin(u * Math.PI * 4);
    w.zoom = 1;
    return w;
  };
  const touch = () => { touched = performance.now(); setTour(false); };
  const setTour = (on) => { tourOn = on; document.getElementById('tour').setAttribute('aria-pressed', String(on)); };
  document.getElementById('tour').onclick = () => { setTour(!tourOn); touched = 0; };
  document.getElementById('apartBtn').onclick = (e) => { touch(); want.apart = want.apart > 0.5 ? 0 : 1; e.target.setAttribute('aria-pressed', String(want.apart > 0.5)); };
  document.getElementById('reset').onclick = () => { touch(); want = rest(); };
  document.getElementById('themeBtn').onclick = () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark'; fig.el.setAttribute('data-theme', r.dataset.theme); };

  // orbit, zoom, keys
  let drag = null;
  plate.addEventListener('pointerdown', (e) => { touch(); drag = { x: e.clientX, y: e.clientY, az: want.az, el: want.el }; plate.setPointerCapture(e.pointerId); plate.classList.add('drag'); });
  plate.addEventListener('pointermove', (e) => { if (!drag) return; want.az = drag.az - (e.clientX - drag.x) * 0.35; want.el = Math.max(8, Math.min(80, drag.el + (e.clientY - drag.y) * 0.2)); });
  const end = () => { drag = null; plate.classList.remove('drag'); };
  plate.addEventListener('pointerup', end); plate.addEventListener('pointercancel', end);
  plate.addEventListener('dblclick', () => { touch(); want = rest(); });
  plate.addEventListener('wheel', (e) => { e.preventDefault(); touch(); want.zoom = Math.max(0.6, Math.min(4, want.zoom * Math.exp(-e.deltaY * 0.0015))); }, { passive: false });
  plate.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase(); let hit = true;
    if (k === 'arrowleft') want.az += 8; else if (k === 'arrowright') want.az -= 8;
    else if (k === 'arrowup') want.el = Math.min(80, want.el + 5); else if (k === 'arrowdown') want.el = Math.max(8, want.el - 5);
    else if (k === 'e') want.apart = want.apart > 0.5 ? 0 : 1; else if (k === 'r') want = rest(); else hit = false;
    if (hit) { touch(); e.preventDefault(); }
  });

  const paint = (s) => {
    ANAT.pose(fig, { az: cur.az, el: cur.el, zoom: cur.zoom, roll: 0, focus: fig.center, to: null, values: cur.values, apart: cur.apart, landed: cur.landed, t: s });
    ANAT.commit(fig);
    const ro = def.meta && def.meta.readout ? def.meta.readout(cur.values) : ctl.map(([key]) => key + ' ' + fmt(cur.values[key])).join('  ·  ');
    document.getElementById('readout').textContent = ro;
    for (const [key, S] of Object.entries(sliders)) { const v = S.get(); if (document.activeElement !== S.I) S.I.value = v; S.out.textContent = fmt(v); }
  };
  // exponential follow toward the target (calm, frame-rate independent); the page is live, the film never uses this
  let last = performance.now(), visible = true;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(plate);
  const follow = (a, b, k) => a + (b - a) * k;
  const loop = (now) => {
    requestAnimationFrame(loop);
    if (!visible || STILL) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!tourOn && touched && now - touched > 6000 && !matchMedia('(prefers-reduced-motion: reduce)').matches) setTour(true);
    if (tourOn) want = { ...want, ...tour((now - t0) / 1000) };
    const k = 1 - Math.exp(-dt * 9);
    for (const key of ['az', 'el', 'zoom', 'apart', 'landed']) cur[key] = follow(cur[key], want[key], k);
    cur.values = Object.fromEntries(ctl.map(([key]) => [key, follow(cur.values[key], want.values[key], k)]));
    paint((now - t0) / 1000);
  };
  // stills (anatomy.mjs shots): set a pose and paint it now
  window.__pose = (o) => { setTour(false); cur = { ...rest(), ...o, values: { ...fig.defaults, ...(o.values || {}) } }; want = JSON.parse(JSON.stringify(cur));
    ANAT.pose(fig, { daz: 0, del: 0, zoom: 1, roll: 0, focus: fig.center, to: null }); paint(o.t || 0); if (o.focus) { ANAT.pose(fig, { az: cur.az, el: cur.el, zoom: cur.zoom, focus: o.focus, to: [SW / 2, SH / 2], values: cur.values, apart: cur.apart, landed: cur.landed }); ANAT.commit(fig); } return fig.state && { az: fig.state.az, parts: fig.total }; };
  window.__fig = fig;
  paint(0);
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>
`;
}

// ------------------------------------------------------------------ shots: 8 poses of a figure as one sheet
async function shots(name, theme) {
  const require = createRequire(path.join(ROOT, 'package.json'));
  let chromium;
  try { ({ chromium } = require('playwright')); } catch {
    try { ({ chromium } = createRequire(path.join(SKILL, 'package.json'))('playwright')); } catch { console.error('playwright not found: npm i -D playwright && npx playwright install chromium'); return false; }
  }
  const outDir = path.join(ROOT, 'review/anatomy');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'anatomy-shots-'));
  fs.mkdirSync(outDir, { recursive: true });
  const html = path.join(tmp, 'page.html');
  fs.writeFileSync(html, await pageHtml(name, { theme, still: true }));
  const browser = await chromium.launch({ args: ['--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(pathToFileURL(html).href);
  await page.waitForFunction(() => window.__fig, null, { timeout: 15000 }).catch(() => {});
  if (errors.length) { console.log(`✗ ${name}: ${errors.join(' | ')}`); await browser.close(); return false; }
  await page.evaluate(() => document.querySelectorAll('.bar, .controls, .caption').forEach((e) => (e.style.display = 'none')));
  const def = await page.evaluate((n) => { const d = ANAT.DEFS[n]; return { controls: d.controls || {}, focus: d.focus || {}, az: window.__fig.P.azimuth, el: window.__fig.P.elevation, total: window.__fig.total }; }, name);
  const vals = (pick) => Object.fromEntries(Object.entries(def.controls).map(([k, c]) => [k, pick(c)]));
  const firstFocus = Object.values(def.focus)[0];
  const poses = [
    ['rest', {}],
    ['turned', { az: def.az + 150, el: Math.min(80, def.el + 22), zoom: 0.85 }],
    ['behind', { az: def.az - 100, el: def.el + 6, zoom: 0.9 }],
    ['controls min', { values: vals((c) => c.min ?? c.value ?? 0) }],
    ['controls max', { values: vals((c) => c.max ?? c.value ?? 0) }],
    ['apart', { apart: 1, zoom: 0.82 }],
    ['half built', { landed: Math.round(def.total / 2) }],
    ['macro', firstFocus ? { focus: firstFocus, zoom: 3 } : { zoom: 2.4 }],
  ];
  const files = [];
  for (const [i, [label, o]] of poses.entries()) {
    const full = { az: def.az, el: def.el, zoom: 1, apart: 0, landed: def.total, ...o, t: 1.5 };
    await page.evaluate((p) => window.__pose(p), full);
    await page.evaluate((l) => { document.getElementById('hint').textContent = l; }, label);
    const f = path.join(tmp, `s${i}.png`);
    await page.locator('#plate').screenshot({ path: f });
    files.push(f);
  }
  await browser.close();
  if (errors.length) { console.log(`✗ ${name}: ${errors.join(' | ')}`); return false; }
  const out = path.join(outDir, `${name}${theme === 'dark' ? '-dark' : ''}.png`);
  const inputs = files.flatMap((f) => ['-i', f]);
  const scale = files.map((_, i) => `[${i}:v]scale=800:-2[v${i}]`).join(';');
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${scale};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=8:layout=0_0|w0_0|w0+w1_0|w0+w1+w2_0|0_h0|w0_h0|w0+w1_h0|w0+w1+w2_h0[o]`, '-map', '[o]', out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  if (r.status) { console.log(`✗ ${name}: ffmpeg ${r.stderr}`); return false; }
  console.log(`✓ ${name}: ${path.relative(ROOT, out)}  (rest · turned · behind · controls min · max · apart · half built · macro)`);
  return true;
}
