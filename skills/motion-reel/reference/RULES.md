# House rules

Apply these in every project, including one with no CLAUDE.md. A project's CLAUDE.md wins where it is stricter.

## Route
- Build every film from scratch in this engine. Opus writing it fresh gives more original work than framework templates.
- Clayzo is the kit's second renderer, not an outside framework: use it without asking wherever [CLAYZO.md](CLAYZO.md) puts a shot in its lane (glass, logo endings, callouts, reveals with a front, graphic systems, shaders, 2.5D). Author it with `clayzo-kit.mjs` only, so its springs, beats and tokens are the film's. Never redraw real UI in Clayzo.
- Don't use Remotion, Hyperframes or other video frameworks as the film's engine by default. Propose one only when it is clearly better for the job (the client edits it in that tool later, a data-driven template re-rendered many times, a library only it has, copying a reference video 1:1 with `/reverse-any-video`). Give the reason and wait for a yes. HyperFrames' media and measuring tools are part of this kit and need no yes (reference/HYPERFRAMES.md).

## Render contract
- The film is a pure function of time. `window.seek(t)` paints frame t, in any order, cold or after any other frame.
- Render mode has no CSS transitions or animations, no `setTimeout`, no `requestAnimationFrame`, no `Date`, and no state carried between frames (no module variable mutated in `run()`).
- Randomness is seeded only (`C.mulberry32(seed)`, `C.noise1(seed)`). Never `Math.random`.
- Canvas contexts are state too. Every `fillStyle`, `strokeStyle`, `lineWidth`, `globalAlpha` and composite mode a frame uses is set in that frame before the draw; a shared scratch context must never inherit a setting from an earlier frame. Work painted once (textures, brush marks) is painted in a fixed order at the first frame, never lazily on first show. A memo or cache is only allowed if its value is built from exactly what its key holds (round the inputs first, then build from the rounded values); otherwise two nearby times share a key and reuse whichever result came first. `render.mjs --verify` walks the film forward and backwards and probes near twins to catch all three; parallel renders (`--workers`) depend on it.
- Output is H.264 yuv420p, CRF 16, bt709 tags, 60 fps finals, AAC 320k, `+faststart`.
- Verify determinism once per project: `node scripts/render.mjs --verify --all`.
- No `will-change`, no `translate3d`, no `translateZ(0)`. A composited GPU layer caches its raster, so the same t paints differently depending on the previous frame (measured: 9/12 probes differed, up to 211/255 per pixel). Use 2D transforms (`C.put` does). If a shot truly needs CSS 3D (`perspective` / `rotateX`), run `--verify` on it. If it fails, fake the depth in 2D (skew + scale + shadow) or draw it on a canvas.

## Look
- **Banned defaults:**
  - a centred title on a gradient
  - everything fading in
  - corner labels
  - frame borders
  - glow on UI chrome
  - generic particle bursts
  - crossfades between shots
  - spins, glitches, light leaks, bounce on UI
- Use one display face and one UI face: the brand's real files (`capture.mjs` downloads them).
- Use one accent colour unless the brief says otherwise. If the reference is multi-coloured, translate it into a tonal ramp of the one accent.
- Use real product UI, captured from the site, and real logos. Never redraw UI that exists. When a piece exists only as a screenshot, rebuild it element by element and say so in a comment. UI the story needs that doesn't exist yet may be built in the brand's style: comment it and list it in the delivery note.
- No grey placeholder avatars or photos in a final. Generated people are illustrative only, never presented as real customers, staff or testimonials, and never resemble a real person.
- Icons and graphics you create are SVG.
- Type is left-aligned at x ≥ 120 px (1080p), sentence case, and the brand's punctuation habit applies. Accent colour goes on the key word or the second phrase only.
- Anything that must be read is at least 28 px at 1080p and passes the 360 px-wide phone check. Scale the camera, not the font.
- **Reading time.** Any line the viewer must read stays fully on screen and settled for at least max(0.8 s, 0.3 s per word), counted from when the whole line is visible. Pace comes from motion and cuts, never from pulling text away early: fast in, then hold. `render.mjs --reading` measures it; text that is only texture (UI details, tickers) is marked `data-texture` and exempt.
- 9:16 keeps key content out of the platform UI zones: top 14 %, bottom 20 %, right 12 %.
- **Scale before motion.** The hero of a shot (product card, mark, number) is at least a third of the frame's short edge. A small object in a big empty field is the default failure, so scale the composition up, not the motion.
- **One graphic verb per shot** (rise, flood, draw, tile, push, split, stack), and one punch per shot: a single move with physical energy, with everything else flowing.
- **Poster test:** every shot's settled frame at 360 px wide must work as a poster: one object, one palette, readable from across a room.
- **The poster is frame 0 of every final.** Set `timeline.poster` to the settled signature-moment frame (never mid-transition, text fully in). `render.mjs` bakes it in as frame 0, because X, Slack and Discord thumbnail frame 0 and ignore cover art, and writes `renders/poster_<fmt>.jpg` for platforms that take an uploaded thumbnail.
- **Colour changes:** a change between two saturated hues is a cut or happens behind a front (a flood, wipe or pour), never a ramp. On a two-colour brand, invert the frame with a flood rather than adding a colour.
- **Large light shapes on dark never fade in.** They grow from nothing or arrive behind a front.

## Rhythm
- Something new must happen on screen every 2–4 s. Nothing holds longer than one bar without a new element. The end card holds ≤ 2 s and is never static.
- Hard cuts land on bar lines. Inner events land on beats or half-beats, in beats on the measured grid (`beats.json`), never in hard-coded seconds.
- The hook reads in the first 2 s, and frame 0 is never empty.
- Every held shot keeps moving: a micro push of 1.00 → 1.03–1.08, or drift.

