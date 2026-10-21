// Find Playwright wherever the studio installed it: this project, this skill, or a sibling
// department (motion-reel ships it). Prints the fix when none is found.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const roots = [
  process.cwd(),
  path.resolve(here, '..'),
  path.resolve(here, '../../motion-reel'),
  path.resolve(here, '../../screen-demo'),
  path.resolve(here, '../../video-finish'),
];

export async function chromium() {
  for (const r of roots) {
    try {
      const req = createRequire(path.join(r, 'noop.js'));
      const m = await import(req.resolve('playwright'));
      return m.chromium || m.default.chromium;
    } catch {}
  }
  console.error('playwright not found. Run: node <video-studio>/scripts/doctor.mjs --fix  (or npm i -D playwright && npx playwright install chromium)');
  process.exit(2);
}
