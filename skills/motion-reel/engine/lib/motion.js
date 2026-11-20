// Closed-form springs. Every function is a pure function of time (seconds):
// no integration, no state, so any frame can be painted in any order.
//
// A spring is a damped harmonic oscillator released at rest toward a new target.
// Its unit step response s(τ) goes 0 → 1; s(τ ≤ 0) = 0. A kick is the same spring released AT its
// target with a velocity: it starts moving and settles back to 0, so cuts can carry speed.
//
// Loads as a classic <script> (window.Motion) or via require().
(function (root, factory) {
  const M = factory();
  if (typeof module === 'object' && module.exports) module.exports = M;
  else root.Motion = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // response: seconds for one undamped period (SwiftUI-style); damping: ratio ζ.
  // Overshoot of a step = exp(-πζ / √(1-ζ²)) for ζ < 1.
  const PRESETS = {
    snappy:  { response: 0.22, damping: 0.8 },   // ~1.5% overshoot · buttons, toggles, leading edges
    default: { response: 0.4,  damping: 0.86 },  // ~0.5% overshoot · cards, containers, camera
    heavy:   { response: 0.5,  damping: 1.0 },   // none (critical)  · big type, logo lockups
    playful: { response: 0.5,  damping: 0.45 },  // ~20% overshoot   · mascots only
  };

  function resolve(p) {
    if (p == null) return PRESETS.default;
    if (typeof p === 'string') {
      const r = PRESETS[p];
      if (!r) throw new Error(`motion: unknown preset "${p}"`);
      return r;
    }
    return p;
  }

  /** Unit step response of a spring released τ seconds ago. 0 for τ ≤ 0. */
  function step(tau, preset) {
    if (!(tau > 0)) return 0;
    const { response, damping: z } = resolve(preset);
    const w = (2 * Math.PI) / response;
    if (z < 1) {
      const wd = w * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w * tau) * (Math.cos(wd * tau) + ((z * w) / wd) * Math.sin(wd * tau));
    }
    if (z === 1) return 1 - Math.exp(-w * tau) * (1 + w * tau);
    // overdamped: e^(−ζωτ)·(cosh + ζω/ω_d·sinh) as two decaying exponentials, so a late τ can't reach Infinity·0
    const wd = w * Math.sqrt(z * z - 1), r = (z * w) / wd;
    return 1 - ((1 + r) * Math.exp((wd - z * w) * tau) + (1 - r) * Math.exp(-(wd + z * w) * tau)) / 2;
  }

  // ζ, ω = 2π/response (rad/s) and ω_d = ω·√|1 − ζ²|, exactly as step() computes them
  function freq(preset) {
    const { response, damping: z } = resolve(preset);
    const w = (2 * Math.PI) / response;
    return { z, w, wd: w * Math.sqrt(Math.abs(1 - z * z)) };
  }
  /** ω (rad/s) of a preset. A spring released at rest with ζ = 1 is fastest at τ = 1/ω. */
  const omega = (preset) => freq(preset).w;

  /**
   * Displacement of a spring released AT its target with initial velocity v0 (units/s), τ seconds ago.
   * 0 for τ ≤ 0; it leaves at v0, swings out and settles back to 0. Superpose it on step() springs to start a
   * move already moving (the entry side of a cut). Also d/dτ step(τ) = ω²·kick(τ, 1).
   */
  function kick(tau, v0, preset) {
    if (!(tau > 0) || !v0) return 0;
    const { z, w, wd } = freq(preset);
    if (z < 1) return (v0 * Math.exp(-z * w * tau) * Math.sin(wd * tau)) / wd;
    if (z === 1) return v0 * tau * Math.exp(-w * tau);
    // overdamped: the sinh as two decaying exponentials, so a late τ can't reach Infinity·0
    return (v0 * (Math.exp((wd - z * w) * tau) - Math.exp(-(wd + z * w) * tau))) / (2 * wd);
  }

  // velocity of kick(τ, v0): v0 at τ = 0 (the speed it leaves with), 0 before
  function kickV(tau, v0, preset) {
    if (!(tau >= 0) || !v0) return 0;
    const { z, w, wd } = freq(preset);
    if (z < 1) return v0 * Math.exp(-z * w * tau) * (Math.cos(wd * tau) - ((z * w) / wd) * Math.sin(wd * tau));
    if (z === 1) return v0 * Math.exp(-w * tau) * (1 - w * tau);
    const a = z * w - wd, c = z * w + wd;
    return (v0 * (c * Math.exp(-c * tau) - a * Math.exp(-a * tau))) / (2 * wd);
  }

  // velocity of step(τ)
  const stepV = (tau, preset) => { const w = omega(preset); return w * w * kick(tau, 1, preset); };

  /** Seconds until the response stays within eps of its target for good. */
  const settleCache = new Map();
  function settle(preset, eps = 0.01) {
    const p = resolve(preset);
    const key = `${p.response}/${p.damping}/${eps}`;
    if (settleCache.has(key)) return settleCache.get(key);
    let last = 0;
    for (let tau = 0; tau < 20 * p.response; tau += 0.001) {
      if (Math.abs(1 - step(tau, p)) >= eps) last = tau;
    }
    settleCache.set(key, last);
    return last;
  }

  /** One spring from `from` to `to`, released at t0. */
  function spring(t, t0, from, to, preset) {
    return from + (to - from) * step(t - t0, preset);
  }

  /**
   * A value with several targets: the sum of one spring per change, each released at
   * its own time. Springs are never restarted, so a new target mid-flight keeps the
   * velocity of the ones still settling (superposition of a linear system).
   *
   * keys: [[t, value, preset?, v0?], ...] sorted by t. The first key is the initial value
   * (its time is ignored). preset per key overrides the default. v0 (units/s) is a velocity added at
   * that key, superposed as a kick() on the same preset: the value leaves the key already moving. Use it
   * for the entry side of a cut, or a hand-off from motion this track doesn't hold; an ordinary
   * retarget needs none, since the springs still settling already carry their speed.
   */
  function track(t, keys, preset) {
    let v = keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [ti, vi, pi, v0] = keys[i];
      if (t <= ti) break;           // keys are sorted: nothing later has started
      v += (vi - keys[i - 1][1]) * step(t - ti, pi || preset) + kick(t - ti, v0, pi || preset);
    }
    return v;
  }

  /**
   * Velocity (units/s) of track(t, keys) in closed form. At a key's own time it is the velocity just
   * after the change, so trackV at a cut reads the speed the entry leaves with.
   */
  function trackV(t, keys, preset) {
    let v = 0;
    for (let i = 1; i < keys.length; i++) {
      const [ti, vi, pi, v0] = keys[i];
      if (t < ti) break;
      v += (vi - keys[i - 1][1]) * stepV(t - ti, pi || preset) + kickV(t - ti, v0, pi || preset);
    }
    return v;
  }

  /**
   * A bar/underline/selection moving between stops. Each move is split per edge: the
   * edge travelling in the direction of motion (leading) rides a stiffer spring than
   * the one behind it (trailing), so the indicator stretches mid-move and settles back.
   *
   * stops: [[t, start, end], ...] sorted by t; first stop is the initial state.
   * returns { start, end, size, center }
   */
  function indicator(t, stops, opts = {}) {
    const lead = opts.lead || 'snappy', trail = opts.trail || 'default';
    let s = stops[0][1], e = stops[0][2];
    for (let i = 1; i < stops.length; i++) {
      const [ti, si, ei] = stops[i];
      if (t <= ti) break;
      const ps = stops[i - 1][1], pe = stops[i - 1][2];
      const ds = si - ps, de = ei - pe, dc = ds + de;
      // leading edge = the front one in the direction of travel; pure grow/shrink: both lead
      const sLead = dc <= 0;
      const eLead = dc >= 0;
      s += ds * step(t - ti, sLead ? lead : trail);
      e += de * step(t - ti, eLead ? lead : trail);
    }
    return { start: s, end: e, size: e - s, center: (s + e) / 2 };
  }

  /**
   * Alpha for text living inside a morphing box. It enters `delay` after the morph
   * starting at tIn, and has fully left by tOut (when the next morph starts), so the
   * text is never visible while its container changes shape underneath it.
   */
  function swapAlpha(t, tIn, tOut = Infinity, opts = {}) {
    const preset = opts.preset || 'snappy';
    const delay = opts.delay == null ? 0.06 : opts.delay;
    const lead = opts.lead == null ? settle(preset, 0.005) : opts.lead;
    const a = step(t - (tIn + delay), preset) - step(t - (tOut - lead), preset);
    return Math.min(1, Math.max(0, a));
  }

  /**
   * Time inside a loop of length dur. t = dur (and anything within half a frame of it)
   * pins to 0, so the last frame of a rendered loop is the first frame.
   */
  function loopT(t, dur, fps) {
    let u = t % dur;
    if (u < 0) u += dur;
    const snap = fps ? 0.5 / fps : 1e-9;
    if (dur - u <= snap) u = 0;
    return u;
  }

  /**
   * track() for a film that loops: the keys must end on the value they start on, and the
   * springs released near the end keep settling into the next cycle, so frame 0 carries
   * the velocity of the last frame. value(dur) = value(0) and v'(dur) = v'(0) exactly,
   * as long as dur is longer than the slowest spring's settle time.
   */
  function loopTrack(t, keys, dur, preset) {
    let v = keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [ti, vi, pi, v0] = keys[i], dv = vi - keys[i - 1][1], p = pi || preset;
      v += dv * step(t - ti, p) + dv * step(t + dur - ti, p) + kick(t - ti, v0, p) + kick(t + dur - ti, v0, p);
    }
    return v - (keys[keys.length - 1][1] - keys[0][1]);   // the previous cycle's springs sum to (last - first); kicks to 0
  }

  return { PRESETS, step, settle, spring, omega, kick, track, trackV, loopTrack, indicator, swapAlpha, loopT };
});
