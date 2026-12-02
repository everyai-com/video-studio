---
name: motion-reel
description: Produce a beat-synced product launch reel / showreel / promo / explainer video in code, from scratch with Opus (no Remotion or Hyperframes by default). It starts with inspiration (What Ships references) and a conversation about 2–3 directions, then captures the product's real brand assets, writes a style guide, measures the beat grid, and gets a shotlist and a storyboard approved. It then builds a deterministic seek(t) film with springs across four lanes (engine for real UI and type; Clayzo for glass, logo endings, callouts and shaders; Anatomy for crafted isometric objects that assemble, operate and explode; Brush for pencil, ink and watercolour that draw themselves), in any of 50 named styles from its director's catalogue, and for bigger films runs as a crew (director's treatment, editor's EDL, one artist subagent per shot), runs 3+ scored critique rounds to 8+ and a director's pass with the user, and renders H.264 with real music the user picks from a three-mood audition (HeyGen catalog via HyperFrames, Mixkit; ranked by earshot; never a track an earlier film used; cut at bar lines by real-sound), real SFX on every cue (real-sfx, rotating takes from a shared library), all owned by a dedicated sound-engineer subagent that judges every take by ear and scores the sound to 8+, and optional Fish Audio voiceover in 16:9, 1:1, 4:5 and 9:16. Use when the user asks for a launch video, product reel, motion reel, showreel, promo, sizzle, explainer or social ad for a product, URL or codebase, or says "motion-reel".
---

# Motion reel

A film is a pure function of time. `window.seek(t)` paints frame t in headless Chromium, and ffmpeg encodes it. Picture and sound share one `timeline.json` in beats on a measured grid.

**Read before building:** [reference/RULES.md](reference/RULES.md) (route, contract, look, rhythm, motion, sound, process).
**Also here:** [reference/ENGINE.md](reference/ENGINE.md) (engine API, patterns, commands), [reference/CLAYZO.md](reference/CLAYZO.md) (the second renderer: when to use it, everything it can do, the workflow), [reference/ANATOMY.md](reference/ANATOMY.md) (the third lane: physical objects as crafted isometric figures that assemble, tumble, operate and explode), [reference/BRUSH.md](reference/BRUSH.md) (the fourth lane: pencil, ink, marker, watercolour and hatching that draw themselves on the beat), [reference/CREW.md](reference/CREW.md) (crew mode: director's treatment, editor's EDL, one artist subagent per shot), [reference/STYLES.md](reference/STYLES.md) (the director's catalogue: 50 visual styles, how to pick one, how to build each in these lanes, which bans a declared style lifts), [reference/AUDIO.md](reference/AUDIO.md) (music audition, grid, real SFX, VO, mix), [reference/HYPERFRAMES.md](reference/HYPERFRAMES.md) (the HyperFrames skills and tools this kit uses, and the moves learned from HeyGen's launch films), [reference/CRITIQUE.md](reference/CRITIQUE.md) (critic prompt).
**Toolchain:** node + playwright (chromium), Clayzo (`@clayzo/animation` + the `clayzo` CLI; `npx clayzo@latest init` once per project root), the anatomy kit for physical objects (`npx skills add wheresryan22/anatomy -g`), ffmpeg, yt-dlp, python3 with numpy, scipy, soundfile, librosa and pillow. `init.sh` checks them.

