#!/usr/bin/env node
// Package a production for every platform: the right master per platform (copied, never re-encoded), QC against that
// platform's rules, the poster, the SRT sidecar, the share copy, and a manifest.
//
//   node deliver.mjs <production-dir> [--platforms youtube,shorts,reels,tiktok,linkedin,x] [--masters finish]
//
// Masters are found as <masters>/master_<fmt>*.mp4 (variants keep their suffix: master_9x16_v2-hook-number.mp4).
// A platform whose format has no master is reported, not faked: a 9:16 is re-cut and re-framed, never letterboxed.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { args, probe } from '../lib/ff.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const a = args();
const dir = path.resolve(a._[0] || '.');
const studio = fs.existsSync(path.join(dir, 'studio.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'studio.json'), 'utf8')) : {};
const platforms = (a.platforms || studio.platforms?.join(',') || 'youtube,shorts,reels,tiktok,linkedin,x').split(',').filter(Boolean);
const mdir = path.resolve(dir, a.masters || 'finish');
const WANT = { youtube: ['16x9'], shorts: ['9x16'], reels: ['9x16'], tiktok: ['9x16'], linkedin: ['1x1', '4x5', '16x9'], x: ['16x9', '1x1'], facebook: ['4x5', '9x16', '1x1'], web: ['16x9'] };
const masters = fs.existsSync(mdir) ? fs.readdirSync(mdir).filter((f) => /^master_.*\.mp4$/.test(f)) : [];
if (!masters.length) { console.error(`no masters in ${mdir} (assemble.mjs writes finish/master_<fmt>.mp4)`); process.exit(1); }
const fmtOf = (f) => (/master_(\d+x\d+)/.exec(f) || [])[1];
const slug = (studio.title || path.basename(dir)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const srt = ['finish/words.srt', 'finish/captions.srt'].map((p) => path.join(dir, p)).find((p) => fs.existsSync(p));
const manifest = { title: studio.title || slug, created: new Date().toISOString(), deliveries: [], missing: [] };

for (const pf of platforms) {
  const want = WANT[pf] || ['16x9'];
  const pick = want.map((w) => masters.filter((m) => fmtOf(m) === w)).find((l) => l.length) || [];
  if (!pick.length) { manifest.missing.push({ platform: pf, needs: want }); console.log(`  ✗ ${pf.padEnd(9)} needs a ${want.join(' or ')} master (re-cut it; never letterbox)`); continue; }
  const pdir = path.join(dir, 'delivery', pf);
  fs.mkdirSync(pdir, { recursive: true });
  for (const m of pick) {
    const suffix = m.replace(/^master_\d+x\d+/, '').replace(/\.mp4$/, '');
    const name = `${slug}_${pf}${suffix}.mp4`;
    fs.copyFileSync(path.join(mdir, m), path.join(pdir, name));
    const poster = path.join(mdir, m.replace(/\.mp4$/, '_poster.jpg'));
    if (fs.existsSync(poster)) fs.copyFileSync(poster, path.join(pdir, name.replace(/\.mp4$/, '_poster.jpg')));
    if (srt && ['youtube', 'linkedin', 'x', 'facebook'].includes(pf)) fs.copyFileSync(srt, path.join(pdir, name.replace(/\.mp4$/, '.srt')));
    const qc = spawnSync(process.execPath, [path.join(here, 'qc.mjs'), path.join(pdir, name), '--fmt', fmtOf(m), '--platform', pf, '--json'], { encoding: 'utf8' });
    const r = JSON.parse(qc.stdout.slice(qc.stdout.indexOf('{')));
    fs.rmSync(path.join(pdir, name.replace(/\.mp4$/, '.qc.json')), { force: true });
    const p = probe(path.join(pdir, name));
    manifest.deliveries.push({ platform: pf, file: path.relative(dir, path.join(pdir, name)), fmt: fmtOf(m), duration: +p.duration.toFixed(2), pass: r.pass, checks: r.checks, loudness: r.loudness?.I });
    console.log(`  ${r.pass ? '✓' : '✗'} ${pf.padEnd(9)} ${path.relative(dir, path.join(pdir, name))}  ${p.duration.toFixed(1)} s${r.checks.length ? '  ' + r.checks.map((c) => `${c.level} ${c.id}`).join(', ') : ''}`);
  }
}
const share = path.join(dir, 'delivery/share-copy.txt');
if (!fs.existsSync(share)) console.log('  ! delivery/share-copy.txt missing: write 1–3 postable sentences in the film\'s voice');
fs.writeFileSync(path.join(dir, 'delivery/manifest.json'), JSON.stringify(manifest, null, 2));
const ok = manifest.deliveries.every((d) => d.pass) && !manifest.missing.length;
console.log(`${ok ? '✓' : '✗'} delivery/manifest.json  ${manifest.deliveries.length} file(s), ${manifest.missing.length} platform(s) missing a master`);
process.exit(ok ? 0 : 1);
