# HyperFrames in this kit

HyperFrames (HeyGen, open source, `npx hyperframes`) renders HTML compositions to video. This kit keeps its own engine
for the film, and uses HyperFrames for three things: **media** (music, sound effects, images, logos, voice), **measuring**
(cuts, frames, where sounds land) and **references** (HeyGen's own launch films, and copying a video 1:1). None of these
needs the user's yes. Using HyperFrames as the film's engine does (RULES.md, route).

## Install and sign-in
- Skills: `npx hyperframes skills update` installs or refreshes the core set (`/hyperframes`, `/hyperframes-cli`,
  `/hyperframes-registry`, `/media-use`) into `~/.claude/skills` and `~/.agents/skills`. On-demand skills install by
  name: `npx hyperframes skills update reverse-any-video style-sampling`. `npx hyperframes skills check` says what is stale.
  The CLI runs from npx (no global install); `npx hyperframes doctor` checks Chrome, ffmpeg, whisper and the rest.
- **Sign-in is the user's step**, free: they type `! npx hyperframes auth login` in the prompt. Check with
  `npx hyperframes auth status`. It unlocks HeyGen's catalog of 10k+ music tracks and its sound effects (used by
  `audition.mjs` and `sfxlib.mjs heygen`), 75k+ stock images and icons, and 3 minutes a month of Voice Turbo TTS.
  `/reverse-any-video` and `/style-sampling` templates are HyperFrames Pro (`npx hyperframes billing`, the user's call).
- The HyperFrames skills ask to run `npx hyperframes events --skill=<name>` when they start: that is their usage telemetry,
  governed by `npx hyperframes telemetry`. This kit does not run it on their behalf.

## What the kit uses, and how
| Need | Command | Notes |
|---|---|---|
| Music for the audition | `node scripts/audition.mjs search …` (AUDIO.md §1) | calls the media-use client in `scripts/lib/hf.mjs`: up to 25 ranked results per mood, not HyperFrames' own "top result only" `resolve`, so films don't converge on the same track |
| Sound effects | `node scripts/sfxlib.mjs heygen --type <t> --query "<concrete sound>"` | adds to the shared library real-sfx draws from (AUDIO.md §2) |
| A brand's real logo | `npx hyperframes media-use resolve --type logo --entity <brand> --intent "<brand> logo" --project .` | theSVG → GitHub avatar → favicon; never redrawn. The kit's `capture.mjs` from the site still comes first |
| Icons, stock images | `npx hyperframes media-use resolve --type icon\|image --intent "…" --project .` | lands in `.media/`; copy what the film uses into `assets/` |
| Measure a reference video | `npx hyperframes measure cuts <video>`, `measure frames --range a,b --roi x,y,w,h` | frame-exact cuts for the step 3 breakdown (sheets a second apart miss 1–3-frame timing) |
| Where sounds land in a render | `npx hyperframes audio <file> --json` | onsets, hits, loudness, silence in film time; a second opinion next to `soundcheck.py` |
| Website capture | `npx hyperframes capture <url> --json` | an alternative to `capture.mjs` when a site resists it |
| Word timings | `npx hyperframes transcribe <audio>` | for VO-timed words (M7 below) |

## When HyperFrames is the engine (propose, give the reason, wait for a yes)
- The user wants to keep editing the film in the HyperFrames desktop app or Studio.
- Copying one video 1:1 as an editable project: `/reverse-any-video` (Pro). Only videos the user has the right to use.
- A new episode in a proven series style: `/style-sampling` (Pro).
- Then follow `/hyperframes` (its contract, `npx hyperframes check`, `snapshot --review`) and its registry of ~450 blocks.
  This kit's rules still apply to what we make there: springs over eases where the composition allows it, no
  `will-change`, real UI, our sound pipeline.

## Where HyperFrames' advice and this kit's rules differ
- **Hit level.** HyperFrames' `sound.md` puts each hit 3–6 dB over the bed. House rule (kept 2026-10-16): effects sit
  under the music. Follow the house rule.
- **Composited layers.** 16 of HeyGen's 20 launch films set `will-change`; our render contract bans it. Strip it when porting.
- **Eases.** Their films are 40 % ease-outs and almost spring-free. Rebuild with closed-form springs (below).
- **Music in code.** HyperFrames says not to write music in code. Here the synth score is a scratch draft only, so they now agree.

## HeyGen's launch films (the reference library)
`https://github.com/heygen-com/hyperframes-launches`: the source of 20 of HeyGen's own launch films (Apache-2.0 code;
their media, brand assets and fonts are excluded from the licence: study them, don't ship them). Clone the text and
the audio without the 550 MB of video: `GIT_LFS_SKIP_SMUDGE=1 git clone … && git lfs pull --include="*.mp3,*.wav,*.jpg"`.
The kit's copy and a full study of all 20 (per-film tables, 15 moves with file:line evidence, pacing and sound norms)
are in the kit's `research/hyperframes/` (`LAUNCHES.md`). Use them at step 2 (inspiration) and step 3 (breakdown).

**Moves worth taking** (the study's M1–M15; spring rebuilds there):
- **M1 Cut-the-curve.** About 65 of their seams: the exit accelerates and is cut at peak speed, and the entry starts
  already moving from the opposite side. Exit on a spring toward an off-frame target and cut at τ = 1/ω (26 % of the way,
  top speed); enter with the same speed, kicked. Recipe: ENGINE.md, "Seams that carry speed".
- **M2 Zoom-through blur swap.** About 60 seams: out to scale 1.2 (or 0.8) with blur, a hard cut, in from 0.75 (or 1.25)
  settling. Spring log(scale), blur from |d log s/dt|, opacity tied to the same spring with a 0.15 floor (never a pure fade).
  Recipe: ENGINE.md, "Seams that carry speed".
- **M3 Hard cut onto an identical frame.** The next shot's first frame equals the last one's, then something changes:
  a crew-mode match cut proven by `C.check` on both sides.
- **M4 One container, many states.** Already the kit's one-container loop.
- **M5 Cursor press grammar.** A big cursor that pivots at its tip; the click starts the next state on the same frame.
- **M6 Accelerating firehose with a hard stop.** One run per film, intervals falling to 0.05–0.1 s, then silence.
- **M10 Readouts tied to their value.** Already a kit rule (Anatomy).
- **M11 A logo that is performed, not faded in.**
- **M12 Real output as proof, entering already playing.**

**Their story shape.** The pain is the product's own failure shown in its own UI (a render stuck at 1 %, 29 prompts
each answered "Done.", a 629-file diff), then a sub-second turn line ("Boring.", "Sure.", "Not Anymore"), then the
product doing it. Their median shot is about 3.1 s, one demo hold takes 17–37 % of the runtime, the turn lands around
42 %, end cards run about 4.6 s. Our rules keep the hook by 2 s and end cards ≤ 2 s; a 0.4 s punchline breaks our
reading rule, so give a one-word turn at least 0.8 s.

**Their sound is the weak part.** Only 3 of 20 wire in music, at the voice's level with no ducking; a median of 1.9
effects per 10 s from 1–3 files; one `pop.mp3` plays 13 times. Don't copy their levels or their library. Take one idea:
**music as structure**: keep the bed thin (or under 300 Hz) until the product exists, and let the music open when it appears.

## Kit gaps this study found
- **A spring that starts moving.** Built 2026-11-06: `Motion.kick(τ, v0, preset)`, superposed by a `v0` on any
  `track()` key, and `Motion.trackV` for the speed at the cut. M1 and M2 are kit recipes in ENGINE.md ("Seams that
  carry speed"), proven on a demo film whose seam graphs carry the speed through both cuts.
