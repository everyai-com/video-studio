#!/usr/bin/env node
// Studio doctor: which departments, tools and external skills are ready, and the exact fix for each one that isn't.
//
//   node doctor.mjs           report
//   node doctor.mjs --fix     install what can be installed without asking (npm deps + Chromium, Python libs)
//   node doctor.mjs --json    machine-readable
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = path.resolve(here, '../..');           // folder holding every department
const FIX = process.argv.includes('--fix'), JSONOUT = process.argv.includes('--json');
const has = (cmd) => spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { encoding: 'utf8' }).status === 0;
const ver = (cmd, args = ['--version']) => { const r = spawnSync(cmd, args, { encoding: 'utf8' }); return r.status === 0 ? (r.stdout || r.stderr).split('\n')[0].trim() : null; };
const home = os.homedir();
const skillDirs = [SKILLS, ...(process.env.CLAUDE_CONFIG_DIR ? [path.join(process.env.CLAUDE_CONFIG_DIR, 'skills')] : []), path.join(home, '.claude/skills'), path.join(home, '.agents/skills'), path.join(process.cwd(), '.claude/skills')];
const findSkill = (name) => skillDirs.map((d) => path.join(d, name, 'SKILL.md')).find((p) => fs.existsSync(p)) || null;
const resolves = (dir, mod) => spawnSync(process.execPath, ['-e', `require.resolve(${JSON.stringify(mod)}, { paths: [${JSON.stringify(dir)}] })`]).status === 0;
const results = [];
const add = (group, name, ok, detail, fix) => results.push({ group, name, ok: !!ok, detail: detail || '', fix: ok ? '' : fix || '' });

// ---- tools
const nodeMajor = +process.versions.node.split('.')[0];
add('tools', 'node', nodeMajor >= 20, `v${process.versions.node}`, 'Install Node 22+ (macOS: brew install node)');
add('tools', 'ffmpeg', has('ffmpeg'), ver('ffmpeg', ['-version']), 'brew install ffmpeg (Linux: apt install ffmpeg)');
add('tools', 'python3', has('python3'), ver('python3'), 'Install Python 3.9+');
const py = spawnSync('python3', ['-c', 'import numpy, scipy, soundfile, librosa, PIL'], { encoding: 'utf8' });
add('tools', 'python audio libs', py.status === 0, 'numpy scipy soundfile librosa pillow', `python3 -m pip install --user -r ${path.join(SKILLS, 'motion-reel/requirements.txt')}`);
add('tools', 'yt-dlp', has('yt-dlp'), ver('yt-dlp'), 'brew install yt-dlp (optional: downloading references)');
const whisper = has('whisper-cli') || has('whisper') || spawnSync('python3', ['-c', 'import faster_whisper']).status === 0 || !!process.env.OPENAI_API_KEY;
add('tools', 'transcription', whisper, 'whisper.cpp, faster-whisper or OPENAI_API_KEY', 'pip install --user faster-whisper  (or brew install whisper-cpp, or set OPENAI_API_KEY)');
add('tools', 'treg', has('treg'), ver('treg'), 'curl -fsSL https://treg.to/install.sh | sh && treg login  (generation + trend research; or connect the treg MCP)');

// ---- bundled departments
const deps = [['motion-reel', ['playwright', '@clayzo/animation']], ['screen-demo', ['playwright']], ['video-finish', ['playwright']]];
for (const name of ['video-studio', 'video-script', 'motion-reel', 'anatomy-reel', 'video-edit', 'ui-walkthrough', 'ai-footage', 'screen-demo', 'video-finish']) {
  add('departments', name, fs.existsSync(path.join(SKILLS, name, 'SKILL.md')), path.join(SKILLS, name), 'Re-install the video-studio repo (install.sh)');
}
const mr = path.join(SKILLS, 'motion-reel');
const pwOK = [mr, path.join(SKILLS, 'screen-demo'), path.join(SKILLS, 'video-finish')].some((d) => resolves(d, 'playwright'));
add('departments', 'playwright + chromium', pwOK, 'shared by motion-reel, screen-demo, video-finish', `cd ${mr} && npm install && npx playwright install chromium`);
add('departments', 'clayzo runtime', resolves(mr, '@clayzo/animation'), 'motion-reel Clayzo lane', `cd ${mr} && npm install`);
add('departments', 'ui-walkthrough deps', resolves(path.join(SKILLS, 'ui-walkthrough'), 'playwright'), 'ui-walkthrough engine', `cd ${path.join(SKILLS, 'ui-walkthrough')} && npm install`);

