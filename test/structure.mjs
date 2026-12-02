#!/usr/bin/env node
// Fast checks that need no browser: every skill has usable frontmatter, and the manager routes only to
// departments that ship here or that install.sh installs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const check = (ok, name, why = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok || !why ? '' : `\n    ${why}`}`); if (!ok) failed++; };

const frontmatter = (file) => {
  const m = fs.readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/);
  if (!m) return null;
  return Object.fromEntries(m[1].split('\n').map((l) => l.match(/^(\w[\w-]*):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2].trim()]));
};

const skills = fs.readdirSync(path.join(ROOT, 'skills'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
for (const s of skills) {
  const f = path.join(ROOT, 'skills', s, 'SKILL.md');
  const fm = fs.existsSync(f) ? frontmatter(f) : null;
  check(fm && fm.name === s && fm.description?.length > 20, `skill ${s}: SKILL.md with name and description`,
    fm ? `name "${fm.name}", description ${fm.description ? 'present' : 'missing'}` : 'missing SKILL.md or frontmatter');
}
const agents = fs.readdirSync(path.join(ROOT, 'agents')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''));
for (const a of agents) {
  const fm = frontmatter(path.join(ROOT, 'agents', a + '.md'));
  check(fm && fm.name === a && fm.description, `agent ${a}: name and description`);
}

const install = fs.readFileSync(path.join(ROOT, 'install.sh'), 'utf8');
const installed = new Set([
  ...[...install.matchAll(/^\s*ext\s+\S+\s+(\S+)\s*$/gm)].map((m) => m[1]),
  ...[...install.matchAll(/^\s*# app-installed:\s*(\S+)/gm)].map((m) => m[1]),
]);
const director = fs.readFileSync(path.join(ROOT, 'skills/video-studio/SKILL.md'), 'utf8');
const routing = director.split(/^## Routing\s*$/m)[1]?.split(/^## /m)[0] || '';
const rows = routing.split('\n').filter((l) => /^\|/.test(l) && !/^\|\s*-/.test(l)).slice(1);
const routed = [...new Set(rows.flatMap((r) => [...r.split('|')[2].matchAll(/`([^`]+)`/g)].map((m) => m[1])))];
check(routed.length >= 12, `routing table names ${routed.length} departments (want 12 or more)`);
for (const name of routed) {
  const where = skills.includes(name) ? 'skills/' : agents.includes(name) ? 'agents/' : installed.has(name) ? 'install.sh' : null;
  check(where, `routed department ${name} exists (${where || 'nowhere'})`, 'not in skills/, agents/, or an install.sh ext line');
}

const presets = path.join(ROOT, 'skills/motion-reel/presets');
check(!fs.readdirSync(presets).some((p) => /lukas/i.test(p)), 'motion-reel ships no lukas-yt preset');

const tools = spawnSync('sh', [path.join(ROOT, 'skills/video-edit/scripts/install-tools.sh')], { input: '', encoding: 'utf8' });
check(tools.status === 0 && /installing nothing/.test(tools.stdout), 'video-edit tools: no terminal installs nothing', tools.stdout + tools.stderr);
const sd = spawnSync('python3', ['-I', path.join(ROOT, 'skills/video-edit/scripts/sound_design.py'), 'validate', path.join(ROOT, 'skills/video-edit/examples/cues.json')], { encoding: 'utf8' });
check(sd.status === 0, 'video-edit: sound_design.py validates the example cues', sd.stdout + sd.stderr);

console.log(failed ? `\n${failed} check(s) failed` : '\nstructure ok');
process.exit(failed ? 1 : 0);
