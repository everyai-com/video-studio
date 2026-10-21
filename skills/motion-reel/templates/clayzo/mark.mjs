// Clayzo shot "__SHOT__": logo ending, "one object" mode. The real mark (assets/brand/logo.svg) draws on as one stroke,
// an accent flood with a front pours out of the mark and inverts the frame, the filled mark locks in on the beat, the
// wordmark rises through a mask, and a slow push keeps the end card alive. No caption, no tagline, no glow.
//   node scripts/clayzo.mjs build __SHOT__ --all && node scripts/clayzo.mjs sheet __SHOT__     then LOOK at the sheet
// SFX to declare in timeline.json: a soft tick when the stroke starts, the thump on FLOOD, a pop on WORD.
import fs from 'node:fs';
import path from 'node:path';
import { shot } from '../../scripts/clayzo-kit.mjs';

const K = await shot({ name: '__SHOT__', from: 'end', to: 'done' });
const { W, H, pick, track, token, after } = K;
const DRAW = after('end', 0), FLOOD = after('end', 1), LOCK = after('end', 1.5), WORD = after('end', 2), PUSH = after('end', 2.5);

const BG = token('--bg'), INK = token('--ink'), ACCENT = token('--accent');
const NAME = (K.TL.brand && K.TL.brand.name) || K.TL.title.split(/\s[—-]\s/)[0];
K.font('display', 'display.woff2', 'Display', 600);

// the mark: a third of the short edge or more (scale before anything moves)
const logo = fs.existsSync(path.join(process.cwd(), 'assets/brand/logo.svg')) ? K.svg('brand/logo.svg') : null;
const SIDE = Math.min(W, H), MARK = pick(0.36, 0.40, 0.46) * SIDE;
// lockup: mark over wordmark, gap 0.12 × mark, the pair optically centred (a touch above the middle)
const SIZE = Math.min(0.42 * MARK, pick(0.11, 0.12, 0.17) * W), GAP = 0.12 * MARK;
const CX = W / 2, CY = H / 2 - (GAP + SIZE) / 2 - 0.03 * H;
const vb = logo ? logo.viewBox : { x: 0, y: 0, width: 100, height: 100 };
const k = MARK / Math.max(vb.width, vb.height);
const markXf = { x: CX, y: CY, anchor: { x: vb.x + vb.width / 2, y: vb.y + vb.height / 2 } };

K.rect('field', { w: W, h: H, x: W / 2, y: H / 2, fill: BG });

const strokes = [], fills = [];
(logo ? logo.paths : ['M10 50 A40 40 0 1 1 90 50 A40 40 0 1 1 10 50 Z']).forEach((d, i) => {
  strokes.push(K.path(`stroke${i}`, { d, viewBox: vb, fillRule: logo?.fillRule, ...markXf, scale: { x: k, y: k }, out: LOCK,
    stroke: INK, strokeWidth: (0.014 * MARK) / k,
    trim: { end: track([[DRAW, 0.002], [DRAW, 1, { response: 0.9, damping: 1 }]]) } }));
  fills.push(K.path(`fill${i}`, { d, viewBox: vb, fillRule: logo?.fillRule, ...markXf, fill: BG, in: LOCK,
    // locks in at 1.04 and settles to size: commit, not fade
    scale: track([[LOCK, { x: 1.04 * k, y: 1.04 * k }], [LOCK, { x: k, y: k }, 'heavy']]) }));
});

// accent flood: a circle clip grows from the mark centre until it clears the farthest corner, then the frame is accent
const REACH = 2.04 * Math.hypot(Math.max(CX, W - CX), Math.max(CY, H - CY));
K.ellipse('floodClip', { x: CX, y: CY, size: track([[FLOOD, { width: 0, height: 0 }], [FLOOD, { width: REACH, height: REACH }, 'snappy']], { hit: true }), fill: '#ffffff' });
K.rect('floodField', { w: W, h: H, x: W / 2, y: H / 2, fill: ACCENT });
K.group('flood', ['floodField'], { clip: 'floodClip' });

// wordmark: rises through a mask on the beat
const WY = CY + MARK / 2 + GAP - 0.1 * SIZE;   // text box top: the face's ascender padding is ~0.1 × size
K.text('word', { text: NAME, font: 'display', size: SIZE, color: BG, align: 'center', boxW: W,
  pos: track([[WORD, { x: 0, y: WY + 1.5 * SIZE }], [WORD, { x: 0, y: WY }, 'heavy']], { hit: true }) });
K.rect('wordClip', { w: W, h: SIZE * 1.5, x: W / 2, y: WY + SIZE * 0.72, fill: '#ffffff' });
K.group('wordMask', ['word'], { clip: 'wordClip' });

// everything that stays sits in one rig with a slow push (end card never static)
K.group('rig', [...fills, 'wordMask'], { x: CX, y: CY, anchor: { x: CX, y: CY },
  scale: track([[PUSH, { x: 1, y: 1 }], [PUSH, { x: 1.035, y: 1.035 }, { response: 7, damping: 1 }]]) });

K.add('field', ...strokes, 'flood', 'rig');
K.write();
