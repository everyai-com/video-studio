// Clayzo shot "__SHOT__". Built per format by:  node scripts/clayzo.mjs build __SHOT__ [--all]
// Shown in the film with:  S.cz = C.clayzo(root, '__SHOT__')  inside a scene's build() (see reference/CLAYZO.md).
// Same beat grid, springs (K.track, baked from lib/motion.js) and :root tokens as the film. Transparent where nothing draws.
import { shot } from '../../scripts/clayzo-kit.mjs';

const K = await shot({ name: '__SHOT__', from: 'mid', to: 'end' });   // beats or marks, exactly like the scene it sits in
const { W, H, pick, track, token } = K;

K.font('display', 'display.woff2', 'Display', 600);                    // the film's own files in assets/fonts/

K.rect('field', { w: W, h: H, x: W / 2, y: H / 2, fill: token('--bg') });
K.ellipse('hero', {
  x: W / 2, y: H / 2, w: pick(560, 520, 620), h: pick(560, 520, 620), fill: token('--accent'),
  scale: track([['mid', { x: 0.001, y: 0.001 }], ['mid', { x: 1, y: 1 }, 'snappy']], { hit: true }),   // grow out of nothing, ON the beat
});
K.add('field', 'hero');
K.write();
