// Anatomy lane CLI (reference/ANATOMY.md). Run from the project root.
//   node scripts/anatomy.mjs new <name> [--from dial-indicator|blank]   start anatomy/<name>/figure.js from a template
//   node scripts/anatomy.mjs check [<name>]                             build in Node: parts per stage and assembly,
//                                                                       part list stable across poses and controls, draw cost
//   node scripts/anatomy.mjs build                                      bundle the kit + every anatomy/*/figure.js → film/anatomy-data.js
// The kit is the anatomy skill's (npx skills add wheresryan22/anatomy -g). Set ANATOMY_KIT_DIR to use another copy.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const SKILL = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [cmd, arg] = process.argv.slice(2);
// works both from the skill and from a project's scripts/ copy (init.sh copies templates to scripts/anatomy-templates)
const firstDir = (...ds) => ds.find((d) => fs.existsSync(d));
const TEMPLATES = firstDir(path.join(ROOT, 'scripts/anatomy-templates'), path.join(SKILL, 'templates/anatomy'));
const RUNTIME = firstDir(path.join(ROOT, 'film/anatomy.js'), path.join(SKILL, 'engine/anatomy.js'));
const opt = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };

function kitDir() {
  const tries = [process.env.ANATOMY_KIT_DIR, path.join(os.homedir(), '.agents/skills/anatomy/kit'), path.join(os.homedir(), '.claude/skills/anatomy/kit'), path.join(ROOT, '.claude/skills/anatomy/kit')].filter(Boolean);
  const hit = tries.find((d) => fs.existsSync(path.join(d, 'iso-kit.mjs')));
  if (!hit) { console.error(`anatomy kit not found (looked in ${tries.join(', ')}).\ninstall it:  npx skills add wheresryan22/anatomy -g   or set ANATOMY_KIT_DIR`); process.exit(2); }
  return hit;
}
const figureFiles = () => {
  const dir = path.join(ROOT, 'anatomy');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((n) => fs.existsSync(path.join(dir, n, 'figure.js'))).map((n) => ({ name: n, file: path.join(dir, n, 'figure.js') }));
};

// Node sandbox with the kit and the lane runtime, for check
async function sandbox() {
  const kit = await import(pathToFileURL(path.join(kitDir(), 'iso-kit.mjs')).href);
  const ctx = { ANATOMY_KIT: { ...kit }, console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(RUNTIME, 'utf8'), ctx, { filename: 'anatomy.js' });
  return ctx;
}

