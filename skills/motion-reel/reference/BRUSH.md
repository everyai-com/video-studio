# Brush lane: natural media that draws itself on the beat

The fourth lane, beside the engine, Clayzo and Anatomy. Use it when a shot should look made by hand:
- a product sketched in pencil, then washed in watercolour
- a diagram inked on screen
- a marker underline or circle around a real UI number
- hatching that shades a form
- a hand-drawn title card or storyboard look

The marks come from [p5.brush](https://github.com/acamposuribe/p5.brush) (MIT, standalone build 2.2.4, vendored at `film/vendor/brush.js`): pencils (`2B`, `HB`, `2H`, `cpencil`), `charcoal`, `pen`, `rotring`, `marker`, `marker2`, `spray`, plus watercolour fills with bleed and texture, hatching, dry-media massing and vector fields. Real UI, type and logos stay in the engine; the brush lane draws around and over them.

## How it stays deterministic
Every mark is **painted once** at full length, with its own seed, into its own cached image. Each frame then **reveals** it with a mask:
- strokes: a pen-shaped mask follows the path
- fills: a bloom or rise
- hatching: a sweep

p5.brush re-lays a stroke's grain whenever its path grows, so redrawing a prefix every frame would boil. Painting once keeps the texture still while the pen moves: between two frames only the pen tip changes.

Marks are pigment on white, multiplied onto the layer's paper. White changes nothing, and overlapping washes darken like real watercolour.

Hand-drawn boil is a choice, never an accident: `boil: 3, boilFps: 8` pre-paints three variants and cycles them by `t`.

## API
```js
build(root, S) {
  S.art = BRUSH.mount(root, { x, y, w, h, scale: 3.2, seed: 7, paper: '#f6f5f1' })   // paper defaults to the film's --bg
    .fill('wash', polygon, { color: '#c8553d', opacity: 150, bleed: 0.25, texture: [0.45, 0.4] })
    .hatch('shade', polygon, { dist: 9, angle: 50, brush: 'HB', color: '#3a2d2a', weight: 0.8 })
    .stroke('rim', points, { brush: '2B', color: '#2a2a2a', weight: 1.2, curvature: 0.6 })
    .stroke('under', points, { brush: 'marker', color: '#c8553d', weight: 1.6, boil: 3, boilFps: 8 });
}
run(t, b, S) {
  BRUSH.reveal(S.art, 'rim', C.seg(t, 0, 2));                          // the pen travels the path over beats 0–2
  BRUSH.reveal(S.art, 'wash', C.sp(t, 4.5, 'heavy'), { from: 'bottom' }); // fills: 'center' (bloom) | [x, y] | 'bottom' | 'top' | 'left' | 'right'
  BRUSH.reveal(S.art, 'shade', C.seg(t, 6.5, 8), { from: 'left' });      // hatching sweeps
  BRUSH.commit(S.art, t);                                              // paint this frame (call last)
}
```
- **Marks:** `stroke(id, points, o)` (a spline through `[[x, y, pressure?], …]`), `fill`, `wash` (flat), `hatch`, `mass` (pastel or crayon) on a polygon, and `flow(id, [x, y, length, dir], { field })` along a vector field. Options for every mark: `brush`, `color`, `weight`, `field`, `wiggle`, `outline: { brush, color, weight }`, `blend` (default `multiply`), `boil`, `boilFps`.
- **Paint order** is the order you declare the marks: washes first, then hatching, then line work on top, as an illustrator works.
- **Pace:** the pen moves at the speed of `C.seg` across its beats. Real hands slow into corners and ends. For a stroke that should feel drawn, use `C.sp(t, beat, 'heavy')`, or split a long contour into 2–4 strokes on successive eighths.
- **Reveal opacity:** `{ o }` sets it, but a mark never only fades in. It always draws, blooms or sweeps.
- **Checks:** `C.check('rim drawn by the downbeat', 2, () => …)` like any film fact. Run `render.mjs --verify` after adding a layer.

## Limits
- A brush layer is opaque paper, so it owns its region. To draw over real UI, mount the layer on the UI's own background colour, or keep the mark small on a paper card.
- Marks render at layer resolution. Push in on a mark (zoom past about 1.5×) and you see pixels: mount a bigger layer and scale it down instead.
- Heavy watercolour fills take a moment to paint the first time they show (cached after that).
