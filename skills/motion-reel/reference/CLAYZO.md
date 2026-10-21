# Clayzo: the second renderer

Clayzo (`npx clayzo`, packages `@clayzo/animation`, `@clayzo/webgl-player`) renders typed animation documents with Skia/CanvasKit. In this kit it is a **second lane inside the same film**, not a replacement: the seek(t) HTML engine still owns the film, the real product UI, type, the beat grid and the sound. Clayzo owns the shots HTML/CSS cannot draw well. A Clayzo shot is authored with `scripts/clayzo-kit.mjs` (same beats, same springs, same `:root` tokens), exported as transparent PNG frames, and shown in the film by `C.clayzo()` as a frame-accurate layer. `render.mjs --verify` still passes with Clayzo layers in the film.

The vendor skills (`.agents/skills/clayzo-animation-authoring`, `clayzo-animation-shipping`) have the full engine reference. Read their `effect-parameters.md`, `glass-refraction.md`, `reveals-and-masks.md` and `art-direction.md` before building an effect shot. This file is the house version: when to use Clayzo, how it plugs in, and what was measured here.

## When to use which lane

| The shot needs… | Lane |
|---|---|
| real product UI, DOM layout, live text, captured pages, typing, scrolling, cursor flows | **engine** (never redraw UI in Clayzo) |
| kinetic type, masked word rises, beat-driven cuts, camera on UI | **engine** |
| **glass / refraction** over real UI (a lens, a frosted panel, shards) | **Clayzo** `glass` |
| **logo endings**: the real SVG mark drawing on, flooding, locking up | **Clayzo** `mark` |
| **callouts** that draw over UI: rings, arcs, pills, draw-on strokes | **Clayzo** `overlay` (transparent) |
| **reveals with a front**: corner floods, pours, band openings, draw-ons, clip/matte spotlights | **Clayzo** |
| **graphic systems**: tiled marks, lattices, stripes, pixel chains, starbursts, dot rings | **Clayzo** |
| **texture as a material**: duotone, ordered dither, pixelation, mesh gradient, custom SkSL shaders | **Clayzo** |
| **2.5D**: an orbit camera, parallax planes, depth blur | **Clayzo** |
| a **transparent overlay for an editor** (ProRes 4444 / webm alpha) | **Clayzo** `mov` |
| an **animation on a website** (hero loop, interactive mark, hover/press/drag) | **Clayzo** web player (see "Beyond the film") |
| a still, poster, OG image or thumbnail | either: `clayzo render-frame` or `render.mjs --at` |

If an HTML version would need `filter: blur()`, `backdrop-filter`, CSS 3D, SVG `<filter>` or a canvas shader, it belongs in Clayzo. Those either break determinism or look cheap in Chromium.

## Everything Clayzo can do (v0.3.16)

