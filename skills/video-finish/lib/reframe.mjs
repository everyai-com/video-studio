// Spring-smoothed focus tracks for reframing (16:9 → 9:16 and friends).
// keys: [[t, focus], ...] with focus 0..1 across the spare width (0 = left edge, 1 = right edge).
// Each change is its own spring released at its key time (Motion.track): never restarted, so a new
// target mid-move keeps the camera's velocity. Output: an ffmpeg sendcmd script for crop x (or y).
import { createRequire } from 'node:module';
const Motion = createRequire(import.meta.url)('./motion.js');

export function focusAt(keys, t, preset = 'default') {
  const k = keys.map(([kt, v, p]) => [kt, v, p]);
  return Motion.track(t, k, preset);
}

export function focusCommands(keys, { dur, fps, span, axis = 'x', preset = 'default' }) {
  const lines = [];
  const n = Math.round(dur * fps);
  let last = null;
  for (let f = 0; f < n; f++) {
    const t = f / fps;
    const v = Math.round(Math.min(1, Math.max(0, focusAt(keys, t, preset))) * span);
    if (v !== last) { lines.push(`${t.toFixed(4)} crop ${axis} ${v};`); last = v; }
  }
  if (!lines.length || !lines[0].startsWith('0.0000')) lines.unshift(`0.0000 crop ${axis} ${Math.round(keys[0][1] * span)};`);
  return lines.join('\n') + '\n';
}
