# Contributing

Thanks for making the studio better. A few rules keep it trustworthy.

1. **The render contract is sacred.** Every frame is a pure function of t. Run `node scripts/render.mjs --verify --all` in a film that uses what you changed; it must pass (cold, after jumps, near twins, forward walk vs backwards). Parallel rendering depends on it.
2. **Prove changes to the engine.** After changing `skills/motion-reel` (engine, scripts), run its regression bench (`scripts/bench.mjs`) on your pinned films and look at any REGRESSION. For render-path changes, compare `--hashes` between `--workers 1` and `--workers N`: zero differing frames.
3. **Run the smoke test:** `npm test` (needs Node, ffmpeg, Playwright Chromium). It exercises captions, assemble, reframe, QC, deliver, the screen-demo recorder and compositor, and the studio scripts.
4. **Skills are instructions for a model.** Keep SKILL.md files direct and specific: commands that run, paths that exist, rules with their reason. Every gate that waits for a human says STOP.
5. **No secrets, no personal data, no paid course material, no proprietary SDKs** in the repository. Third-party skills are installed from their own repositories (`install.sh`), never copied in.
6. **House style for motion:** springs only, no crossfades, no pure-opacity enters or exits, no banned clichés (see `skills/video-studio/SKILL.md`).

Open an issue first for anything large (a new department, a new lane).