- **Shapes:** rect (animatable size and corner radius), ellipse, polystar (stars, badges, polygons with roundness), arc (draw-on rings), path (SVG `d=` via `parseSvgPath`, keyframed path morphs when vertex counts match), groups with isolation, nulls for rigs.
- **Path operators:** trim (draw-on and draw-off), offset, round corners, repeater (copies along a transform), boolean merge (union, intersect, subtract, exclude).
- **Fills:** solid, linear and radial gradients, strokes with caps, joins, dashes and animatable dash offset.
- **Text:** runs with real font files (woff2/ttf/otf), variable weight, per-range animators (opacity, position, rotation, scale, tracking, colour by character, word or line), and text on a path.
- **Images and Lottie:** PNG/JPEG with fit and animatable crop. A `lottie` node plays a Lottie file in the document, so an existing After Effects export can be placed and re-timed.
- **Masks:** `clipPathId` on groups (animate the clip's size, never scale it to 0) and `matte` nodes (alpha, alpha-inverted, luma, luma-inverted) for spotlights and cut-outs.
- **Effects:** `glass`, `refraction`, `blur`, `drop-shadow`, `depth-blur`, `color-matrix`, `brightness-contrast`, `duotone`, `dithering`, `pixelation`, `mesh-gradient`, `custom-sksl` (your own fragment shader with animatable uniforms). Effects chain: blur into threshold is the gooey/metaball weld.
- **Camera:** an orthographic or perspective camera node with zoom and focal length, for 2.5D orbit and parallax.
- **Audio:** audio nodes mix into mp4/mov/webm exports. In this kit the score stays in `mix.py`; use audio nodes only for a standalone Clayzo deliverable.
- **Interactivity (web only):** inputs, hit areas and eight tuned pointer macros: `cursor-follow`, `look-at`, `hover-lift`, `press-squash`, `magnetic`, `pointer-field`, `parallax-layers`, `color-on-hover`. Exports ignore bindings, so the resting pose must read on its own.
- **Outputs:** mp4, mov (alpha), webm, gif, animated webp, PNG sequence (alpha), animated SVG (when every node is exactly drawable), `.clayzo` bundles (document plus fonts, images and audio), and single frames.
- **Players:** `@clayzo/webgl-player` (~253 KB, run `checkCoverage` first), `@clayzo/canvaskit-player` (~2.5 MB, identical to export), a `<clayzo-player>` element, and an iOS player.
- **Review:** `render-frame --samples N` contact sheets, `review` packets (frames on checker, light and dark backgrounds, plus `review.json` diagnostics: frozen intervals, flashes, clipping, loop seams), `--seam` for loops, and a live scrub `preview` server with GPU export.

## Workflow inside a film

1. **Decide at the shotlist (step 8).** Mark each Clayzo shot in `docs/shotlist.md` with its lane, mode (below) and graphic verb. The storyboard (step 9) uses its settled frame: `node scripts/clayzo.mjs build <shot> && clayzo render-frame clayzo/<shot>/16x9.json review/stills/<shot>.png --tick <hero tick>`.
2. **Start from a template:**
   ```
   node scripts/clayzo.mjs new <shot> --from mark|glass|overlay|blank
   ```
   `from`/`to` in `shot({...})` are beats or marks, exactly like the scene the shot sits in.
3. **Author with the kit** (`scripts/clayzo-kit.mjs`; its header lists every helper):
   - `K.track([[beat, value, preset?], …], { hit })` is `C.trk` / `C.spHit`: the same `lib/motion.js` springs, baked to one linear key per frame, so retargets keep velocity.
   - `K.token('--accent')` reads `film/index.html` `:root`. `K.font()` and `K.image()` take files from `assets/`, and the kit copies them beside the document.
   - `K.svg('brand/logo.svg')` reads the real mark. Even-odd holes are re-wound for you.
   - `K.rect/ellipse/star/arc/path/text/image/group/matte/effect`; `K.cut()` for hard switches.
4. **Look every time:** `node scripts/clayzo.mjs build <shot> --all && node scripts/clayzo.mjs sheet <shot>`, then Read `review/clayzo/<shot>_<fmt>.png`. For effect shots also run `review <shot>` and read the warnings: `text.shaping_*` and `text.box_clipping` on full-width boxes are normal; `motion.frozen_interval` mid-move is a dead beat; any `renderer.*` warning is a bug.
5. **Put it in the film:** in the scene's `build()`, `S.cz = C.clayzo(root, '<shot>')`. Its z-order is its DOM position: append it after the UI for an overlay, first for a backdrop. It can be `put()` like any element (camera push, offset), and it hides itself outside its beats.
6. **Export before rendering the film:** `node scripts/clayzo.mjs all` builds and exports every shot in every format and writes `film/clayzo-data.js`. It skips shots whose revision hasn't changed. Use `--draft` for review rounds (no supersampling, about 2× faster). Then run `render.mjs` as usual: sheets, stills, drafts, finals and `--verify` all show the real Clayzo pixels.
7. **Standalone cuts:** `node scripts/clayzo.mjs mp4 <shot> --all` (a stinger or social cutdown) or `mov <shot>` (alpha overlay for an editor).

## Modes and the look (from Clayzo's art direction, adapted to house rules)

Pick one mode per Clayzo shot and write it, with the graphic verb, in the shotlist:

- **One object:** the mark or one word alone on a flat field, built in one continuous gesture (a draw-on, a flood, a cascade). This is the logo ending (`mark`).
- **Product surface:** the real UI as the system, with a single effect that explains a feature (`glass`: a lens plus a spotlight scrim).
- **Tiled system:** the brand's mark or unit repeated edge to edge (a lattice), and the hero is one of the tiles.
- **Layered poster:** three or four oversized systems stacked (pattern, burst, band, word). For campaign or "year in review" films only.

Rules that made these shots look designed rather than generated:

- **One graphic verb per shot** (flood, draw, tile, cascade, orbit, split, stack). Two verbs means two shots.
- **Scale before motion.** The hero is at least a third of the frame's short edge. A wordmark spans 70–85 % of the width when it stands alone. Small objects in a void are the default failure.
- **Flat, committed colour:** the brand's tokens at full strength. On a two-colour brand, *invert* the frame with a flood (colour-on-black becomes black-on-colour) instead of adding a third colour. A hue-to-hue change is a cut or happens behind a front, never a ramp: the midpoint is mud.
- **One punch, then flow.** One move with physical energy (the flood, the lock-in at 1.04 → 1, the snappy lens), everything else flows. A shot that only pops reads as interface; one that only flows reads as a screensaver.
- **Large light shapes on dark never fade:** they grow from nothing or arrive behind a front.
- **Glass needs structure behind it** (the real screenshot). Over a flat fill it is a grey slab. On a light UI, add the dim-the-rest scrim (matte, alpha-inverted) and an accent rim, or the lens disappears. The glass node comes after what it refracts; its mask is never in `add()`.
- **Orders that read as designed:** sequential hand-off (each element starts as the previous lands), waves with two rates on grids, centre-out lagging by distance, measured irregular order for rings. Never an even clockwise sweep. Outs are about 30 % faster than ins and run in reverse.
- **Poster test:** the settled frame at 360 px wide must work as a poster: one object, one palette, legible across a room.

House rules still win: springs only (the kit enforces it), real logos and UI, one accent, no glow, no particle bursts, no fades as enters or exits, frame 0 never empty.

## Signature endings: what the critic taught us (a lock-on ending, R7 → R8)

The template ending was competent; these changes made it a signature. Apply them to every mark-led ending:
- **Thick enough for a phone.** A big gesture drawn with the logo's own stroke ratio becomes a sub-pixel hairline. Keep the on-screen stroke fixed in pixels while the group scales: `strokeWidth: K.fn((t) => px(t) / scaleAt(t))`. Use ≥ 9 px at 1920 while big, then hand off to the mark's real stroke at the lock.
- **Inside the frame.** A full-frame gesture that runs off an edge reads as placed, not designed. Keep the whole mark inside the frame (r ≤ 0.45 H).
- **Hold the big frame.** It is the poster: give it about 0.9 s fully drawn. Start the draw on the previous landing (the cover wipe), not after the last caption.
- **Arrive ON the beat at the container's size**, not early at the mark's size. One critically damped spring in log space (constant perceived zoom), timed so 98 % lands on the accent. Shrinking to a speck early and creeping into the hit kills it.
- **Lock, don't swap.** At the hit, the mark tightens from container size onto its real size over 3–4 frames (`snappy`) while its tile grows in behind it (1.12 → 1, opacity over 3 frames). Lead the visual lock 3 frames so it READS on the thump (measured: +67 ms late without the lead, 0 ms with it).
- **Velocity trails instead of motion blur:** Clayzo layers get no blur, so add 2–3 ghost copies at the spring's previous positions, with opacity ∝ speed (`K.fn`). They vanish when the motion stops.
- **Behind the type.** Insert the Clayzo layer before the headline in the DOM, at about 60 % strength, so the gesture frames the words without cutting them.
- **The last frame is a poster too.** Re-block the end card around the lockup (it is the hero, and the largest text in the final frame), with no empty band over ~30 % of the height.

## Measured here (each of these validated and rendered something plausible before it was noticed)

- **Assets beside the document.** The GPU export serves only the document's folder, so a `../assets/…` font or image renders on the CPU but silently draws nothing on the GPU: missing screenshot, missing wordmark, 0 warnings. The kit copies assets into `clayzo/<shot>/assets/`.
- **Even-odd fills draw as nonzero.** A ring mark rendered as a solid disc although the path said `evenodd`. The kit re-winds nested contours so nonzero gives the even-odd result.
- **Trim draws chords.** A 4-vertex circle draws on as a diamond. The kit subdivides any path with `trim` (16 sub-curves per segment, exact).
- **Hit leads before the shot start** show the move mid-flight on frame 0. The kit warns. Start the shot earlier or the move later, and never put a hit lead on the shot's first frame.
- **Vec3 everything.** Position, anchor and scale tracks need `z`; the kit adds it. `rotation` takes degrees on z.
- **Speed (1080p, this Mac):** about 0.15–0.2 s per frame for PNG-sequence export with supersample 2 (an 8 s film's three shots took ~3 min across two formats). Glass and shaders use the GPU automatically when Chrome is installed. Without it, budget tens of seconds per frame and use `--draft`.
- **No motion blur inside a Clayzo layer:** sub-frames map to the nearest Clayzo frame. Keep Clayzo moves shorter than the engine's fastest whips, or let the engine do the whip and Clayzo the settle.

## Beyond the film

- **Website hero / product page:** ship the same document with `@clayzo/webgl-player` (`createPlayer({ canvas, document })`), or bundle it with fonts and images: `npx clayzo package clayzo/<shot>/16x9.json <shot>.clayzo`. Add pointer macros with `withInteraction`. The authored resting pose is what stills, exports and first paint show. See the vendor `clayzo-animation-shipping` skill.
- **Editor handoff:** `node scripts/clayzo.mjs mov <shot>` gives ProRes 4444 with alpha.
- **Matching a reference motion one to one:** the vendor `matching-a-reference.md` method (probe, sample colours, fit the lattice, timeline every property, compare side by side) works on the What Ships references in `refs/` too.
