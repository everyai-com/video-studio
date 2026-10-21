# Changelog

## 1.0.1 (2026-10-21)
- video-studio: real choices are asked as clickable options (AskUserQuestion, recommended first, with previews), after showing reference stills; a "do it" fast path that sends a watchable draft early and keeps polishing after.
- motion-reel: hand-time sync hits where continuous motion fools review.py; resume the same artist subagent for fix rounds; match cuts on isometric figures match the on-screen angle.

## 1.0.0 (2026-10-21)
- `video-studio`: the director skill. 18 recipes from launch reels to UGC ads and clips, one production ledger (`studio.json`), departments run in parallel, studio-wide quality bar, critique loop, platform delivery. Scripts: `doctor.mjs`, `new.mjs`, `ledger.mjs`.
- `motion-reel`: the code-rendered film engine (engine, Clayzo, Anatomy and Brush lanes, 50 styles, crew mode), now ~1.3× faster per frame (a faster PNG decoder and integer motion-blur averaging, same bytes), with parallel rendering (`--workers N`, ~1.85× total on a heavy film at 3 workers), `--hashes` to compare renders frame by frame, and a stronger `--verify` (near twins, forward walk vs backwards).
  - Fixed: Brush lane reveal masks inherited a fill from earlier frames (shared scratch context); marks are now painted in a fixed order on the first commit.
  - Fixed: Anatomy geometry memo built from unrounded angles, so nearby sub-frames could reuse each other's geometry.
- `video-script`, `ai-footage`, `screen-demo`, `video-finish`: new departments.
- `video-finish`: assemble (one lossy encode), captions rendered with real fonts and springs (no libass needed), spring reframing, transcription (whisper.cpp / faster-whisper / OpenAI / script timing), contact sheets, QC (dead time, black, silence, loudness, spec, poster), delivery.
- `screen-demo`: scripted recordings at 2× with an event log; compositor with a spring camera, cursor and squeezed waits.
- `video-critic` agent.
