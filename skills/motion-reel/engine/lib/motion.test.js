// node lib/motion.test.js
const M = require('./motion.js');
let failed = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failed++; };
const peak = (p) => { let m = 0; for (let t = 0; t < 3; t += 1e-4) m = Math.max(m, M.step(t, p)); return m; };

for (const p of Object.keys(M.PRESETS)) {
  console.log(`  ${p.padEnd(8)} overshoot ${((peak(p) - 1) * 100).toFixed(2)}%  settle(1%) ${M.settle(p).toFixed(3)}s`);
}
ok(M.step(0) === 0 && M.step(-1) === 0, 'step is 0 at and before release');
ok(peak('heavy') <= 1 + 1e-12, 'heavy never overshoots');
ok(peak('snappy') - 1 < 0.02 && peak('default') - 1 < 0.01, 'UI presets overshoot < 2%');
ok(peak('playful') - 1 > 0.1, 'playful overshoot is visible');

const keys = [[0, 0], [0.1, 100], [0.2, -50]];
const f = (t) => M.track(t, keys);
const v = (t) => (f(t + 1e-5) - f(t - 1e-5)) / 2e-5;
ok(Math.abs(f(0.2 - 1e-6) - f(0.2 + 1e-6)) < 1e-2, 'track is continuous across a new key');
ok(Math.abs(v(0.2 + 1e-5) - v(0.2 - 1e-5)) < 5, 'track keeps velocity through a new key (no restart)');
ok(Math.abs(f(5) + 50) < 1e-6, 'track settles on last target');

for (const [name, st] of [['right', [[0, 0, 100], [0.1, 500, 600]]], ['left', [[0, 500, 600], [0.1, 0, 100]]]]) {
  let maxS = 0;
  for (let t = 0.1; t < 1; t += 0.001) maxS = Math.max(maxS, M.indicator(t, st).size);
  ok(maxS > 150, `indicator stretches moving ${name} (peak ${maxS.toFixed(0)} vs 100)`);
  ok(Math.abs(M.indicator(5, st).size - 100) < 1e-6, `indicator settles back after moving ${name}`);
}

ok(M.swapAlpha(1.0, 1, 2) === 0 && M.swapAlpha(1.05, 1, 2) === 0, 'swapAlpha waits past morph start');
ok(M.swapAlpha(1.5, 1, 2) > 0.99, 'swapAlpha fully in mid-hold');
ok(M.swapAlpha(2, 1, 2) < 0.005, 'swapAlpha gone by next morph');
ok(M.loopT(4, 4) === 0 && M.loopT(4 - 1 / 120, 4, 60) === 0 && M.loopT(-1, 4) === 3 && M.loopT(1, 4) === 1,
  'loopT pins last frame to first');

const lk = [[0, 0], [1, 300, 'snappy'], [2.5, -120], [3.92, 0]], LD = 4;
const lf = (t) => M.loopTrack(t, lk, LD), lv = (t) => (lf(t + 1e-5) - lf(t - 1e-5)) / 2e-5;
ok(Math.abs(lf(LD) - lf(0)) < 1e-6, 'loopTrack: last value equals first');
ok(Math.abs(lv(LD - 1e-4) - lv(1e-4)) < 2 && Math.abs(lv(1e-4)) > 50, `loopTrack: velocity carries through the seam (${lv(1e-4).toFixed(0)}/s)`);
ok(Math.abs(lf(2.4) - M.track(2.4, lk)) < 1e-3, 'loopTrack equals track once the previous cycle has settled');

