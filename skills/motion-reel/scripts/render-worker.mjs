// Frame core shared by render.mjs and its parallel workers: PNG decode, adaptive 180° motion blur, and the
// worker loop. One code path paints every frame, so --workers N writes the same frames as --workers 1.
//
// Why this is safe: the render contract makes every frame a pure function of t (window.seek), so frames can be
// painted out of order, in different browsers, and still be identical. `render.mjs --verify` proves it per film.
import zlib from 'node:zlib';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createRequire } from 'node:module';
import path from 'node:path';

// minimal PNG decoder (8-bit RGB/RGBA, non-interlaced) → packed RGB. Tight per-filter loops on typed arrays: Chrome's
// screenshots are RGB with the Up filter on every row, which this decodes ~8× faster than a per-byte generic loop.
// Same arithmetic as the PNG spec, so the output is byte-identical to any correct decoder.
export function decodePNG(buf) {
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; if (data[8] !== 8 || data[12] !== 0) throw new Error('unsupported PNG'); }
    else if (type === 'IDAT') idat.push(data); else if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : (() => { throw new Error('PNG colour type ' + ct); })();
  const raw = zlib.inflateSync(idat.length === 1 ? idat[0] : Buffer.concat(idat)), stride = w * bpp;
  const out = new Uint8Array(w * h * 3);
  const img = bpp === 3 ? out : new Uint8Array(w * h * 4);   // RGB unfilters straight into the output
  // Up filter, 4 bytes at a time: copy the row in, then a byte-wise add (mod 256, no carries between bytes) of the row
  // above via SWAR on 32-bit words. Needs 4-byte aligned rows (stride % 4 === 0, true for 1080p RGB and all RGBA).
  const img32 = stride % 4 === 0 ? new Uint32Array(img.buffer, img.byteOffset, img.length >> 2) : null, q = stride >> 2;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], s = y * (stride + 1) + 1, o = y * stride, u = o - stride;
    if (f === 0 || (f === 2 && y === 0)) img.set(raw.subarray(s, s + stride), o);
    else if (f === 2 && img32) {
      img.set(raw.subarray(s, s + stride), o);
      for (let k = o >> 2, j = u >> 2, e = k + q; k < e; k++, j++) {
        const a = img32[k], b = img32[j];
        img32[k] = (((a & 0x7f7f7f7f) + (b & 0x7f7f7f7f)) ^ ((a ^ b) & 0x80808080)) >>> 0;
      }
    }
    else if (f === 2) for (let x = 0; x < stride; x++) img[o + x] = (raw[s + x] + img[u + x]) & 255;
    else if (f === 1) {
      for (let x = 0; x < bpp; x++) img[o + x] = raw[s + x];
      for (let x = bpp; x < stride; x++) img[o + x] = (raw[s + x] + img[o + x - bpp]) & 255;
    } else if (f === 3) {
      for (let x = 0; x < stride; x++) {
        const a = x >= bpp ? img[o + x - bpp] : 0, b = y ? img[u + x] : 0;
        img[o + x] = (raw[s + x] + ((a + b) >> 1)) & 255;
      }
    } else if (f === 4) {
      for (let x = 0; x < stride; x++) {
        const a = x >= bpp ? img[o + x - bpp] : 0, b = y ? img[u + x] : 0, c = x >= bpp && y ? img[u + x - bpp] : 0;
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        img[o + x] = (raw[s + x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
    } else throw new Error('PNG filter ' + f);
  }
  if (bpp === 4) for (let i = 0, j = 0; i < img.length; i += 4, j += 3) { out[j] = img[i]; out[j + 1] = img[i + 1]; out[j + 2] = img[i + 2]; }
  return out;
}

// --disable-partial-raster: a dirty tile is re-rastered whole. With partial raster Chromium redraws only the invalidated
// rect, and anti-aliased edges just outside it (moving SVG paths, rounded caps) keep the previous frame's pixels.
export const BROWSER_ARGS = ['--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none', '--disable-gpu-vsync', '--disable-partial-raster'];

/** Open the film in a page of `browser`. Returns { page, png(t), secOf(mark), W, H, DUR, FPS, CUTS, BEATS }. */
export async function openFilmPage(browser, url, W, H, log = console.log) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log('[page]', m.text()); });
  page.on('pageerror', (e) => { log('[pageerror]', e.message); process.exitCode = 1; });
  await page.goto(url);
  await page.waitForFunction(() => window.READY, null, { timeout: 120000 });
  await page.evaluate(() => window.READY);
  const cdp = await page.context().newCDPSession(page);
  const info = await page.evaluate(() => ({ DUR: window.DURATION, FPS: window.FPS, CUTS: window.CUTS || [], BEATS: window.BEATS || {} }));
  const png = async (t) => {
    await page.evaluate((t) => window.seek(t), t);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
    return Buffer.from(data, 'base64');
  };
  const secOf = (m) => page.evaluate((m) => window.C.bt(m), m);
  return { page, png, secOf, W, H, ...info };
}

