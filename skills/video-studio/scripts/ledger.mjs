#!/usr/bin/env node
// The production board, from studio.json.
//
//   node ledger.mjs [dir]                              print the board (shots, gates, spend, scores) and validate
//   node ledger.mjs [dir] set <dotted.path> '<json>'   set one field (e.g. gates.script '"approved"', shots.0.status '"final"')
//   node ledger.mjs [dir] spend "<what>" <usd>         log a paid step
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const dir = argv[0] && !['set', 'spend'].includes(argv[0]) ? argv.shift() : '.';
const file = path.resolve(dir, 'studio.json');
if (!fs.existsSync(file)) { console.error(`no studio.json in ${path.resolve(dir)} (node new.mjs <dir> --recipe …)`); process.exit(1); }
const S = JSON.parse(fs.readFileSync(file, 'utf8'));
const save = () => fs.writeFileSync(file, JSON.stringify(S, null, 2) + '\n');

if (argv[0] === 'set') {
  const keys = argv[1].split('.');
  let o = S; for (const k of keys.slice(0, -1)) o = o[k] ??= {};
  o[keys[keys.length - 1]] = JSON.parse(argv[2]);
  save(); console.log(`✓ ${argv[1]} = ${argv[2]}`); process.exit(0);
}
if (argv[0] === 'spend') {
  S.spend.push({ what: argv[1], usd: +argv[2], when: new Date().toISOString().slice(0, 10) });
  save();
}

const problems = [];
const pad = (s, n) => String(s ?? '').padEnd(n).slice(0, n);
console.log(`${S.title}  ·  ${S.recipe}  ·  ${S.formats.join(', ')}${S.platforms?.length ? '  ·  ' + S.platforms.join(', ') : ''}`);
console.log(`gates: ${Object.entries(S.gates).map(([k, v]) => `${k} ${v === 'approved' ? '✓' : v === 'shown' ? '…' : '·'}`).join('  ')}`);
if (S.shots.length) {
  console.log(`\n${pad('shot', 6)}${pad('dept', 8)}${pad('lane', 9)}${pad('dur', 6)}${pad('status', 10)}what`);
  let total = 0;
  for (const s of S.shots) {
    total += +s.dur || 0;
    console.log(`${pad(s.id, 6)}${pad(s.dept, 8)}${pad(s.lane || '', 9)}${pad((+s.dur || 0).toFixed(1), 6)}${pad(s.status, 10)}${s.what || ''}`);
    if (s.status === 'final' && s.out && !fs.existsSync(path.resolve(dir, s.out.split('#')[0]))) problems.push(`${s.id}: final but ${s.out} is missing`);
    if (!['script', 'reel', 'gen', 'screen', 'ugc', 'edit', 'walk', 'finish', 'own'].includes(s.dept)) problems.push(`${s.id}: unknown dept "${s.dept}"`);
  }
  console.log(`${pad('', 23)}${pad(total.toFixed(1), 6)}s total (brief: ${S.brief.length} s)`);
}
const spent = S.spend.reduce((n, x) => n + (+x.usd || 0), 0);
if (S.spend.length || S.brief.budget_usd) console.log(`\nspend: $${spent.toFixed(2)}${S.brief.budget_usd ? ` of $${S.brief.budget_usd}` : ''}`);
if (S.brief.budget_usd && spent > S.brief.budget_usd) problems.push(`over budget: $${spent.toFixed(2)} > $${S.brief.budget_usd}`);
const last = S.scores[S.scores.length - 1];
if (last) {
  const { round, ...sc } = last;
  const min = Math.min(...Object.values(sc));
  console.log(`\nround ${round}: ${Object.entries(sc).map(([k, v]) => `${k} ${v}`).join(' · ')}  →  ${min >= 8 && sc.hook >= 9 && (sc.signature ?? 9) >= 9 && (sc.craft ?? 9) >= 9 ? 'SHIP' : 'not yet'}`);
}
if (S.standins.length) console.log(`\nstand-ins: ${S.standins.join('; ')}`);
if (problems.length) { console.log('\nPROBLEMS'); problems.forEach((p) => console.log('  ✗ ' + p)); process.exitCode = 1; }
