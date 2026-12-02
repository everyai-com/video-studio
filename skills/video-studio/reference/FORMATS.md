# Formats: every kind of video → its recipe

Pick the recipe that matches what the film is FOR, then adjust. Each recipe names the departments in order, the gates, defaults, and the trap that usually ruins that kind of film. `new.mjs --recipe <id>` pre-fills `studio.json` with the recipe's departments and gates.

Departments: **script** = video-script · **reel** = motion-reel (lanes: engine, clayzo, anatomy, brush) · **gen** = ai-footage · **screen** = screen-demo · **ugc** = make-ugc · **finish** = video-finish.

| id | Film | Departments | Default length / formats |
|---|---|---|---|
| `launch-reel` | Product launch reel, promo, sizzle | script → reel → finish | 15–30 s · 16:9 + 9:16 |
| `ui-loop` | One-container UI loop (one element morphs through 8–12 real UI states) | reel | 8–15 s loop · 1:1 / 16:9 |
| `explainer` | How it works, concept explainer, "machine that explains an idea" | script → reel (anatomy/brush/engine) → VO → finish | 30–90 s · 16:9 + 9:16 |
| `product-demo` | Walkthrough, tutorial, onboarding, feature tour | script → screen → reel (intro/outro, callouts) → finish | 45 s–3 min · 16:9 |
| `feature-drop` | Changelog clip, "new: X" | screen (or reel) → finish | 8–20 s · 16:9 + 9:16 |
| `ugc-ad` | Creator-style ad, TikTok/Reels hook test | ugc → finish (variants) | 15–30 s · 9:16 |
| `cinematic` | Brand film, trailer, story, mood piece with real-looking people/places | script → gen → reel (titles, end card) → finish | 30–90 s · 16:9 (+ 9:16 safe framing) |
| `hybrid-launch` | Launch film with generated footage under real UI and type | script → gen + reel (overlay lane) → finish | 20–45 s · 16:9 + 9:16 |
| `talking-head` | Edit the user's own recording: tighten, captions, punch-ins, b-roll | edit (transcribe → cut) → finish (captions) + reel/gen b-roll | any · 9:16 / 16:9 |
| `clips` | Shorts/Reels/TikToks cut from a long video or podcast | edit (transcribe → pick) → finish (reframe → captions) | 20–60 s each · 9:16 |
| `training` | Staff training, onboarding or how-to film of a real web app, one per role | script → ui-walkthrough (records, voices, assembles) | 4–8 min per role · 16:9 |
| `data-video` | Stats, charts, report highlights, "year in numbers" | script → reel (or Remotion for data-driven batches) → finish | 15–45 s |
| `batch` | Many personalized or templated variants (per customer, per city, per SKU) | reel preset (or Remotion) → finish loop | per variant |
| `hand-drawn` | Whiteboard, sketch, watercolour explainer | script → reel (brush lane) → VO → finish | 20–60 s |
| `object` | Physical product reveal, teardown, exploded view, how-it-works | anatomy-reel (figure + page) → script → reel (anatomy lane) → finish | 10–30 s · + interactive page |
| `logo-sting` | Logo reveal, intro/outro, bumper | reel (clayzo mark) → finish | 2–6 s · all formats |
| `app-preview` | App Store / Play preview video | screen (simulator or web) → finish (store specs) | 15–30 s · store sizes |
| `montage` | Event recap, highlight reel from supplied footage, beat-cut | finish (beats on the music grid) + reel titles | 30–90 s |
| `ad-variants` | Hook/CTA A/B variants of any of the above | any → finish (cut variants) | 3–5 variants |

---

## launch-reel
Gates: directions → reference breakdown → shotlist → storyboard → director's pass (motion-reel's own). Most of the work is motion-reel; the studio adds platform delivery and, if wanted, a 9:16 re-cut and captions for silent autoplay.
Trap: a landing-page tour. The film is the product IN USE (entry → key action → result) plus one signature moment.

## ui-loop
Pure motion-reel (`templates/films/one-container.js`, `"loop": true`, `--verify-loop`). Deliver as MP4 and, for sites, the hero as a web animation.
Trap: a seam you can feel. Position AND velocity must carry through.

## explainer
Script first (`video-script` explainer structure: question → context → mechanism → takeaway). Pick the lane by subject: software → engine; a physical mechanism → Anatomy; ideas and diagrams → Brush or engine. VO usually drives timing: record/generate VO, measure it, then lay picture to it (motion-reel `vo.py` + `sync.mjs`).
Trap: talking about it instead of showing it. Every abstract line needs a visual verb on screen.

## product-demo
`screen-demo` records the real flow (a JSON of steps), its compositor adds the spring camera and cursor. motion-reel makes the 2–3 s open and the end card, and any callouts (Clayzo overlays as alpha `.mov`). `video-finish` assembles, adds VO and captions.
Trap: real-time typing and waiting. Cut every wait; speed up typing (screen-demo `type` with `delay`), zoom to where the action is.

