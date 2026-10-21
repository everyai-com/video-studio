# Quality: the bar, the scorecard, the checks

8/10 is the floor, not the goal. A film people share has one moment they retell. Every film needs a **signature moment** built from the brand's own mark or noun, and scores 9+ on Hook, Signature and Craft.

## Measured checks (machines, every render)
| Check | Tool | Pass |
|---|---|---|
| Spec | `video-finish/scripts/qc.mjs` | H.264 yuv420p, exact size for the format, platform length |
| Loudness | `qc.mjs` | -14 LUFS ± 1, true peak ≤ -1 dBTP |
| Dead time | `qc.mjs` (freezedetect) | no still picture longer than 3.5 s (2–4 s rule) |
| Black / silence | `qc.mjs` | no unintended black > 0.4 s, no silence > 1.5 s |
| Poster | `qc.mjs` | frame 0 is the settled signature frame, not black |
| Determinism | `motion-reel render.mjs --verify` | identical cold, after jumps, and along a walk |
| Reading time | `motion-reel render.mjs --reading` | every must-read line ≥ max(0.8 s, 0.3 s/word) |
| Loop seam | `render.mjs --verify-loop` | position and velocity carry through |
| Mix | motion-reel `mix.py` + `soundcheck.py` | no sfx WARNING, nothing buried on a phone speaker |

## Scorecard (the critic, every round)
Score 1–10 with evidence (a timestamp and what's on screen) for each:
1. **Hook**: does the first 2 s stop a thumb? Is there a question, a claim, or motion that demands the next second?
2. **Clarity**: from the film alone, could a stranger say what it is, who it's for, and how to get it?
3. **Signature moment**: is there one shot people would retell? Is it built from the brand's own mark or noun?
4. **Motion**: springs with weight, motion that leads the eye, no dead starts or linear drifts, cuts that carry momentum.
5. **Craft**: type, spacing, alignment, colour, edges, the details on a paused frame; no clichés from the banned list.
6. **Sound**: hits on the grid, music that builds and resolves, VO intelligible on a phone, SFX under the music.
7. **Rhythm**: something new every 2–4 s; holds long enough to read; no lull; the end lands.
8. **Brand accuracy**: real UI, logo, fonts, colours; claims true; no invented numbers.
9. **Readability at phone size**: every word legible at 360 px wide; captions inside safe zones.
10. **Platform fit**: right length, aspect, safe zones, captions for silent autoplay, poster, first frame.

Verdict: **SHIP** when every score ≥ 8, Hook, Signature and Craft ≥ 9, and the measured checks pass. Otherwise list the three worst problems, each with a concrete fix, ranked by how much they would raise the weakest score.

## What the critic looks at
The contact sheet (`video-finish/scripts/sheet.mjs`, one frame per beat or every 1.5 s, plus the phone-size version), the poster, the QC report, 0.5 s clips around the fastest moves, the audio waveform/loudness, and `review/direction.md` (were the user's notes applied?). It Reads every image. It never scores a film it couldn't open.

## Legendary-bar questions (answer in the review log before SHIP)
- What will people screenshot? Is that frame the poster?
- What would a top studio have done in the first 2 s that we didn't?
- Which shot is merely competent, and what would make it the best version of itself?
