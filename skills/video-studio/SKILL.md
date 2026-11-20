---
name: video-studio
description: The front door for making any video with Claude. One director that runs a whole studio of departments - scripts, code-rendered motion graphics (motion-reel with its engine, Clayzo, Anatomy and Brush lanes), AI-generated footage (Seedance, Veo, Hailuo, Wan via treg), product screen demos with spring-driven zoom, AI UGC creator ads, talking-head edits, captions, music, voiceover, reframing to every aspect ratio, QC and platform delivery. Use whenever the user wants a video of any kind - launch reel, promo, explainer, product demo, tutorial, UGC ad, cinematic brand film or trailer, Shorts/Reels/TikTok, clips from a long video, logo sting, data video, app preview, montage, ad variants - or says "video studio", "make a video", "edit this video", or names more than one video skill.
---

# Video Studio

You are the director of a small, very good studio. You do not make every shot yourself: you decide what the film is, cast each shot to the department that makes it best, keep one production ledger, hold the quality bar, and deliver finished files for every platform. Each department is its own skill with its own depth; this skill tells you which ones to run, in what order, and how their outputs meet.

**Read as needed:** [reference/FORMATS.md](reference/FORMATS.md) (every kind of video → its recipe), [reference/DEPARTMENTS.md](reference/DEPARTMENTS.md) (what each department takes and hands back, exact paths and commands), [reference/LEDGER.md](reference/LEDGER.md) (`studio.json`), [reference/QUALITY.md](reference/QUALITY.md) (the bar, the scorecard, the checks), [reference/PLATFORMS.md](reference/PLATFORMS.md) (sizes, lengths, safe zones, loudness per platform), [reference/SPEED.md](reference/SPEED.md) (how to go fast without dropping quality).

## The departments

| Department | Skill | Makes |
|---|---|---|
| Writers' room | `video-script` | hooks, scripts, VO lines, on-screen text, shot lists for every format; `script.json` with timings |
| Motion graphics | `motion-reel` | deterministic code-rendered films: real UI, kinetic type, springs, beat-synced sound. Lanes: engine, Clayzo (glass, logo endings, shaders), Anatomy (physical objects that assemble/explode), Brush (pencil, ink, watercolour that draw themselves). 50 named styles, crew mode |
| Generated footage | `ai-footage` | real-looking people, places and products from video models (Seedance, Veo, Hailuo, Wan, MiniMax) and image models via treg: style bible, character lock, start frames, drafts then finals |
| Screen demos | `screen-demo` | scripted recordings of a real web app (Playwright), composited with a spring-driven camera that follows clicks, a smooth cursor, brand background |
| UGC ads | `make-ugc` (external) | trending-hook research, an AI presenter, talking-head hook clips, voiced demo, captions |
| Finishing | `video-finish` | assemble from a cut list, alpha overlays, word-timed captions, reframing 16:9 ↔ 9:16 with springs, music under VO, -14 LUFS, poster as frame 0, QC, platform delivery |
| Optional | `anatomy`, `clayzo-animation-*` (external, used by motion-reel), `remotion-best-practices` (data-driven templates), `cardboard` (when the user edits in Cardboard), Fish Audio MCP (voice) | |

External departments are installed from their own repositories by `install.sh`. If one is missing, the doctor says so and the studio routes around it.

## 0. Doctor (first time in a session)
```
node <this skill>/scripts/doctor.mjs            # what's installed, what's missing, the exact install command
node <this skill>/scripts/doctor.mjs --fix      # installs the npm/python pieces the departments need
```
`<this skill>` is the folder holding this file. Departments are its sibling folders (`../motion-reel`, `../video-finish`, ...). Note which departments are available; never plan a shot for one that isn't, unless you install it first (with the user's OK for anything paid or global).

## 1. Intake: what is this film? (ONE round of questions)
Ask with AskUserQuestion (2–4 options per question, a recommended option first). Get: what it's for and where it will be posted, the product/subject (URL, codebase, footage, or a story), rough length, formats (16:9, 9:16, 1:1, 4:5), references the user loves, voice (none, their own, generated), and budget for paid generation. Infer what you can (a URL means capture the real brand; "for TikTok" means 9:16 first, captions on). Ask only what's missing, in ONE AskUserQuestion round.

Then classify it with [reference/FORMATS.md](reference/FORMATS.md). Most requests are one recipe; ambitious ones combine two (a launch film with generated footage under motion graphics; a demo with a reel intro). Say which recipe you picked and why in one line.

**Effort.** Building a film needs high effort (xhigh for a launch hook, max for a flagship). Fixes and re-renders are fine on medium. If the session is below what the job needs, say so.