// ---- external skills (installed from their own repositories)
const ext = [
  ['anatomy', 'motion-reel Anatomy lane (new figures)', 'npx skills add wheresryan22/anatomy -g -y'],
  ['clayzo-animation-authoring', 'Clayzo authoring detail', 'npx skills add clayzo/agent-skills --skill clayzo-animation-authoring -g -y && npx skills add clayzo/agent-skills --skill clayzo-animation-shipping -g -y'],
  ['make-ugc', 'UGC ads', 'npx skills add superdesigndev/treg --skill make-ugc -g -y && npx skills add superdesigndev/treg --skill treg -g -y'],
  ['remotion-best-practices', 'data-driven templates (optional)', 'npx skills add remotion-dev/skills --skill remotion-best-practices -g -y'],
  ['hyperframes', 'HTML-to-video compositions', 'npx skills add heygen-com/hyperframes --skill hyperframes -g -y'],
  ['hyperframes-cli', 'HyperFrames CLI: preview and render', 'npx skills add heygen-com/hyperframes --skill hyperframes-cli -g -y'],
  ['hyperframes-registry', 'HyperFrames blocks and components', 'npx skills add heygen-com/hyperframes --skill hyperframes-registry -g -y'],
  ['media-use', 'fetching and preparing media', 'npx skills add heygen-com/hyperframes --skill media-use -g -y'],
  ['reverse-any-video', 'rebuilding a video from a reference', 'npx skills add heygen-com/hyperframes --skill reverse-any-video -g -y'],
  ['style-sampling', 'sampling a style from references', 'npx skills add heygen-com/hyperframes --skill style-sampling -g -y'],
  ['remotion-to-hyperframes', 'port a Remotion project to HyperFrames', 'npx skills add heygen-com/hyperframes --skill remotion-to-hyperframes -g -y'],
  ['slideshow', 'HyperFrames slideshows', 'npx skills add heygen-com/hyperframes --skill slideshow -g -y'],
  ['figma', 'HyperFrames from Figma frames', 'npx skills add heygen-com/hyperframes --skill figma -g -y'],
  ['earshot', 'sound engineer: generated SFX', 'npx skills add Leonxlnx/earshot --skill earshot -g -y'],
  ['real-sound', 'sound engineer: judge takes by ear', 'npx skills add Leonxlnx/earshot --skill real-sound -g -y'],
  ['real-sfx', 'sound engineer: real recorded SFX on cues', 'npx skills add Clipwing/skills --skill real-sfx -g -y'],
  ['emil-design-eng', 'motion craft bar for the critic', 'npx skills add emilkowalski/skills --skill emil-design-eng -g -y'],
  ['animation-vocabulary', 'names for motion effects', 'npx skills add emilkowalski/skills --skill animation-vocabulary -g -y'],
  ['review-animations', 'motion review checklist', 'npx skills add emilkowalski/skills --skill review-animations -g -y'],
  ['cardboard', 'editing in the Cardboard app (optional)', 'Cardboard › File › Install Agent Tools…'],
];
for (const [name, why, fix] of ext) { const p = findSkill(name); add('external', name, p, p ? `${why} · ${path.dirname(p)}` : why, fix); }

// ---- fix
if (FIX) {
  const run = (cwd, cmd, args) => { console.log(`$ (cd ${cwd} && ${cmd} ${args.join(' ')})`); return spawnSync(cmd, args, { cwd, stdio: 'inherit' }).status === 0; };
  if (!pwOK || !resolves(mr, '@clayzo/animation')) { run(mr, 'npm', ['install', '--no-audit', '--no-fund']); run(mr, 'npx', ['--yes', 'playwright', 'install', 'chromium']); }
  const uw = path.join(SKILLS, 'ui-walkthrough');
  if (fs.existsSync(uw) && !resolves(uw, 'playwright')) { run(uw, 'npm', ['install', '--no-audit', '--no-fund']); run(uw, 'npx', ['--yes', 'playwright', 'install', 'chromium']); }
  if (py.status !== 0) run(SKILLS, 'python3', ['-m', 'pip', 'install', '--user', '-q', '-r', path.join(mr, 'requirements.txt')]);
  console.log('\nRe-run without --fix to see what is still missing. External skills and paid services are never installed silently: run their fix lines yourself.');
  process.exit(0);
}

if (JSONOUT) { console.log(JSON.stringify(results, null, 2)); process.exit(0); }
let group = '';
for (const r of results) {
  if (r.group !== group) { group = r.group; console.log(`\n${group.toUpperCase()}`); }
  console.log(`  ${r.ok ? '✓' : '✗'} ${r.name.padEnd(28)} ${r.detail}`);
  if (!r.ok) console.log(`      fix: ${r.fix}`);
}
const core = results.filter((r) => r.group !== 'external' && !['yt-dlp', 'transcription', 'treg'].includes(r.name));
const ready = core.every((r) => r.ok);
console.log(`\n${ready ? 'Studio ready.' : 'Studio not ready: fix the ✗ lines above (or run doctor.mjs --fix).'} ${results.filter((r) => r.group === 'external' && !r.ok).length} optional external skill(s) missing; the studio routes around them.`);
process.exit(ready ? 0 : 1);