## feature-drop
One feature, one action, one result. A screen-demo of ≤ 3 steps or a motion-reel UI shot, then the name of the feature. 9:16 first if it's for social.

## ugc-ad
Run `make-ugc` (trending hooks → presenter → hook clips → demo clip → captions). The studio adds: 3–5 hook variants assembled by `video-finish` with the same body, platform delivery, and QC. Disclose AI presenters where the platform requires it.
Trap: a hook that names the product in the first second. The data says the tool appears late, as the answer.

## cinematic
`video-script` → `ai-footage` (style bible, character sheet, start frames, i2v drafts, finals) → motion-reel for every piece of text, title and the end card (generated video can't spell) → `video-finish` (assembly on the music grid, VO, mix). STOP before each paid stage with the cost.
Trap: drifting characters and a different film every clip. The continuity bible is pasted verbatim into every prompt.

## hybrid-launch
Generated footage is the world; real UI and type stay real. Two ways to layer:
1. **Footage under the film:** extract the footage to frames and place it as a frame-accurate image-sequence layer in the reel (the `C.clayzo()` PNG-sequence pattern), so the whole film still renders deterministically. Best when UI interacts with the footage.
2. **Film over the footage:** render the motion layer with a transparent background (motion-reel Clayzo `mov` overlays, or `video-finish/captions.mjs`-style alpha renders) and composite in `video-finish` (`overlays` in `cut.json`). Fastest; best for titles, callouts and UI cards over B-roll.

## talking-head
Run `video-edit` for the cut. `transcribe.mjs` → read the transcript → write the cut (`cut.json` clips with in/out on sentence boundaries; drop retakes, ums and dead air) → punch-ins with `reframe` keys on emphasis lines (a 1.0 → 1.12 crop on a spring) → captions (`pop` for social, `line` for YouTube) → b-roll from reel or gen on lines that describe something. If the user edits in Cardboard, hand the plan to the `cardboard` skill instead.
Trap: captions that cover the face. Keep them in the lower-middle safe zone and off the mouth.

## clips
Run `video-edit`. Transcribe the long video, score moments (a claim, a number, a story with a turn, a strong opinion), pick 3–8 that stand alone in 20–60 s, and for each: cut on sentence boundaries, reframe 16:9 → 9:16 following the speaker (reframe keys), hook card or caption in the first 2 s, captions throughout. One `cut.json` per clip.
Trap: clips that need the context before them. The first sentence has to work cold.

## data-video
Every number from a source the user gave; the source line on screen. One chart idea per shot; numbers count up on springs to the real value (motion-reel `C.check` the final readout). For dozens of variants from a data file, propose Remotion (`remotion-best-practices`) and say why.

## batch
Make one hero film, then template it: motion-reel preset + a data file and a loop over `init.sh` / `render.mjs` (parallel productions), or Remotion when a client must edit it. Render one variant, approve, then the rest. QC every output.

## object
The front door is `anatomy-reel`: `node motion-reel/scripts/anatomy.mjs from "<product>" [--photo p.jpg]` opens `anatomy/<slug>/` with a brief and the closest worked figure (espresso-machine for appliances, typewriter for linkages, raptor-engine for pipework, …). Truth first (real dimensions, travel, pressure from the spec sheet), then 80–150 parts, then the draw / `shots` / LOOK loop until it reads as the real machine at 1× and at a 4× macro. `anatomy.mjs page <slug>` writes the interactive page (a second deliverable: publish it as an Artifact or put it on the product page). Then motion-reel's Anatomy lane makes the film from the same figure: tumble-in or a macro hook, assemble on eighths with a live part count, the mechanism working in macro with a readout from the same values that move the parts, the explode as the signature, the snap on the downbeat, the hero as the poster. Worked films: `examples/anatomy-espresso` and `examples/anatomy-typewriter`.
Trap: a pretty object that does nothing. The film is the mechanism working; every number on screen is true.

## hand-drawn / logo-sting
Straight to motion-reel's Brush or Clayzo lane; see its references. The studio adds sound, formats and delivery.

## app-preview
Record on the iOS Simulator (`xcrun simctl io booted recordVideo`) or the web build via screen-demo, then `video-finish` to the store's exact sizes and length (PLATFORMS.md). No device frames inside the video when the store adds its own.

## montage
Measure the music's beat grid (`motion-reel/scripts/beats.py track.wav`), then write `cut.json` so cuts land on beats (downbeats for big changes). Titles from motion-reel as alpha overlays.

## ad-variants
Same body, different first 3 seconds and/or CTA. `cut.json` per variant; name them `v1-hook-<word>.mp4`. Keep every variant's claims identical and true.

## training
Run `ui-walkthrough`. It maps the app from its code, asks once about audience, language and length, shows the scene list before a full render, records the real app with hand-drawn marks and quizzes, and checks every voice take. Use a local copy with demo data so no customer data appears.