// kick: a spring released at its target with a velocity
const D = (f, t, h = 1e-6) => (f(t + h) - f(t - h)) / (2 * h);
const OVER = { response: 0.4, damping: 1.5 };   // a custom overdamped spring, to cover kick's third branch
for (const p of [...Object.keys(M.PRESETS), OVER]) {
  const name = typeof p === 'string' ? p : 'overdamped';
  const v0 = -3000, k = (tau) => M.kick(tau, v0, p);
  ok(k(0) === 0 && k(-1) === 0 && Math.abs(k(1e-7) / 1e-7 - v0) < 1e-3 * Math.abs(v0), `kick ${name}: 0 at release, leaving at v0`);
  ok(Math.abs(k(6)) < 1e-3 && Math.abs(D(k, 6)) < 1e-2, `kick ${name}: settles back to 0`);
  let bad = 0;
  for (const tau of [-1, 0, 1e-9, 0.01, 0.1, 1, 10, 100, 1e4]) for (const v of [-5000, 0, 1e-9, 5000]) {
    const keys = [[0, 0], [0.5, 100, p, v], [0.8, 40, p]];
    for (const x of [M.kick(tau, v, p), M.track(tau, keys), M.trackV(tau, keys), M.loopTrack(tau, keys, 4)]) if (!Number.isFinite(x)) bad++;
  }
  ok(bad === 0, `kick ${name}: no NaN or Infinity, τ up to 1e4`);
  const keys = [[0, 0], [0.2, 300, p], [0.45, -80, p, 2500]];
  let err = 0;
  for (let t = 0.21; t < 2; t += 0.0137) if (Math.abs(t - 0.45) > 1e-3) err = Math.max(err, Math.abs(M.trackV(t, keys) - D((x) => M.track(x, keys), t)));
  ok(err < 0.05, `trackV ${name} = d/dt track (max error ${err.toExponential(1)})`);
}

// hand-off: a linear push at u px/s handed to a spring retarget. With v0 = u it is C1 at the change.
const tc = 1, u = 900, P = 'default';
const hand = (v0) => (t) => (t < tc ? u * t : M.track(t, [[0, u * tc], [tc, 1400, P, v0]]));
const h1 = hand(u), h0 = hand(undefined), e = 1e-7;   // one-sided steps: the retarget accelerates hard at the change
ok(Math.abs(h1(tc - 1e-9) - h1(tc + 1e-9)) < 1e-4, 'hand-off retarget: position continuous');
ok(Math.abs((h1(tc) - h1(tc - e)) / e - (h1(tc + e) - h1(tc)) / e) < 2, `hand-off retarget with v0 = u: velocity continuous (${((h1(tc + e) - h1(tc)) / e).toFixed(0)} vs ${u}/s)`);
ok(Math.abs((h0(tc + e) - h0(tc)) / e) < 2, 'hand-off retarget without v0 stops dead (what kick fixes)');
ok(Math.abs(h1(10) - 1400) < 1e-6, 'hand-off retarget settles on its target');

// M1 cut-the-curve: exit released at rest toward off-frame D, cut at τ = 1/ω; entry kicked with the cut speed
{
  const P = 'heavy', w = M.omega(P), cut = 2, Dx = -1500;
  const OUT = [[0, 0], [cut - 1 / w, Dx, P]];
  const vc = M.trackV(cut, OUT);
  const IN = [[0, -vc / w], [cut, 0, P, vc]];
  const vOut = D((x) => M.track(x, OUT), cut - 1e-6, 1e-7), vIn = D((x) => M.track(x, IN), cut + 1e-6, 1e-7);
  ok(Math.abs(vc / (Dx * w) - Math.exp(-1)) < 1e-12, `M1: cut speed is the exit's peak, 0.368·D·ω (${vc.toFixed(0)}/s)`);
  ok(Math.abs(vIn - vOut) < 1e-3 * Math.abs(vc) && Math.abs(M.trackV(cut, IN) - vc) < 1e-9, 'M1: the entry leaves the cut at the exit speed');
  let worst = 0;
  for (let tau = 0; tau < 2; tau += 0.01) worst = Math.max(worst, Math.abs(M.track(cut + tau, IN) - (-vc / w) * Math.exp(-w * tau)));
  ok(worst < 1e-9, 'M1: heavy entry with X0 = v/ω is the pure exponential X0·e^(−ωτ) (no overshoot)');
}

// loopTrack carries a kick through the seam too
{
  const lk = [[0, 0], [0.5, 200, 'default', -1500], [2.2, 0, 'snappy']], LD = 4;
  const lf = (t) => M.loopTrack(t, lk, LD);
  ok(Math.abs(lf(LD) - lf(0)) < 1e-6 && Math.abs(D(lf, LD - 1e-3) - D(lf, 1e-3)) < 2, 'loopTrack with a kick: seam continuous, position AND velocity');
  ok(Math.abs(lf(1.2) - M.track(1.2, lk)) < 1e-6, 'loopTrack with a kick equals track once the previous cycle has settled');
}

process.exitCode = failed ? 1 : 0;