if (cmd === 'new') {
  if (!arg) { console.error('usage: anatomy.mjs new <name> [--from dial-indicator|blank]'); process.exit(1); }
  const from = opt('from') || 'blank';
  const src = path.join(TEMPLATES, `${from}.js`);
  if (!fs.existsSync(src)) { console.error(`no template ${from} (have: ${fs.readdirSync(TEMPLATES).map((f) => f.replace(/\.js$/, '')).join(', ')})`); process.exit(1); }
  const dest = path.join(ROOT, 'anatomy', arg, 'figure.js');
  if (fs.existsSync(dest)) { console.error(`REFUSING: ${path.relative(ROOT, dest)} exists`); process.exit(2); }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, fs.readFileSync(src, 'utf8').replace(/name: '[^']*'/, `name: '${arg}'`));
  console.log(`wrote ${path.relative(ROOT, dest)} from ${from}. Edit it, then: node scripts/anatomy.mjs check ${arg} && node scripts/anatomy.mjs build`);
} else if (cmd === 'check') {
  const ctx = await sandbox();
  const list = figureFiles().filter((f) => !arg || f.name === arg);
  if (!list.length) { console.error(arg ? `no anatomy/${arg}/figure.js` : 'no anatomy/*/figure.js'); process.exit(1); }
  let bad = 0;
  for (const { name, file } of list) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
    const def = ctx.ANATOMY_FIGURES[name];
    if (!def) { console.log(`✗ ${name}: figure.js must call figure({ name: '${name}', … })`); bad++; continue; }
    const K = ctx.ANATOMY_KIT, cam = def.camera || {};
    const P = K.fitProjection(def.bounds, def.width, def.height, { pad: cam.pad ?? 24, azimuth: cam.azimuth ?? 45, elevation: cam.elevation ?? 30, headroom: cam.headroom ?? 0 });
    P.azimuth = cam.azimuth ?? 45; P.elevation = cam.elevation ?? 30;
    const vals = (pick) => Object.fromEntries(Object.entries(def.controls || {}).map(([k, c]) => [k, pick(c)]));
    const draw = (Q, v) => { const { f, parts } = ctx.ANAT._context(def, Q, v); def.draw(f, v); return parts; };
    const t0 = performance.now();
    const rest = draw(P, vals((c) => c.value ?? 0));
    const ms = performance.now() - t0;
    const counted = rest.filter((p) => p.count);
    const stages = (def.stages || ['all']).map((s, i) => `${s} ${counted.filter((p) => p.stage === i).length}`);
    const asms = [...new Set(rest.map((p) => p.asm))];
    const noMove = asms.filter((a) => !def.assemblies?.[a]?.move);
    console.log(`${name}: ${counted.length} parts (+${rest.length - counted.length} halos), draw ${ms.toFixed(1)} ms`);
    console.log(`  stages      ${stages.join(' · ')}`);
    console.log(`  assemblies  ${asms.map((a) => `${a} ${rest.filter((p) => p.asm === a && p.count).length}${def.assemblies?.[a]?.move ? '' : ' (no move)'}`).join(' · ')}`);
    const empty = (def.stages || []).filter((_, i) => !counted.some((p) => p.stage === i));
    if (empty.length) { console.log(`  ✗ empty stages: ${empty.join(', ')}`); bad++; }
    if (noMove.length && def.assemblies) console.log(`  note: no explode vector for ${noMove.join(', ')} (they stay put in an explode)`);
    // the part list must not depend on pose or controls (the film keys DOM nodes by part index)
    const poses = [[150, 26], [-90, 10], [30, 60]].map(([da, de]) => ({ ...P, azimuth: P.azimuth + da, elevation: Math.min(85, P.elevation + de) }));
    const trials = [...poses.map((Q) => draw(Q, vals((c) => c.value ?? 0))), draw(P, vals((c) => c.min ?? c.value ?? 0)), draw(P, vals((c) => c.max ?? c.value ?? 0))];
    const n = trials.map((p) => p.length);
    if (n.some((x) => x !== rest.length)) { console.log(`  ✗ part count changes with pose/controls: rest ${rest.length}, trials ${n.join(' ')}`); bad++; }
    else console.log(`  ✓ part list stable across ${trials.length} poses/control extremes`);
  }
  process.exitCode = bad ? 1 : 0;
} else if (cmd === 'build') {
  const dir = kitDir();
  const kit = await import(pathToFileURL(path.join(dir, 'iso-kit.mjs')).href);
  const src = fs.readFileSync(path.join(dir, 'iso-kit.mjs'), 'utf8').replace(/^export /gm, '');
  const figs = figureFiles();
  const out = [
    '// GENERATED by scripts/anatomy.mjs build: the anatomy kit + this film\'s figures. Never edit.',
    `// kit: ${dir}`,
    `(function () {\n${src}\nwindow.ANATOMY_KIT = { ${Object.keys(kit).join(', ')} };\n})();`,
    ...figs.map(({ name, file }) => `// ---- anatomy/${name}/figure.js\n(function () {\n${fs.readFileSync(file, 'utf8')}\n})();`),
  ].join('\n');
  fs.mkdirSync(path.join(ROOT, 'film'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'film/anatomy-data.js'), out + '\n');
  console.log(`film/anatomy-data.js: kit + ${figs.length} figure(s)${figs.length ? ': ' + figs.map((f) => f.name).join(', ') : ''}`);
} else {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 7).join('\n'));
}