## Motion (lib/motion.js springs)
| Preset | For |
|---|---|
| `heavy` | display type, logo lockups, camera |
| `default` | cards, panels, containers |
| `snappy` | buttons, pills, selection, indicators, pops |
| `playful` | mascots only; never UI or type |

- **Enters:**
  - rise through a mask
  - grow out of something (scale 0.8–0.9 → 1 with opacity snapping in within ≤ 4 frames)
  - type on
  - build (skeleton → content)
  - card rise
- **Exits:**
  - lift through the mask
  - get covered
  - get pushed past camera
  - collapse into what replaces it
  - a hard cut
- A pure opacity fade is never an enter or an exit. Only small eyebrow or sub lines may fade.
- Staggers read as designed, not mechanical: sequential hand-off (each element starts as the previous lands), waves with two rates on grids, centre-out for radiating things, a measured irregular order for rings. Never an even clockwise sweep. Exits run about 30 % faster than enters, in reverse order.
- **Visual hits lead the beat so they READ on it.** Use `C.spHit()`, never `C.sp()`, for anything with a sound. The audio stays on the grid.
- **Swaps are sequential.** The outgoing line is fully gone before the incoming one lands (`rise(t, L, in, out)` with out = next in minus exit). At most one frame of overlap is allowed, with the outgoing line ≥ 95 % gone.
- Masked words start ≥ 140 % of their size below the mask, so no glyph tops peek through the padding on the first frame.
- Scene pre-roll never cuts in over an unfinished wipe. The incoming scene takes over exactly when the cover is complete.
- Every scene's type is animated on every frame it is registered. Anything registered visible leaks outside its window.

## Sound
- Music and SFX are real recordings, chosen for this film (AUDIO.md §0–2). Music: the user picks from an audition of three different moods (`audition.mjs`: HeyGen's catalog on the sign-in, Mixkit without it, ranked by earshot), never a track an earlier film used, cut at bar lines so its drop lands on the film's (real-sound). SFX: real-sfx puts a library recording on every cue, rotating takes (`sfx-real.mjs`). The synth score and synth SFX (`music.py`, `sfx.mjs`) are a scratch draft or the user's explicit choice, never the default. A supplied track always wins. Fading the audio in and out is fine (the no-fade rule is about picture).
- Every hit sits on the measured beat grid (`beats.json`), and every SFX event is declared in `timeline.json` `sfx`.
- The mix sits at -14 LUFS integrated with true peak ≤ -1 dBTP (`mix.py`).
- Voiceover is cut into phrases and each phrase is placed on a beat. Never speed up a whole take.
- **A dedicated sound engineer owns the sound** (the `sound-engineer` subagent, AUDIO.md §8): the music audition, a real take on every cue, every take judged by ear, `soundreview.mjs` analysed and scored to 8+ on six criteria. Nothing ships with a blocker in `review/sound/report.md`. The director never mixes; the engineer never touches picture.
- **Music and effects are one piece.** Pitched effects are tuned to the chord under them (`sync.mjs` does it for the synth score; set `music.key` for a supplied track). Effects sit under the music, not on top: typing and other repeated little sounds stay well in the background, and nothing is harsh or spiky. `mix.py` measures every cue and must print no sfx WARNING. Under a real track: fewer, bigger hits (no typing ticks, runs cut to first and last, at most 1.5 primary hits per second), the SFX bus set as loud as the limits allow (`mix.sfx: "auto"`), and a 3 dB music dip under each primary hit (`mix.duck_sfx`), AUDIO.md §2.

## Privacy (everything captured can end up in a public video)
- Never carry secrets, API keys, tokens, internal hostnames or URLs, real customer or user names, email addresses, phone numbers or other personal data into the plan, the film, the share copy or any still. `capture.mjs` and `inspect.mjs` print `PRIVACY` flags; resolve every one.
- If real UI shows such data (a dashboard with customer names, an inbox, a seed file of users), swap in plausible fictional stand-ins and list each swap in the shotlist and the delivery note.
- When reading a project's source, never open build output, lock files, tests, `.env*`, keys and credentials, `secrets/` or `credentials/` folders, or anything `.gitignore` excludes for those reasons (`inspect.mjs` already skips them).

## Process
- Inspiration first, then talk, then make: references and 2–3 directions (`docs/inspiration.md`) are agreed with the user before any shotlist or code.
- Gates are real stops: directions → reference breakdown → shotlist → storyboard → director's pass. Wait for an explicit answer at each.
- The user's notes live in `docs/direction.md`, timestamped. Apply them as a batch and tick each one with what changed.
- Never invent facts, numbers or quotes for the script. Ask for them.
- **Clear to a stranger.** After one viewing, someone who has never heard of the product knows what it is, who it's for and how to get it. Lead with that, not with how it's built. Prefer the working product doing its job (entry → key action → result) over a landing page describing it.
- **Every film ships with share copy:** `renders/share-copy.txt`, 1–3 sentences, postable as is, in the film's voice, specific to this product. No "excited to share", no generic SaaS phrasing.
- **Legendary bar.** Every film is planned around one **signature moment** built from the brand's own idea (its mark, its product's core noun, its one claim), usually a Clayzo shot, landing on a music accent. Name it in every direction (step 2) and in the shotlist. The critique ships only at 8+ everywhere and 9+ on Hook, Motion and Signature moment (CRITIQUE.md).
- Loop before showing anything: contact sheet → score → fix the 3 worst → repeat until every score is ≥ 8, with at least 3 rounds.
- Judge from the rendered MP4s and sheets. Never judge from the page or from memory of the code.
- Parallel sessions may run the same brief. Use a distinctive `videos/<slug>`, never write into a folder you did not create, and if files change under you, stop and check.
