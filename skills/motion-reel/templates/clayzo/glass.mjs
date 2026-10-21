// Clayzo shot "__SHOT__": real product UI under a glass lens ("product surface" mode). The captured screenshot is the
// structure the glass refracts (glass over a flat fill is a grey slab). The lens lands on feature A, then retargets to
// feature B mid-flight (springs keep velocity), and a rim stroke makes it read as an object. No glow, no blur haze.
//   node scripts/clayzo.mjs build __SHOT__ --all && node scripts/clayzo.mjs sheet __SHOT__     then LOOK at the sheet
// Glass is a runtime shader: export draws it on the GPU (fast) when Chrome/Chromium is installed, else it is slow on CPU.
import fs from 'node:fs';
import path from 'node:path';
import { shot } from '../../scripts/clayzo-kit.mjs';

const K = await shot({ name: '__SHOT__', from: 'mid', to: 'build' });
const { W, H, pick, track, token, after } = K;
const IN = after('mid', 0), A = after('mid', 1), B = after('mid', 3);

// the screenshot: set SHOT to the capture you want (assets/site/*.png from capture.mjs)
const site = path.join(process.cwd(), 'assets/site');
const SHOT = fs.existsSync(site) ? 'site/' + fs.readdirSync(site).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort()[0] : null;
if (!SHOT) throw new Error('no screenshot in assets/site/: run capture.mjs first, or set SHOT');

const CW = pick(0.80, 0.86, 0.90) * W, CH = pick(0.80, 0.70, 0.62) * H, CX = W / 2, CY = H / 2;
K.rect('field', { w: W, h: H, x: W / 2, y: H / 2, fill: token('--bg') });
// the card rises in on the beat, then a micro push keeps it alive
K.image('ui', { file: SHOT, w: CW, h: CH, fit: 'cover',
  pos: track([[IN, { x: CX, y: CY + 0.6 * H }], [IN, { x: CX, y: CY }, 'default']]),   // no hit lead: this is the shot's first frame
  scale: track([[IN, { x: 1, y: 1 }], [A, { x: 1.04, y: 1.04 }, { response: 6, damping: 1 }]]) });
K.rect('uiClip', { w: CW, h: CH, x: CX, y: CY, radius: 28, fill: '#ffffff' });
K.group('card', ['ui'], { clip: 'uiClip' });

// the lens: feature A and B as fractions of the card (edit to the real features, measured on the screenshot)
const fa = { x: 0.30, y: 0.38, w: 0.34, h: 0.22 }, fb = { x: 0.68, y: 0.62, w: 0.40, h: 0.18 };
const P = (f) => ({ x: CX - CW / 2 + f.x * CW, y: CY - CH / 2 + f.y * CH });
const S = (f) => ({ width: f.w * CW, height: f.h * CH });
const pos = track([[A, P(fa)], [B, P(fb), 'default']]);
const size = track([[A, { width: 0, height: 0 }], [A, S(fa), 'snappy'], [B, S(fb), 'default']], { hit: true });
K.rect('lensMask', { pos, size, radius: 26, fill: '#ffffff', in: A });   // solid white, alpha 1: the silhouette only
K.effect('lens', 'glass', 'lensMask', {
  blurRadius: 4, tint: '#ffffff1f', refraction: true, refractionStrength: 12, chromatic: 0.02,
  fresnel: 0.45, roughness: 0.06, ior: 1.52, thickness: 18, specular: 0.6,
}, { in: A });
// spotlight: the rest of the card dims while the lens is up, so the feature is the brightest thing on screen
K.rect('scrim', { w: CW, h: CH, x: CX, y: CY, fill: token('--bg'), fillOpacity: track([[A, 0], [A, 0.55, 'default']]), in: A });
K.rect('lensHole', { pos, size, radius: 26, fill: '#ffffff', in: A });
K.matte('spot', 'scrim', 'lensHole', 'alpha-inverted', { in: A });
K.rect('lensRim', { pos, size, radius: 26, stroke: token('--accent'), strokeWidth: 3, in: A });

K.add('field', 'card', 'spot', 'lens', 'lensRim');   // glass comes AFTER what it refracts; masks and matte sources are NOT listed
K.write();
