---
name: video-finish
description: The finishing department of Video Studio - the editor, colourist's assistant, mixer and delivery desk. Assembles a master from a cut list (clips, stills, alpha overlays, hard cuts), transcribes speech to word timings, renders word-timed captions with real fonts and springs (pop, line, karaoke), reframes 16:9 to 9:16/1:1/4:5 with a spring-smoothed follow camera, mixes VO, music (ducked under speech) and SFX to -14 LUFS, bakes the poster in as frame 0, measures QC (dead time, black, silence, loudness, spec) and packages per platform. Use to edit or finish any video, add captions/subtitles, cut clips from a long video, reframe for Shorts/Reels/TikTok, fix loudness, or deliver to platforms.
---

# Video finish

Everything every department made meets here and leaves as files people can post. All scripts are Node + ffmpeg (+ Playwright for captions), print their usage with no arguments, and never need libass or drawtext.

| Script | Does |
|---|---|
| `scripts/assemble.mjs cut.json [--draft]` | the master: clips in order, overlays, sound, -14 LUFS, poster as frame 0, then QC. One lossy encode. |
| `scripts/transcribe.mjs <audio/video>` | word timings (`words.json` + `.txt` + `.srt`) via whisper.cpp, faster-whisper or OpenAI; `--script script.json` for a VO that follows the script |
| `scripts/captions.mjs words.json --fmt 9x16 --style pop` | captions as an alpha `.mov` (or `--burn video.mp4`); real fonts, springs, safe zones |
| `scripts/reframe.mjs in.mp4 --fmt 9x16 --keys '[[0,0.4],[3,0.7]]'` | one clip to another aspect, the crop following the subject on springs |
| `scripts/sheet.mjs video.mp4 [--every 1.5 / --beats beats.json]` | contact sheet + phone-size sheet, for LOOKING and for the critic |
| `scripts/qc.mjs video.mp4 --fmt 9x16 --platform reels` | spec, loudness, true peak, dead time, black, silence, poster |
| `scripts/deliver.mjs <production> --platforms …` | `delivery/<platform>/` with masters, posters, SRTs, QC and `manifest.json` |

## cut.json
```json
{
  "fmt": "9x16", "fps": 30, "bg": "#0b0b0c",
  "clips": [
    { "src": "../footage/s1.mp4", "in": 0.6, "out": 3.0 },
    { "src": "../reel/renders/9x16.mp4", "in": 2.4, "out": 8.1 },
    { "src": "../screen/demo_9x16.mp4", "in": 1.0, "out": 9.5 },
    { "src": "../talk/raw.mp4", "in": 12.2, "out": 19.8, "audio": true, "reframe": [[0, 0.45], [4.1, 0.6]] },
    { "src": "../reel/renders/poster_9x16.png", "dur": 1.6 }
  ],
  "overlays": [ { "src": "captions_9x16.mov", "at": 0 }, { "src": "../reel/renders/callout.mov", "at": 5.2 } ],
  "audio": { "music": { "src": "../reel/audio/music.wav", "gain": -4 }, "vo": { "src": "../audio/vo.wav", "at": 0.1 }, "duck": 0.3,
             "sfx": [ { "src": "../reel/audio/sfx/hit.wav", "at": 2.4, "gain": -8 } ] },
  "loudness": -14, "poster": 6.0, "out": "master_9x16.mp4"
}
```
Clip keys: `src`, `in`, `out` (or `dur` for stills), `fit` (`cover` default / `contain`), `focus` `[x, y]` for cover crops, `reframe` keys (moving crop), `audio: true` to keep the clip's own sound (`gain` in dB). Overlays: `src` (alpha `.mov`/`.webm`/`.png`), `at`, optional `x`, `y`, `w` (fractions of the frame). Paths are relative to `cut.json`.

## How to edit well here
- **Cut on the beat.** Measure the music (`motion-reel/scripts/beats.py music.wav` → `beats.json`) and put clip boundaries on beats; big changes on downbeats. A cut 1–2 frames before the hit reads as on it.
- **Cut on sentences** in speech: `in` at the start of a word, `out` 0.1–0.2 s after the last word. Drop retakes, filler and dead air; keep breaths that carry meaning.
- **Hard cuts only** between shots (and match cuts). No crossfades, no dissolves, no whip transitions from a pack.
- **Punch-ins** on emphasis in talking heads: a reframe key to a tighter crop (1.0 → 1.12) on the stressed word.
- **Hook:** the first 2 s must be the strongest picture and line you have; re-order if needed.
- **Every format is its own cut.** A 9:16 often needs different in/outs, not just a crop.
- **Poster:** set `poster` to the settled signature frame; check `master_<fmt>_poster.jpg` at 360 px.

## Captions
`pop` for Shorts/Reels/TikTok (1–3 words, the spoken word in the accent colour), `line` for YouTube/LinkedIn/X, `karaoke` for lyric or read-along moments. Theme with the brand's UI face and accent (`--theme theme.json`: `font` path to a .woff2, `accent`, `color`, `size`, `y`, `box`). Captions enter on a spring (rise + scale), cut to the next card, and leave on a spring into silence; never a fade-only enter. Keep them inside the platform safe zone (PLATFORMS.md) and off faces.

## Sound
`assemble.mjs` mixes clip audio + VO + music + SFX, ducks music under speech with a sidechain (set `duck`: 0.3 = music at ~30% under speech), then normalises to -14 LUFS / -1 dBTP (two-pass loudnorm). For motion-reel-only films the reel's own `mix.py` is the better mixer (beat-aware SFX in key); use `assemble.mjs` with the reel's `mix.wav` as `music` and no ducking.

## QC and delivery
`assemble.mjs` runs `qc.mjs` on every master. FAIL lines must be fixed; WARN lines must be looked at (a deliberate 4 s hold on a end card is fine; a frozen demo screen is not). Then `deliver.mjs`, then write `delivery/share-copy.txt`.