/**
 * Paint output frame i. Adaptive 180° motion blur: each frame is probed at two shutter points; the mean pixel
 * difference sets how many sub-frames to average (2 when static → 24 on the fastest moves). Sub-frames sit
 * symmetrically around the frame time and never straddle a hard cut (CUTS), so a cut is never double-exposed.
 * Frame 0 of a final is the poster (posterT), unblurred. Returns { rgb, sub, posterPng? }.
 */
export function frameRenderer(F, { fps, blur, a, posterT }) {
  const SHUTTER = 0.5, MIN_SUB = 2, MAX_SUB = 24;
  const clampCut = (tc, ts) => {
    for (const c of F.CUTS) {
      if (tc < c && ts >= c) return c - 1e-4;
      if (ts < c && tc >= c) return c;
    }
    return ts;
  };
  const at = (tc, u) => clampCut(tc, Math.max(0, Math.min(F.DUR - 1e-6, tc + (u - 0.5) * SHUTTER / fps)));
  const acc = new Uint16Array(F.W * F.H * 3);   // ≤ 24 sub-frames × 255 fits; integer sums, so rounding is unchanged
  return async (i) => {
    const tc = a + i / fps;
    if (i === 0 && posterT != null) { const posterPng = await F.png(posterT); return { rgb: decodePNG(posterPng), sub: 0, posterPng }; }
    if (!blur) return { rgb: decodePNG(await F.png(tc)), sub: 1 };
    const x = decodePNG(await F.png(at(tc, 0.25))), y = decodePNG(await F.png(at(tc, 0.75)));
    let d = 0; for (let q = 0; q < x.length; q += 97) d += Math.abs(x[q] - y[q]); d /= x.length / 97;
    const SUB = d < 0.35 ? MIN_SUB : Math.min(MAX_SUB, Math.max(4, Math.round(4 + d * 1.6)));
    const rgb = new Uint8Array(acc.length);
    if (SUB === 2) {   // round((x + y) / 2) === (x + y + 1) >> 1 for integers ≥ 0: the same bytes, without a float pass
      for (let q = 0; q < rgb.length; q++) rgb[q] = (x[q] + y[q] + 1) >> 1;
      return { rgb, sub: SUB };
    }
    acc.fill(0);
    for (let k = 0; k < SUB; k++) { const im = decodePNG(await F.png(at(tc, (k + 0.5) / SUB))); for (let q = 0; q < acc.length; q++) acc[q] += im[q]; }
    for (let q = 0; q < acc.length; q++) rgb[q] = Math.min(255, Math.round(acc[q] / SUB));
    return { rgb, sub: SUB };
  };
}

// ------------------------------------------------------------------ worker: claim frames from a shared queue
// shared Int32Array: [0] next frame to claim, [1] next frame the main thread will write (flow control).
if (!isMainThread && workerData?.renderWorker) {
  const { root, url, W, H, fps, blur, a, posterT, N, window: WIN, shared } = workerData;
  const q = new Int32Array(shared);
  const { chromium } = createRequire(path.join(root, 'package.json'))('playwright');
  const browser = await chromium.launch({ args: BROWSER_ARGS });
  const F = await openFilmPage(browser, url, W, H, (...m) => parentPort.postMessage({ log: m.join(' ') }));
  const paint = frameRenderer(F, { fps, blur, a, posterT });
  for (;;) {
    const i = Atomics.add(q, 0, 1);
    if (i >= N) break;
    // never run more than WIN frames ahead of the writer: bounded memory whatever the blur load
    while (i - Atomics.load(q, 1) > WIN) Atomics.wait(q, 1, Atomics.load(q, 1), 50);
    const { rgb, sub, posterPng } = await paint(i);
    parentPort.postMessage({ i, rgb, sub, posterPng }, [rgb.buffer]);
  }
  await browser.close();
  parentPort.postMessage({ done: true });
}