## How this skill works with the user
- **Made from scratch.** Opus writes the whole film in this engine. Do NOT reach for Remotion, Hyperframes or other frameworks by default. Propose one only when it is clearly better for this job (the client must edit it in that tool later, it is a data-driven template re-rendered many times, or it needs a library only that framework has), say why, and wait for a yes.
- **Four lanes, one film.** Clayzo, Anatomy and Brush are part of this kit, not outside frameworks, so no permission is needed. Use Clayzo wherever [reference/CLAYZO.md](reference/CLAYZO.md) says it's the better lane: glass or refraction over real UI, logo endings drawn from the real SVG, transparent callouts, reveals with a front, tiled or striped graphic systems, duotone, dither and shaders, and 2.5D. Use Anatomy ([reference/ANATOMY.md](reference/ANATOMY.md)) whenever the film shows a physical object or a mechanism: a product reveal, a teardown, an exploded view, how a machine works, or a machine that explains an idea. Use Brush ([reference/BRUSH.md](reference/BRUSH.md)) when a shot should look made by hand: a sketch that draws itself, a watercolour wash, an inked diagram, a marker circle around a real number. Real UI, type, the grid and sound stay in the engine.
- **Inspiration first, then talk, then make.** Never open with code or a shotlist. Open with references and directions, and agree on one with the user.
- **Once they say "do it", go fast.** When a direction is chosen and the user says "do it", "just make it" or "give me the video", fold the remaining gates (shotlist, storyboard) into one short confirmation or skip them, send a watchable draft as early as possible (SendUserFile), and keep critique rounds running after that, re-sending each better cut. Co-creation up front, speed after.
- **The user shapes the film at every gate.** The STOPs below are real: end the turn and wait for an explicit answer. Use a default only where the user says "your call".

Gates: **directions (2) → reference breakdown (3) → shotlist (8) → storyboard (9) → director's pass (13)**.

