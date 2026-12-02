---
name: anatomy-reel
description: Turn a physical product or mechanism into a crafted, highly detailed isometric figure from just its name or a photo, then ship it as an interactive web page (orbit, zoom, controls, explode, build) and as a film-ready figure for motion-reel's Anatomy lane (product reveals, teardowns, exploded views, how-it-works films). Use when the user says "make an anatomy of", "exploded view", "teardown", "how does a … work", "isometric figure of our product", gives a product photo and wants it drawn, or asks for an interactive product explainer page; also the first step of video-studio's `object` recipe.
---

# Anatomy reel: a product name or photo → figure → page → film

The drawing kit is the anatomy skill's (`npx skills add wheresryan22/anatomy -g`, MIT). The film lane is motion-reel's Anatomy lane ([../motion-reel/reference/ANATOMY.md](../motion-reel/reference/ANATOMY.md)). This skill is the front door between them: it turns "a La Marzocco-class espresso machine" or `photo.jpg` into a true, dense figure, an interactive page anyone can open, and a figure a film can drive.

`MR` below is the motion-reel skill folder (a sibling of this one). Run everything from the work folder: a motion-reel project (`videos/<slug>`, from `sh MR/scripts/init.sh`) when a film will follow, or any empty folder when only the page is wanted.

## 1. Intake (one round)
Ask only what is missing, with AskUserQuestion: the object (name, model, or a photo path), what the viewer should understand (the one mechanism that matters), page only or page + film, light or dark. A photo is for proportions, finish and visible parts. Never trace it, never copy a logo or label you may not show: use fictional stand-ins for brand marks, serials and names.

## 2. Open the figure
```
node MR/scripts/anatomy.mjs from "<product>" [--photo path.jpg] [--like <template>] [--name slug]
node MR/scripts/anatomy.mjs list            # the worked figures you can start from
```
It writes `anatomy/<slug>/brief.md`, `anatomy/<slug>/figure.js` (copied from the closest worked figure; `--like` overrides the guess) and the reference photo. Worked figures: dial-indicator (gauges, fine parts), test-rig (springs, carriage, probe: the drawing bar), desk-computer (keys, screens in a face plane), arcade-cabinet (cutaway, cables, a coin's journey), raptor-engine (lathe + tube, dense pipework, a plume shader), ripple-tank (water and caustics shaders), spot-plate (shapes that morph), turning-dial (any-axis turning parts, an LED shader), blank.

## 3. Truth, then the parts list (before any geometry)
Fill `brief.md`. Look up the real numbers (WebSearch the model's spec sheet: dimensions, travel, pressure, counts) and note the source. Write the object in one sentence (what moves and what it means), then a parts list of 80–150 for a product a film will feature (40–80 for a page-only figure), grouped base / structure / mechanism / controls / subject. Decide stages, assemblies with explode vectors, controls with real ranges, focus points, and any shader (steam, flame, water, light). The anatomy skill's `references/craft.md` is the drawing bible: read its sections on parts, shading, painter's order and lines.

## 4. Draw, LOOK, fix (until it is a real object at 1× and still rewarding at 4×)
Redraw `figure.js` as the object, keeping the template's structure. The `f` API (slab, cyl, prism, lathe and bar on any axis, ball, tube, `f.turn` for free-axis flips, layers, shaders) is in MR/reference/ANATOMY.md.
```
node MR/scripts/anatomy.mjs check <slug>     # part list fixed across poses and controls, no NaN, stage counts, draw cost
node MR/scripts/anatomy.mjs shots <slug>     # review/anatomy/<slug>.png: rest, turned, behind, controls min/max, apart, half built, macro
node MR/scripts/anatomy.mjs shots <slug> --theme dark
```
Read every PNG. Each round, name the three worst things (a bare face, a line that ends in the air, a part that floats, wrong painter's order when turned, an explode that passes one part through another, a control that doesn't move what it should) and fix them. At least four rounds. Done when every pose reads as the real machine.

## 5. The interactive page
```
node MR/scripts/anatomy.mjs page <slug> [--theme dark] [--title "…"]   → anatomy/<slug>/index.html
```
One self-contained HTML file: drag to turn, wheel to zoom, a slider per control, explode and build sliders, an idle tour that stops when touched and resumes after 6 s, keyboard (arrows, E, R), reduced motion respected, a framed plate with the title, hint and a live readout from `meta.readout`. Publish it as an Artifact when the user wants a link (it is the deliverable for a docs page or a landing page), or hand the file over.

## 6. The film (when wanted)
Hand the figure to motion-reel: in its project, `node scripts/anatomy.mjs build`, then follow its SKILL.md with the Anatomy lane. Start from `templates/films/anatomy-reveal.js` (a reveal: tumble, assemble, macro, operate, explode, snap, hero) or `templates/films/anatomy-proof.js` (a quick proof of any figure). The film's signature moment is usually the mechanism working in macro or the explode; the figure's controls are what the film drives, on beats, and every number on screen comes from the same values. `render.mjs --verify` must pass before any review.

## Rules
- Every part sits on another part; every number is true; one paint colour at most; the subject is the one lit part.
- The figure's part list never changes with pose or controls; move parts with values.
- Fictional stand-ins for every brand mark, name and serial.
