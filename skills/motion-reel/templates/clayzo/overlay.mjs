// Clayzo shot "__SHOT__": a transparent callout drawn OVER the film (the film shows through everywhere else). A ring
// draws on around a point of the real UI, a pill grows out of the ring, its label enters after the pill starts and
// leaves before it collapses (swapAlpha rule), then the pill collapses back into the ring and the ring trims away.
// Place it with C.clayzo() ABOVE the UI it points at; keep the point in sync with the UI's position in film.js.
import { shot } from '../../scripts/clayzo-kit.mjs';

const K = await shot({ name: '__SHOT__', from: 'mid_a', to: 'mid_c' });
const { W, H, pick, track, token, after } = K;
const IN = after('mid_a', 0.5), GROW = after('mid_a', 1), OUT = after('mid_c', -1), GONE = after('mid_c', -0.5);   // IN > shot start: room for the hit lead
K.font('ui', 'ui.woff2', 'UI', 500);

const X = pick(0.62, 0.6, 0.55) * W, Y = pick(0.42, 0.45, 0.4) * H, R = pick(46, 44, 40);   // the point on the UI
const LABEL = 'Live in one click', SIZE = pick(34, 32, 30), PADX = 28, PW = LABEL.length * SIZE * 0.55 + 2 * PADX, PH = SIZE * 1.9;
const ACCENT = token('--accent'), CARD = token('--card'), INK = token('--ink');

K.arc('ring', { x: X, y: Y, radius: R, start: -90, stroke: ACCENT, strokeWidth: 5, in: IN, out: GONE,
  end: track([[IN, -89.9], [IN, 270, 'default'], [OUT, -89.9, 'snappy']], { hit: true }) });
// the pill grows out of the ring's right edge (anchor on its left edge so it opens one way)
K.rect('pill', { x: X + R + 18, y: Y, w: PW, h: PH, anchor: { x: -PW / 2, y: 0 }, radius: PH / 2, fill: CARD, in: GROW, out: GONE,
  scale: track([[GROW, { x: 0.001, y: 1 }], [GROW, { x: 1, y: 1 }, 'snappy'], [OUT, { x: 0.001, y: 1 }, 'snappy']], { hit: true }) });
K.text('label', { text: LABEL, font: 'ui', size: SIZE, color: INK, x: X + R + 18 + PADX, y: Y - SIZE * 0.62,
  in: after('mid_a', 1.12), out: after('mid_c', -1.1) });
K.add('ring', 'pill', 'label');
K.write();
