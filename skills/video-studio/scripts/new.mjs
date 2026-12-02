#!/usr/bin/env node
// Open a production: folders, studio.json pre-filled from the recipe, and a brief to fill.
//
//   node new.mjs productions/<slug> --recipe <id> [--fmt 16x9,9x16] [--title "…"] [--platforms youtube,reels]
//   node new.mjs --recipes          list recipes
import fs from 'node:fs';
import path from 'node:path';

const RECIPES = {
  'launch-reel':   { depts: ['script', 'reel', 'finish'], fmt: ['16x9', '9x16'], len: 20, gates: ['direction', 'script', 'storyboard', 'director'] },
  'ui-loop':       { depts: ['reel'], fmt: ['1x1', '16x9'], len: 12, gates: ['direction', 'script', 'storyboard', 'director'] },
  'explainer':     { depts: ['script', 'reel', 'finish'], fmt: ['16x9', '9x16'], len: 60, gates: ['direction', 'script', 'storyboard', 'director'] },
  'product-demo':  { depts: ['script', 'screen', 'reel', 'finish'], fmt: ['16x9'], len: 90, gates: ['direction', 'script', 'director'] },
  'feature-drop':  { depts: ['screen', 'finish'], fmt: ['16x9', '9x16'], len: 15, gates: ['script', 'director'] },
  'ugc-ad':        { depts: ['ugc', 'finish'], fmt: ['9x16'], len: 25, gates: ['direction', 'spend', 'director'] },
  'cinematic':     { depts: ['script', 'gen', 'reel', 'finish'], fmt: ['16x9'], len: 60, gates: ['direction', 'script', 'spend', 'director'] },
  'hybrid-launch': { depts: ['script', 'gen', 'reel', 'finish'], fmt: ['16x9', '9x16'], len: 30, gates: ['direction', 'script', 'spend', 'storyboard', 'director'] },
  'talking-head':  { depts: ['edit', 'finish'], fmt: ['9x16'], len: 60, gates: ['script', 'director'] },
  'clips':         { depts: ['edit', 'finish'], fmt: ['9x16'], len: 45, gates: ['script', 'director'] },
  'data-video':    { depts: ['script', 'reel', 'finish'], fmt: ['16x9', '1x1'], len: 30, gates: ['direction', 'script', 'storyboard', 'director'] },
  'batch':         { depts: ['reel', 'finish'], fmt: ['16x9'], len: 15, gates: ['direction', 'storyboard', 'director'] },
  'hand-drawn':    { depts: ['script', 'reel', 'finish'], fmt: ['16x9', '9x16'], len: 45, gates: ['direction', 'script', 'storyboard', 'director'] },
  'object':        { depts: ['script', 'reel', 'finish'], fmt: ['16x9', '9x16'], len: 20, gates: ['direction', 'script', 'storyboard', 'director'] },
  'logo-sting':    { depts: ['reel', 'finish'], fmt: ['16x9', '9x16', '1x1'], len: 4, gates: ['direction', 'director'] },
  'app-preview':   { depts: ['screen', 'finish'], fmt: ['9x16'], len: 25, gates: ['script', 'director'] },
  'montage':       { depts: ['reel', 'finish'], fmt: ['16x9', '9x16'], len: 60, gates: ['direction', 'director'] },
  'training':      { depts: ['script', 'walk'], fmt: ['16x9'], len: 300, gates: ['script', 'director'] },
  'ad-variants':   { depts: ['finish'], fmt: ['9x16'], len: 20, gates: ['script', 'director'] },
};
const FOLDERS = { script: 'script', screen: 'screen', gen: 'footage', ugc: 'ugc', finish: 'finish', edit: 'edit', walk: 'walkthrough' };

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(`--${k}`); return i < 0 ? undefined : argv[i + 1]; };
if (argv.includes('--recipes') || !argv[0] || argv[0].startsWith('--')) {
  console.log('recipes (reference/FORMATS.md):');
  for (const [k, r] of Object.entries(RECIPES)) console.log(`  ${k.padEnd(14)} ${r.depts.join(' → ').padEnd(30)} ${r.len} s · ${r.fmt.join(', ')}`);
  console.log('\nnode new.mjs productions/<slug> --recipe <id> [--fmt 16x9,9x16] [--title "…"] [--platforms youtube,reels]');
  process.exit(argv[0] ? 0 : 1);
}
const dest = path.resolve(argv[0]);
const id = opt('recipe') || 'launch-reel';
const R = RECIPES[id];
if (!R) { console.error(`unknown recipe "${id}". node new.mjs --recipes`); process.exit(1); }
if (fs.existsSync(path.join(dest, 'studio.json'))) { console.error(`${dest} already has a production. Pick a new folder; never write into one you didn't create.`); process.exit(1); }

for (const d of ['review', 'delivery', 'audio', ...new Set(R.depts.map((x) => FOLDERS[x]).filter(Boolean))]) fs.mkdirSync(path.join(dest, d), { recursive: true });
const today = new Date().toISOString().slice(0, 10);
const fmts = opt('fmt') ? opt('fmt').split(',') : R.fmt;
const studio = {
  studio: 1,
  title: opt('title') || path.basename(dest),
  recipe: id,
  created: today,
  departments: R.depts,
  formats: fmts,
  platforms: opt('platforms') ? opt('platforms').split(',') : [],
  brief: { product: '', url: '', promise: '', audience: '', cta: '', length: R.len, voice: 'none', budget_usd: 0, must_avoid: [] },
  direction: {},
  gates: Object.fromEntries(['plan', ...R.gates, 'publish'].map((g) => [g, 'pending'])),
  shots: [],
  audio: {},
  spend: [],
  standins: [],
  scores: [],
  deliveries: [],
};
fs.writeFileSync(path.join(dest, 'studio.json'), JSON.stringify(studio, null, 2) + '\n');
fs.writeFileSync(path.join(dest, 'review/direction.md'), `# Director's notes\n\nFormat: \`[mm:ss.s] shot · element → change\`, audio as \`audio · …\`. Tick each note with what changed.\n\n## Round 1\n`);
fs.writeFileSync(path.join(dest, 'review/review_log.md'), `# Review log: ${studio.title}\n\nOne section per critique round: scores with evidence, the three worst problems, what changed.\n`);
console.log(`✓ ${path.relative(process.cwd(), dest) || '.'}  recipe ${id}: ${R.depts.join(' → ')}  formats ${fmts.join(', ')}`);
console.log(`  gates: ${Object.keys(studio.gates).join(' → ')}`);
if (R.depts.includes('reel')) console.log(`  motion graphics: sh <skills>/motion-reel/scripts/init.sh ${path.join(path.relative(process.cwd(), dest), 'reel')} [--preset …]`);
console.log('  next: fill studio.json → brief, then directions (SKILL.md step 3)');
