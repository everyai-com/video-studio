// Bridge to the HyperFrames media-use skill: HeyGen's catalog of 10k+ music tracks and its sound effects, on the
// person's free HyperFrames sign-in (`npx hyperframes auth login`, credentials in ~/.hyperframes). We import the
// skill's own client so auth, refresh and host gateways behave exactly as they do in HyperFrames.
//   import { hf } from './lib/hf.mjs';  const h = await hf();  h.signedIn, await h.search('dark pulse 120 bpm', 'music', 20)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOTS = [process.env.MEDIA_USE_DIR, path.join(os.homedir(), '.claude/skills/media-use'), path.join(os.homedir(), '.agents/skills/media-use')].filter(Boolean);
export const mediaUseDir = () => ROOTS.find((r) => fs.existsSync(path.join(r, 'audio/scripts/lib/heygen.mjs'))) || null;

let cached;
export async function hf() {
  if (cached) return cached;
  const dir = mediaUseDir();
  const out = { installed: !!dir, signedIn: false, why: '', dir, bundledSfx: dir ? path.join(dir, 'audio/assets/sfx') : null };
  if (!dir) { out.why = 'HyperFrames skills not installed: npx hyperframes skills update'; return (cached = out); }
  const lib = await import(pathToFileURL(path.join(dir, 'audio/scripts/lib/heygen.mjs')).href);
  let headers = null;
  try { headers = lib.heygenAuthHeaders(); } catch (e) { out.why = String(e.message || e).split('\n')[0]; }
  if (headers) {
    out.signedIn = true;
    // type: "music" | "sound_effects". Results are ranked best first: { name, description, duration, score, audio_url }.
    // The server's default min_score (0.7) drops good sound effects (they score ~0.5–0.67), so SFX pass 0.4.
    out.search = (query, type = 'music', limit = 20) =>
      lib.searchSounds(query, type, headers, { limit: Math.min(50, limit), minScore: type === 'music' ? undefined : 0.4 });
    out.download = lib.downloadTo;
  } else if (!out.why) out.why = 'not signed in: ! npx hyperframes auth login';
  return (cached = out);
}