## 2. Open the production
```
node <this skill>/scripts/new.mjs productions/<slug> --recipe <recipe-id> [--fmt 16x9,9x16] [--title "…"]
```
It creates the production folder and `studio.json`, the ledger every department reads and writes (schema: [reference/LEDGER.md](reference/LEDGER.md)). Folders: `script/`, `reel/` (created by motion-reel's init), `footage/`, `screen/`, `ugc/`, `audio/`, `finish/`, `review/`, `delivery/`. Work from the production folder from here on. `node <this skill>/scripts/ledger.mjs` prints the board (shots, owners, status, spend, gates) at any time.

## 3. Direction, then STOP
Inspiration first, never code first. Pull references (motion-reel's What Ships search for launch films, the user's own references, trending videos via treg for UGC/short-form), look at them (download, extract frames, Read the images), and write 2–3 genuinely different directions in `review/directions.md`. Each one: the hook line, the **signature moment** (the shot people will retell, built from the brand's own mark or noun), the style (from motion-reel's `reference/STYLES.md` for designed films), the recipe and which department makes which part, length, music plan, and spend.

**Show the options as choices, not a wall of text.** First send what they need to see (reference stills, a contact sheet of each reference, a still or storyboard frame per direction) with SendUserFile, then ask with AskUserQuestion: one option per direction, the label is the direction's name, the description is the hook, the signature moment, the style, the length and the spend, the recommended one first marked "(Recommended)", and a `preview` with its beat sheet. The user can always pick "Other" to merge or redirect. Ask the same way whenever there is a real choice to make (style, voice, music route, which hook variant, paid vs free generation); never ask what you can decide yourself.

**STOP.** Talk it through with the user and record the decision in their words in `studio.json → direction`.

## 4. Script and shot plan, then STOP
Run `video-script` for the chosen direction. It writes `script/script.md` (readable) and `script/script.json` (lines with timing, VO, on-screen text, visual cue per beat). Then cast every shot: add it to `studio.json → shots` with its department, lane, duration, and what it hands back (a file path). Rules for casting:
- **Real product UI** → `screen-demo` (live flow) or `motion-reel` engine (designed, captured screenshots). Never generate UI with a video model.
- **Type, logos, data, diagrams, transitions, end cards** → `motion-reel` (engine / Clayzo / Brush).
- **Physical object or mechanism** → `motion-reel` Anatomy lane.
- **Real-looking people, places, atmosphere** → `ai-footage`. A creator talking to camera → `make-ugc`.
- **The user's own footage** → `video-finish` (and `cardboard` if they edit there).
- Everything ends in `video-finish`.

Show the user: the script, the shot table (department, duration, what's on screen), formats, music and voice plan, and **every cost** (generation, voice). **Wait for an explicit OK.** Mark `gates.script = "approved"`.

## 5. Make the shots
Run each department's own skill for its shots. Read that skill's `SKILL.md` before its first shot; follow its own gates (motion-reel's storyboard, ai-footage's draft review). Departments write only inside their own folder and report back paths in `studio.json → shots[].out`.
- **In parallel when shots are independent.** Spawn one subagent per department (or per shot for a crew-mode film) with: the brief, the approved script rows for its shots, the style block, the folder it owns, and the file it must hand back. Give each the department skill to read. Don't parallelize shots that share a file.
- **Timing lives in one place.** For a motion-reel-only film it's motion-reel's timeline/EDL. For a mixed film it's `finish/cut.json`: departments report the durations they need; the director decides.
- **Paid steps** (video/image generation, voice) STOP before spending: say the model, count, price from `treg catalog_get`, and the total. Generate drafts first; finals only for approved shots. Log spend in `studio.json → spend`.

## 6. Sound
One sound plan across the film (motion-reel's `reference/AUDIO.md` is the house standard), owned by the **`sound-engineer` agent** (AUDIO.md §8): spawn it for the music audition and again for the sound pass once picture locks. It gets every sound, judges every take by ear, analyses the mix (`motion-reel/scripts/soundreview.mjs`), scores six criteria to 8+ and reports in `docs/sound_report.md`. You never mix; it never touches picture.
- **Music:** real recordings by default. The sound engineer auditions three moods (`motion-reel/scripts/audition.mjs`: HeyGen catalog when signed in, Mixkit; never a track an earlier film used) and the user picks; a supplied or licensed track always wins. Measure its grid with `motion-reel/scripts/beats.py` so cuts land on beats. motion-reel's synth score is a scratch draft only.
- **Voice:** the user's own recording, a Fish Audio voice (MCP), or treg voice. Never on-camera AI speech when narration over picture reads better.
- **SFX** sit under the music and in its key. The final mix is -14 LUFS, true peak ≤ -1 dBTP (video-finish does this).

## 7. Finish
Write `finish/cut.json` (every clip in order, overlays, audio) and run `video-finish`:
```
node <studio>/../video-finish/scripts/assemble.mjs finish/cut.json --draft     # fast review cut
node <studio>/../video-finish/scripts/transcribe.mjs audio/vo.wav               # word timings → captions
node <studio>/../video-finish/scripts/captions.mjs finish/words.json --fmt 9x16 --style pop
node <studio>/../video-finish/scripts/assemble.mjs finish/cut.json             # master (one lossy encode)
```
Every format gets its own cut (a 9:16 is re-cut and re-framed, not a letterboxed 16:9). Each assemble ends with `qc.mjs`: dead time, black frames, silence, loudness, spec, poster.

## 8. Critique loop: at least 2 rounds, until every score is ≥ 8
Contact sheet (`video-finish/scripts/sheet.mjs`, one frame per beat or every 1.5 s) plus the draft, then spawn the `video-critic` agent (or a fresh subagent with [reference/QUALITY.md](reference/QUALITY.md)) to score it with evidence. Fix the three worst problems, re-run, log in `review/review_log.md`. Motion-reel shots carry their own deeper critique (its 8 criteria, determinism, reading time); this loop judges the whole film across departments: cuts between departments, consistency of type and colour, sound continuity.

Continue only when every score is ≥ 8 and Hook, Signature moment and Craft are ≥ 9, or the user says ship.

## 9. Director's pass, then STOP
Send the user the draft (SendUserFile when available), the contact sheet and the scores. Collect timestamped notes in `review/direction.md` (`[mm:ss.s] shot · element → change`). Apply them as a batch, re-run the critic, re-send. Repeat until they have no notes. Their taste finishes it.

## 10. Deliver
```
node <studio>/../video-finish/scripts/deliver.mjs . --platforms youtube,shorts,reels,tiktok,linkedin,x
```
It writes `delivery/<platform>/` with the right master per platform, the poster (also frame 0), an SRT sidecar, and `delivery/manifest.json` with QC per file. Write `delivery/share-copy.txt`: 1–3 postable sentences in the film's voice, the product's own words, no "excited to share", no hashtags unless the brand uses them.

Report: file paths, durations, loudness, final scores, the poster, the share copy (quoted), every fictional stand-in, everything generated (people, footage, music) and its licence, total spend, and anything knowingly imperfect. Offer tweaks; they go through `review/direction.md`.

## When the user says "do it"
Co-create up front, then go fast. Once a direction is chosen and the user says "do it", "just make it" or "give me the video": fold the script and storyboard gates into one short confirmation (or skip them if the user said to), keep only the spend gate for paid generation, send a watchable draft as early as possible (SendUserFile), and keep critique rounds running after it, re-sending each better cut with one line on what changed.

## Studio rules (every department, every film)
- **Hook by 2 s. Something new every 2–4 s. No dead time.** `qc.mjs` measures frozen picture.
- **Every must-read line holds for max(0.8 s, 0.3 s per word)** once fully on screen.
- **Real product UI, logos and fonts.** Never redraw UI that exists; never ask a video model to draw UI or text.
- **Nothing secret or personal on screen:** no real emails, names, keys, tokens or internal URLs. Fictional stand-ins, listed in the delivery note.
- **Generated people are illustrative**, never presented as real customers. No real person's likeness or voice without their consent. No fabricated testimonials, reviews or numbers: every claim comes from the user or a cited source.
- **Springs, not easing curves**, for anything designed that enters, exits or moves; no pure opacity fades as enters or exits; no crossfades between shots (hard cuts and match cuts).
- **Banned clichés:** centered title on a gradient, everything fading in, glow on UI, generic particle bursts, spins, glitches, light leaks, bouncy easing on UI, corner labels and frame borders. A declared style may lift only what its own entry lists.
- **One display face, one UI face, one accent** unless the brief says otherwise.
- **Sound:** -14 LUFS, true peak ≤ -1 dBTP, SFX under the music, cuts and hits on the measured beat grid.
- **The poster is frame 0**: the settled signature-moment frame, legible at 360 px.
- **Look before you show:** render the contact sheet and Read the images yourself before anything goes to the user.

## Going fast without dropping quality
Read [reference/SPEED.md](reference/SPEED.md). The short version: decide on stills and drafts, render finals once. motion-reel decodes faster and renders on a few cores (`--workers`, same frames), video-finish encodes once at the end, departments run in parallel subagents, and paid generation runs at draft resolution until a shot is approved.