## Inside a Video Studio production
When `video-studio` runs this skill, the director has already agreed the direction and the script, so start at step 1 (scaffold into the production's `reel/` folder), skip step 2's STOP if `studio.json → gates.direction` is approved, and treat the approved script rows as the shotlist draft. Hand back renders, posters, Clayzo `.mov` overlays and `audio/mix.wav` at the paths in video-studio's `reference/DEPARTMENTS.md`, and record them in `studio.json → shots[].out`.

## 0. First contact
Get the minimum to start: product + URL (or the project directory, when there's no public site yet or the working app is the story), rough length, what the film is for (launch, feature, explainer, showreel, hiring…), and any references the user already likes. If the user names a preset, note it for step 1. Ask for anything missing in ONE AskUserQuestion round.

**Effort.** Flat first tries usually come from medium effort. Building a new film needs **xhigh**, and **max** when the first 3 seconds carry a big launch. Fixes, re-renders and mixes are fine on medium. If the session is below what the job needs, say so, and offer to raise it (the desktop app can set it per session; in the CLI it's `/model`). Drop back to medium for the polish rounds.

## 1. Scaffold
```
sh <skill>/scripts/init.sh videos/<client>-<film>-<len>s-<fmt> [--preset presets/<name>]
```
`--preset` (looked up in the project's `presets/`, then the skill's own) copies fonts, writes colour tokens into `film/index.html`, merges timeline defaults and prefills `brief.md`. `presets/blank/preset.jsonc` documents every field.
Parallel sessions may run the same brief. `init.sh` refuses an existing folder, so never write into one you didn't create. Work from the project root from here on. If the film should stand on its own, don't read other `videos/*` folders.

## 2. Inspiration and directions, then STOP
1. Search What Ships (the curated library of launch films on X) and add the user's own references:
   ```
   node scripts/whatships.mjs --motion <keyword>       # list Motion entries
   node scripts/whatships.mjs <keyword> <keyword>      # any category (AI, dev tools, design…)
   node scripts/whatships.mjs --show <slug>            # description, duration, original X link
   ```
   Add the user's own library if they have one (past films, a folder of stills or brand work): `refs/own/`. A reference nobody else has is one nobody else can copy.
   Shortlist 4–6 films of the same KIND (UI film / one-container loop / showreel / explainer / story) and close in LENGTH (±50 %). Pick for fit with this product, not popularity.
2. Download and look at the top 2–3 (study only, never into a render):
   ```
   yt-dlp -o refs/<slug>/ref.mp4 "<original X post URL>"
   ffmpeg -i refs/<slug>/ref.mp4 -vf fps=2 refs/<slug>/frames/f_%03d.jpg
   ffmpeg -i refs/<slug>/ref.mp4 -vf "select='gt(scene,0.3)',showinfo" -f null - 2>&1 | grep pts_time
   ```
   LOOK at the frames (Read the images). If a download fails, say so and work from the poster and description. Never pretend to have watched a film you couldn't load.
3. Fill `docs/inspiration.md`: each reference's grammar and why it fits, then **2–3 genuinely different directions**. Each one gets a hook line, its **signature moment** (the one shot people will retell, built from the brand's own mark or noun), the feeling, a rough beat sheet, the reference it borrows from, the route (scratch by default, naming which shots are Clayzo and their mode) and a music plan.
   **Style:** give every direction a style from [reference/STYLES.md](reference/STYLES.md) (its section 1 says how to pick: product, audience, platform, the brand's own look, the feeling). Make the 2–3 directions differ in style as well as story, each with a one-line reason, and say when a style is only approximate in this kit. If the user named a style ("in the style of Risograph"), all directions use it and differ in story. The chosen style becomes the `Style:` block of the style guide (step 6) and the treatment, and only its listed bans may be lifted.
   For a UI product, consider the **one-container loop** as one direction: a single element never cuts, it morphs size, radius and fill through 8–12 real UI states (button → field → loader → success → card → chart → menu → notification), a cursor drives every change, and the last frame flows into the first. It is the format most likely to be saved and looped. Starter: `cp <skill>/templates/films/one-container.js film/film.js` after step 1, with `"loop": true` and `"poster": 0` in `timeline.json`. Its shotlist is a state list on the beat grid.
4. **STOP.** Show the user the references (with a still or two each) and the directions. Talk it through: answer questions, react to their taste, merge ideas if they want. Record the decision in their words in `docs/inspiration.md`.

## 3. Reference breakdown, then STOP
For the chosen reference, write a scene-by-scene breakdown: time, shot length, what's on screen, transition, camera, how type enters and exits. Show it and ask: "Is this how you see it?" Fix it until the user confirms. This becomes §3 of the style guide. Take the grammar, never the content, logos, characters, copy or palette.

## 4. Intake
Fill `brief.md` (template in `templates/`): one-line promise and feeling, hook, the 3 must-shows, CTA, duration, formats, colours and fonts (default: measured from the site), music (three moods for the audition, or the user's own track; synth only if they ask), voiceover (Fish Audio voice or none), and must-avoid. Ask only for what the preset and the conversation haven't answered, in ONE round.

## 5. Assets
```
node scripts/capture.mjs <url> --sections "Feature A,Feature B,Get started" [--viewport 1080x1920]
node scripts/inspect.mjs <project-dir>          # a codebase: copy, tokens, fonts, routes, components, the user flow
```
`capture.mjs` gathers real screenshots, font files, colours, CSS variables, logos, the OG image and the site's own demo videos into `assets/` (cookie banners are dismissed with the most private choice). `inspect.mjs` reads a project's source into `assets/project/info.json` and copies its fonts and logos, skipping build output, tests, `.env*`, keys and anything gitignored. For a codebase, film the **working app**: start its dev server (inspect prints the command and port) and run `capture.mjs http://localhost:<port>` on the screens of the flow. Add anything the user supplies.
- **The product in use.** From the routes, key components, README "how it works" and demo videos, name the 2–3 beats of using it: entry → key action → result. That flow, not the landing page's section list, is the strongest material.
- **Privacy.** Both scripts print `PRIVACY` flags (emails, keys, tokens, internal hosts, seed data with real people). None of it reaches the screen: plan a fictional stand-in for each and list them in the shotlist (RULES.md "Privacy"). Point `film/index.html` `@font-face` at the real display and UI faces, and set the `:root` tokens.
- UI that the story needs but doesn't exist yet may be built in the brand's style, element by element. Comment it in code and list it in the delivery note. UI that exists is captured, never redrawn.
- People in the film (avatars, photos) come from an image-generation MCP if one is connected; otherwise ask. Never leave grey placeholder circles in a final. Generated people are illustrative, never presented as real customers.
- Icons and graphics you create are SVG.

## 6. Style guide
Start from the chosen style's entry in [reference/STYLES.md](reference/STYLES.md): its palette mapped onto the brand's tokens, its type treatment set in the brand's faces, its motion grammar and its signature moves. Paste the `Style:` block (STYLES.md section 4) at the top of `docs/style_guide.md`.
Write `docs/style_guide.md` from the template: palette (measured hex and source), type, rhythm (the confirmed breakdown), transitions, camera, texture, text in/out, and sound.

## 7. Beat grid
Set the bpm, duration and marks in `timeline.json`. Then:
- **Music audition (default), by the sound engineer** (a subagent: `sound-engineer`, AUDIO.md §8): it writes three genuinely different moods (none from the last films' genres: `audition.mjs ledger`), runs `node scripts/audition.mjs search --mood … --mood … --mood …` and returns the shortlist with its recommendation. **STOP:** send the previews and the options table, the user picks (AskUserQuestion). Then `node scripts/audition.mjs pick <n>` (a bar-line edit with the track's drop on the film's drop section) and `python3 scripts/beats.py audio/music.wav --grid audio/music_grid.json`. Put the marks on its downbeats.
- **Supplied track:** copy it to `audio/music.wav`, then `python3 scripts/beats.py audio/music.wav`. Put the marks on its downbeats.
- **Synth (scratch, or on request):** `python3 scripts/music.py`, then `python3 scripts/beats.py audio/music.wav --stem audio/drums.wav`.

Then run `node scripts/sync.mjs`. Details: AUDIO.md §1.

## 8. Shotlist and script, then STOP
Write `docs/shotlist.md` from the template. Each shot needs beats and time, its lane (engine or Clayzo, plus mode and graphic verb for Clayzo), exact on-screen text, motion and transition, the SFX mark, the exact VO line, and 9:16 notes. It must satisfy the rules: hook by 2 s, something new every 2–4 s, end card ≤ 2 s, every must-read line held for its reading time (max(0.8 s, 0.3 s/word)). Fill the stranger test (what it is, who it's for, how to get it, from the film alone), the fictional stand-ins and the poster mark. The script is the model's weakest output: keep lines short and concrete, use the user's own wording where they gave it, and never invent facts or numbers. Ask for them.

Send a short summary: shotlist table, palette, fonts, music plan, VO voice, and any spend (VO credits, generation credits). **Wait for an explicit OK.** Mark the shotlist APPROVED and reflect every change the user asks for.

## 9. Storyboard, then STOP
Build every scene's DOM and layout in `film/film.js` with no motion yet: `run()` puts each shot at its settled "hero" state. Render one still per shot at its hold time and tile them:
```
node scripts/render.mjs --at <t1>,<t2>,… [--fmt 9x16]
ffmpeg -pattern_type glob -i 'review/stills/16x9/*.png' -vf "scale=640:-1,tile=4x3:padding=8" -frames:v 1 review/storyboard.jpg
```
For Clayzo shots, build them and render their settled frame into the same folder: `node scripts/clayzo.mjs build <shot>`, then `npx clayzo render-frame clayzo/<shot>/16x9.json review/stills/16x9/t<hold>.png --tick <hold tick in the shot>`.
LOOK at it, then show the user the storyboard with one line per shot on what will move. Collect their notes in `docs/direction.md` (Round 1), apply them, and re-show until they say go. This is the cheap place to change direction.

## 10. Voiceover (only if requested)
Fish Audio MCP: test the tightest line on 2–3 voices, generate one take per line, download it, run `vo.py --scan`, write `vo.json`, run `vo.py`, then `sync.mjs`. Details: AUDIO.md §3.

## 11. Animate with springs
Bring the storyboard to life in `film/film.js`. One `C.scene()` per shot; marks and cues live in `timeline.json`. Use:
- `C.spHit` for anything with a sound
- `TYPE.rise` for type
- `C.pick` for per-format layout
- `Motion.indicator` / `track` for multi-target motion
- `data-read` on must-read captions built without `TYPE.line`, `data-texture` on containers whose text is only texture (ENGINE.md "Reading-time markers")

**Clayzo shots** ([reference/CLAYZO.md](reference/CLAYZO.md)): `node scripts/clayzo.mjs new <shot> --from mark|glass|overlay|blank`, author with `K.track` (the same springs and beats), then `build <shot> --all` and `sheet <shot>` and LOOK. Place it with `C.clayzo(root, '<shot>')` in the scene's `build()`. Run `node scripts/clayzo.mjs all --draft` before rendering the film, so its frames are current.

**Anatomy shots** ([reference/ANATOMY.md](reference/ANATOMY.md)): start from a product name or photo with the `anatomy-reel` skill (`node scripts/anatomy.mjs from "<product>" [--photo p.jpg]`), or `node scripts/anatomy.mjs new <name> --from <worked figure>` (`list` shows the 11), LOOK at it with `shots <name>`, draw the object in `anatomy/<name>/figure.js` with stages, assemblies, controls and focus points, then `check <name>` and `build`. Place it with `ANAT.mount(root, '<name>', …)` in `build()` and drive it in `run()` with `ANAT.camera` (tumble, macro, hero), `ANAT.assemble`, `ANAT.operate`, `ANAT.explode`, then `ANAT.commit`. Starter film: `templates/films/anatomy-reveal.js`. Run `node scripts/anatomy.mjs build` after every figure edit, and `render.mjs --verify --all` once the figure is in.

**Brush shots** ([reference/BRUSH.md](reference/BRUSH.md)): `S.art = BRUSH.mount(root, …)` in `build()` and declare every mark there (washes, then hatching, then line work); in `run()` call `BRUSH.reveal(S.art, id, progress, …)` per mark on the beat, then `BRUSH.commit(S.art, t)`. Each mark is painted once and revealed by a mask, so a growing line never boils.

Declare every SFX in `timeline.sfx` as you build it. After each edit, check with:
```
node scripts/render.mjs --sheet --all        # LOOK at review/sheets/*.jpg (Read the images)
node scripts/render.mjs --at 3.2,3.25 [--fmt 9x16]
node scripts/render.mjs --range 3,5
```
Verify determinism once per project: `node scripts/render.mjs --verify --all` (must report all probes identical: cold, after jumps, and along a forward walk vs a backwards pass). It is also what makes parallel rendering safe: every render (`--draft`, finals, `--range`) runs on `--workers N` Chromiums (default a third of the cores, max 4) and writes the same frames as one worker (compare with `--hashes`; only Chrome's incremental-raster edge residue, a few pixels on rare frames, can differ, as it does between any two serial renders). Never render a film that fails `--verify` in parallel; fix the leak.
For a film with `"loop": true`: `node scripts/render.mjs --verify-loop --all` must report seamless. It checks that the frame at the end equals frame 0, that pixels move at the same speed and in the same direction through the seam, and that every element visible on both sides arrives with its frame-0 position and velocity. Build multi-target values with `Motion.loopTrack`, not `track`.

## 12. Critique loop: at least 3 rounds, until every score is ≥ 8
Each round:
1. `node scripts/clayzo.mjs all --draft` (only if the film has Clayzo shots; it skips unchanged ones), then `node scripts/sfx-real.mjs && python3 scripts/mix.py` (draft sound, so sync can be scored; `node scripts/sfx.mjs` only if real-sfx is missing)
2. `node scripts/render.mjs --sheet --all && node scripts/render.mjs --draft --all && node scripts/render.mjs --reading --all && node scripts/render.mjs --audit --all`, plus `--verify-loop --all` for a loop (fix every SHORT line and every audit FAIL before the critic sees them, or mark true texture `data-texture`). Declare the film's promises as `C.check` as you build them (ENGINE.md "Assertions and probes"): counts, readouts, landings, what's on screen on the poster.
   For any move you're unsure of, `node scripts/render.mjs --graph a,b` (speed graph: linear runs, dead starts and stops, static holds) and `--onion a,b` (spacing), and LOOK at them.
3. `python3 scripts/review.py <N> --draft`, then `node scripts/render.mjs --range a,b` (about 0.5 s) around each fast moment in `metrics.json`, so the critic judges the motion blur that will ship (drafts have none)
4. **Critic:** spawn a fresh subagent with `reference/CRITIQUE.md`, the project path and N. It LOOKS at every sheet and strip, scores the 8 criteria with evidence, checks that `docs/direction.md` notes landed, and appends the round to `docs/review_log.md`.
5. Fix the 3 worst problems, verify each fix with stills or clips, and log what changed.

Continue only when the verdict is SHIP: every score ≥ 8, Hook, Motion and Signature moment ≥ 9, the legendary-bar answers in the log, and at least 3 rounds done.

## 13. Director's pass, then STOP
Send the user `renders/draft_<fmt>.mp4` (SendUserFile if available), the contact sheet and the score table. Ask for timestamped notes in the `docs/direction.md` format (`[mm:ss.s] shot · element → change`, audio notes as `audio ·`). Apply every note as a batch, run one more critique round, tick each note with what changed, and re-send. Repeat until the user has no notes. The scores get the film to about 80–90 %. Their taste finishes it.

## 14. Final render, SFX, mix, all formats
1. **Poster:** set `timeline.poster` to the settled signature-moment frame (text fully in, not mid-transition), run `node scripts/render.mjs --poster --all` and LOOK at `renders/poster_<fmt>.jpg` at 360 px. Nudge by a fraction of a beat until it's postable on its own.
2. **Render** the primary format: `node scripts/clayzo.mjs all` first if there are Clayzo shots (full quality, supersampled), then `node scripts/render.mjs` (60 fps, adaptive 180° motion blur; the poster is baked in as frame 0, so frame count, duration and audio sync are unchanged). Watch it via `review.py` on the final: `python3 scripts/review.py final`.
3. **Sound pass, by the sound engineer.** Spawn the `sound-engineer` subagent (AUDIO.md §8; without the agent, a general-purpose subagent with §8 as its brief) with the project path and "sound pass". It gets every sound (`sync.mjs`, `sfx-real.mjs --critique`, `sfxlib.mjs grow` for a thin kind, pinned takes), checks and analyses them with `node scripts/soundreview.mjs` (every take judged by ear, hits against the bed, sync, seams, mono, edges, earshot's critique and sound sheet), scores its six criteria and fixes until every score is 8 or more, writing `docs/sound_report.md`. Read its report and LOOK at `review/sound/sheet.png` yourself. Timing wishes in it are yours to act on (picture), then send it a fix round.
4. **Mix gate:** `mix.py` reaches -14 LUFS with true peak ≤ -1 dBTP and prints no WARNING, and `review/sound/report.md` has no blocker.
5. **All formats:** `node scripts/render.mjs --all` (or `--mux --all` if only the audio changed). Run `python3 scripts/review.py final` again and look at every `phone_*.jpg` and `safe_9x16.jpg`. Then `node scripts/soundreview.mjs` on the finals (it runs `soundcheck.py` on the decoded MP4s: within 2 ms of the mix, true peak ≤ -1 dBTP, and earshot's critique, AUDIO.md §7: launch-grade, no critical issue, realness ≥ 0.77). No blocker may remain.

## 15. Deliver
Write `renders/share-copy.txt`: one caption of 1–3 sentences, postable as is to X, LinkedIn or Discord, in the film's voice, using the product's own words and claims. No "excited to share", no generic SaaS phrasing, no hashtags unless the brand uses them. Variants (per platform, longer launch notes) go in `renders/share-copy-variants.md` only if asked.

Report:
- `renders/<fmt>.mp4` paths, duration, loudness, and final scores (the table from `review_log.md`, and the sound engineer's from `docs/sound_report.md`)
- `renders/poster_<fmt>.jpg` (already frame 0 of each video; upload it as the custom thumbnail where a platform takes one: YouTube, Instagram, TikTok, LinkedIn) and the share copy, quoted in the message
- every fictional stand-in used in place of real data
- the contact sheet
- anything built where real UI didn't exist, generated people, and the music licence
- any Clayzo stinger or overlay also delivered on its own (`clayzo.mjs mp4|mov <shot>`), and, if the client has a site, offer the hero shot as a web animation (CLAYZO.md "Beyond the film")
- anything knowingly left imperfect

Offer tweaks. Changes go through `docs/direction.md` → `timeline.json` / `film.js`, followed by `--draft` and `review.py` before any re-final. Add what this film taught you to the client preset's `notes`.

## Maintaining the kit
After changing anything in this skill (scripts, engine, rules that change code), run the regression bench from the kit root before a client film depends on it:
```
node <skill>/scripts/bench.mjs            # pinned films (bench/films.json) vs bench/baseline/
node <skill>/scripts/bench.mjs --update   # accept the new numbers once you've LOOKED at the films
```
It re-renders each pinned film from a temp copy with the current scripts and engine and compares determinism, blank frames, pacing gaps, sync, loudness, reading time and sfx balance. A REGRESSION means look before shipping the change (`--keep` leaves the copies). When a new kind of film is finished, add it to `bench/films.json`.

## Branch: long-form (over ~30 s, or more than ~6 shots)
One agent writing one `film.js` stops holding together past about 30 s. After the storyboard is approved (step 9):
1. Write `docs/ANIMATION_GUIDE.md`: the spring preset per element kind, type enter/exit, handoff and wipe patterns, the camera language, per-format layout, the lead/sync rules, and two short annotated code samples from shots already built. Everything a stranger needs to code a shot that matches the others.
2. Split the film into acts. Each act gets its own file, `film/act-<n>.js`, loaded in order after `type.js` in `film/index.html`, before `film.js`, which keeps only `C.start()` and anything shared. Acts own their scenes and marks, and the handoffs between acts are agreed in the shotlist (who holds the cover frame at each boundary).
3. Spawn one subagent per act, in parallel, with the brief, style guide, shotlist rows, ANIMATION_GUIDE.md and its file. A subagent edits only its act's file and its own marks or sfx entries, and checks its range with `render.mjs --range` and `--sheet`.
4. Merge, run `--verify --all`, and run the critique loop on the whole film. A boundary between acts is judged like any other cut. Style drift between acts is a Motion or Polish problem in the critique.
Write `docs/STORYBOARD.md` (what each act became) after the first full pass, so a later session can pick up any act.

## Branch: crew mode (several lanes, or more than ~4 shots)
Run the film like a studio ([reference/CREW.md](reference/CREW.md)):
1. The director writes `docs/treatment.md` with a lane per shot. It is the shotlist gate: STOP for the user.
2. The editor writes `docs/edl.json` and runs `node scripts/edl.mjs check && node scripts/edl.mjs compile && node scripts/sync.mjs`. It sets beats, cuts, marks, SFX, music sections and the poster.
3. One artist subagent per shot builds `film/shots/<id>.js` in parallel, using `C.shot(id, …)` and `S.at(mark)`, then checks and scores its own window.
4. The editor assembles and re-times in the EDL only.
5. Sound pass (the sound engineer, AUDIO.md §8: it owns the EDL's `sfx` gains, nudges and takes), critic rounds and the director's pass as usual.

The engine applies every cut from the EDL, so changing an edit never touches a shot. Use it by default when a film mixes lanes (brush, anatomy, clayzo, engine) or runs past ~4 shots; it replaces the long-form act split below.

## Branch: hybrid cinematic (generated footage + this film on top)
Only when the user asks for real-looking people and places. Opus orchestrates image and video models through MCPs (e.g. Higgsfield) and writes their prompts from the reference breakdown. Do these steps in order, with a STOP after each: character sheet + location → actor in location → one still per shot → image-to-video as 480p drafts → 1080p for approved shots only → this film as the overlay. Put credit costs in each STOP. Keep on-camera AI speech to a minimum; narration over B-roll reads better.
**Engine gap:** `render.mjs` renders opaque frames and the engine has no video layer. `C.clayzo()` is already a frame-accurate PNG-sequence layer (it passes `--verify`), so the closest path is to extend it to footage frames extracted with ffmpeg. Before the first hybrid film, either add the footage as a frame-accurate image-sequence layer (and pass `--verify`) or export the motion layer with alpha and composite in ffmpeg. Tell the user this is needed before promising a date.
