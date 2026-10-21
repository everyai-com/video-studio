# Speed without losing quality

Where the time goes in a code-rendered film: Chromium painting each frame and encoding it to PNG, decoding it, and averaging motion-blur sub-frames (2 to 24 per frame at 60 fps). The orchestration code is a rounding error, so rewriting it in a faster language buys nothing. What buys time is doing less work, and doing the work on every core.

## 1. Decode less, then render on a few cores (same output)
Profiling one frame of a heavy film (1080p, Brush + Anatomy + Clayzo): ~17 ms of film code, ~107 ms of Chrome screenshot, and ~100 ms of PNG decoding in JavaScript. The decoder now uses tight typed-array loops and 4-bytes-at-a-time arithmetic for Chrome's "Up" filter (byte-identical on 88 test images, ~4.5× faster), and 2-sample motion blur averages in integers (same bytes).

`motion-reel render.mjs --workers N` runs N Chromiums that claim frames from a shared queue; frames reach ffmpeg strictly in order. Default: a third of the cores, max 4. Back to back on the same 2 s of a WebGL-heavy crew film, 10-core Apple Silicon:

| | wall | vs before |
|---|---|---|
| previous code, 1 worker | 85 s | 1.0× |
| new decoder, 1 worker | 65 s | 1.3× |
| new decoder, 3 workers | **46 s** | **1.85×** |
| new decoder, 5 workers | 61 s | 1.4× (the machine saturates) |

Heavy films saturate CPU and the shared GPU quickly, so more workers can be slower; measure your film with `--range` and `--workers` before a long final. Run-to-run variance on a laptop is large: compare back to back.

**Same output.** `--hashes` writes the md5 of every raw frame. On a full 15 s crew film, serial and parallel matched on 895 of 900 frames; the other 5 differ by Chrome's incremental rasterizer leaving anti-aliased edge pixels from whichever frame it painted before (≤ 90 pixels, ≤ 25/255, invisible). A serial render carries the same residue, so neither is "more right". Everything above that level that differed was a real engine bug, now fixed (see the changelog).

It is only safe because the render contract holds: every frame is a pure function of t. `render.mjs --verify` now also walks the film forward and compares it with a backwards pass; run it once per film before trusting a parallel render. If it fails, fix the leak (see motion-reel `reference/RULES.md`); never render a leaking film in parallel.

## 2. Decide on cheap pictures, render the expensive one once
- Stills and contact sheets (`--sheet`, `--at`) for layout and timing decisions: seconds, not minutes.
- `--draft` (30 fps, no blur, faster encode) for every review round.
- `--range a,b` for checking one move.
- The 60 fps motion-blurred final only after the director's pass. Then `--mux` when only the sound changed.

## 3. Parallel departments
Independent shots run as parallel subagents (crew mode for motion-reel, one per department for mixed films). Clayzo builds skip unchanged shots (`clayzo.mjs all --draft`). Generated footage is requested in batches while the reel is being built.

## 4. One lossy encode
`video-finish/assemble.mjs` keeps every intermediate lossless (x264 qp 0, ultrafast) and encodes once at the end with the slow, high-quality preset. Fewer encodes is faster AND sharper. Never re-encode a final to change audio: re-mux.

## 5. Paid generation at draft resolution
480p/720p drafts and a contact sheet of start frames until the user approves the shot; 1080p only for approved shots. It's the biggest saver of both time and money.

## 6. Skip what didn't change
Clayzo caches by content hash; motion-reel's `--mux` swaps audio without re-rendering; captions render only the frames whose caption state changed (the rest are hard links).

## Hardware notes
- Draft encodes can use `h264_videotoolbox` on macOS (`--crf` is ignored there); finals stay on libx264 for quality.
- Workers × film weight is bounded by RAM: a heavy WebGL film uses ~0.5–1 GB per worker. On 16 GB use ≤ 6.
