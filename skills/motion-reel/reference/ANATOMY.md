# Anatomy lane: physical objects as crafted isometric figures

The third lane, beside the engine and Clayzo. Use it when the film shows a **physical object or mechanism**: a product reveal, a teardown, an exploded view, "how it works", a machine that explains an idea. The drawing comes from the anatomy skill's kit (`npx skills add wheresryan22/anatomy -g`, MIT): solid prisms with four-tone shading, knurls, ticks, springs and screws as dots. The lane makes it a deterministic film layer on our beats and springs: every frame is a pure function of t, so it passes `render.mjs --verify`.

Real product UI, type and the brand's own marks stay in the engine. If the object has a real product photo or CAD, draw from it, but never trace a reference image: take its proportions and finish, not its pixels.

## Files
```
anatomy/<name>/figure.js     the figure: figure({ … draw(f, v) }) — yours, edit freely
film/anatomy-data.js         GENERATED: the kit + every figure (node scripts/anatomy.mjs build). Never edit.
film/anatomy.js              the lane runtime (window.ANAT): mount, camera, assemble, explode, operate, commit
scripts/anatomy.mjs          new | check | build
scripts/anatomy-templates/   dial-indicator (complete, with stages, assemblies and controls), blank
```
```
node scripts/anatomy.mjs new espresso --from blank     # or --from dial-indicator to start from a worked figure
node scripts/anatomy.mjs check espresso                 # parts per stage/assembly, part list stable across poses, draw cost
node scripts/anatomy.mjs build                          # before render.mjs, after every figure edit
```

## Writing a figure
```js
figure({
  name: 'espresso', width: 600, height: 600,            // the drawing's own viewBox; the film scales it
  bounds: [[x, y, z], …],                               // extreme world points: fits the camera
  camera: { azimuth: 42, elevation: 30, pad: 30 },       // the REST pose (hero). The kit's order is proven here.
  stages: ['Body', 'Group head', 'Grinder', …],          // assemble order, also the counter's labels
  assemblies: { lid: { move: [0, 0, 90] }, … },          // explode vectors, world units, z up. lift: order bias
  explodeOrder: ['lid', …],                              // who leaves first (default: declaration order)
  controls: { lever: { value: 0, min: 0, max: 1 } },    // the feature working: values the film sets per frame
  focus: { gauge: [x, y, z], … },                        // named macro targets
  meta: { … },                                           // anything the film needs (stops, readings, dims)
  draw(f, v) {
    f.stage('Body').assembly('shell');
    const shadow = f.halo(plan, z0, h);                  // contact shadow; lands and moves with its owner
    f.slab(plan, z, h, { steps: 8, bevel: 1.2, tone: 'mid', paint: '#c8343a', shadow, first: true });
    f.cyl(cx, cy, r, z, h, { steps: 32 });
    f.prism(ring, z, h, { convex: false });
    f.solid(k.lathe(…), anchor, { box: [x0, y0, z0, x1, y1, z1] });   // any kit builder
    f.line(k.knurl(…), { tone: 'lo' }).dots([[x, y, z]], { size: 0.45 }).text(k.topMatrix(…), '9 BAR');
  },
});
```
- **Painter's order is the order you draw.** Draw back to front exactly as the anatomy skill's craft rules say. Away from the rest pose (a tumble), the lane re-sorts by world boxes, stateless.
- **The part list is fixed.** `draw` must make the same parts in the same order for every pose and value. Move parts by feeding `v` into their geometry (a carriage at `x + v.carriage`, a needle at angle `v.tip`). `check` fails a figure whose part count changes.
- `first: true` lands a part first in its stage without changing paint order (a plate before the feet it covers).
- `paint: '#hex'` colours a solid: face, top and four shades derived from it (the red typewriter). Keep one painted colour unless the brief says otherwise; the rest stays the kit's paper and greys.
- Lines, dots and text attach to the last solid and move, fade and sort with it.
- Start from the anatomy skill's own guidance for the object itself: `~/.agents/skills/anatomy/references/craft.md` (parts, density, shading, line rules) and its 8 examples. They teach the drawing; this lane only moves it.

## Shots (in a scene's run(), then ANAT.commit last)
```js
build(root, S) { S.fig = ANAT.mount(root, 'espresso', { x, y, w, theme: 'light' }); }
run(t, b, S) {
  ANAT.camera(S.fig, t, [                                 // tumble / macro / hero are keys of one camera track
    [-0.5, { ...ANAT.TUMBLE }],                           // off-axis, small, rolled: the first key of a tumble-in
    [0.1, { ...ANAT.HERO }, 'heavy'],                     // settles to the rest pose
    ['gauge', ANAT.macro(F.gauge, 3.4, [W * 0.4, H / 2]), 'snappy'],   // whip to a detail: zoom 3–5 reads as macro
    ['pull', { ...ANAT.HERO, zoom: 0.84 }],               // room for the explode
    ['snap', { ...ANAT.HERO }],
  ]);
  const A = ANAT.assemble(S.fig, t, { stages: ['s_body', …], step: 0.125 });   // → { landed, total, stageName, perStage }
  ANAT.operate(S.fig, { lever: C.trk(t, [['hook', 0], ['pull_shot', 1]]) });
  ANAT.explode(S.fig, t, { at: 'apart', back: 'snap', stagger: 0.08 });
  ANAT.commit(S.fig);
}
```
| Shot | How | House rule it serves |
|---|---|---|
| **assemble** | parts land stage by stage on eighths (`step`), from above or along their explode vector (`from: 'explode'`); returns the live count | the launch film's build; a counter that is the model, not decoration |
| **tumble** | first camera key `ANAT.TUMBLE` (az +150°, el +26°, roll −22°, zoom 0.62) springs to `HERO`; the figure is re-projected every frame, so it is a real turn with real shading | hook in the first second; motion blur from render.mjs sells the weight |
| **macro** | `ANAT.macro(focus, zoom, to)` on `snappy`: a whip into the real vectors, sharp at any zoom; strokes thin as `zoom^0.45` | something new every 2–4 s; real detail, never redrawn |
| **operate** | control values from `C.trk` on beats feed `draw`; readouts come from the same numbers | every number shown comes from the model that moves the parts |
| **explode / snap** | `explode({ at, back })`: assemblies leave staggered on `default`, return on `snappy` | the signature teardown; the snap is the hit |
| **hero** | `ANAT.HERO` (rest pose, zoom 1), plus your own framing (`zoom`, `to`); set `timeline.poster` on the settled frame | the poster is the settled signature frame |

Sound: one `tick` per landing part (`{ at, to, every: step }` per stage), a `click` per stage, `whoosh` on whips and the explode, `thump` on the snap, a `click` per mechanism stop.

## Determinism (what broke, and what the lane does about it)
- The kit's halo uses a CSS `filter: blur()` plus a CSS transform: cached pixels across frames. The lane draws halos and any inline blur through SVG `feGaussianBlur` filters.
- The kit's `flow` and `pulse` CSS animations and the examples' `requestAnimationFrame`, `setTimeout` and `Math.random` are not used: motion comes only from `t` through `camera`, `assemble`, `explode` and `operate`.
- Partial repaints leave edge anti-aliasing that depends on the previous frame: `commit` dirties the whole svg every frame.
- The 3D turn runtime (`kit/turn.mjs`) sorts depth keyed by the previous frame's order, so it is not used for film; the lane's tumble re-projects the prisms instead.
- In your film's own chrome: never animate `transform: scale()` from exactly 0 (draw bars with width or `clip: inset()`), and keep `pick(wide, square, tall)` in that order.
Run `node scripts/render.mjs --verify --all` after adding a figure: it must report every probe identical.

## Limits
- Prisms extruded along z, so a tumble turns about the vertical axis and tilts elevation (5°–85°), plus a screen roll. A free rotation about any axis (a part flipping over) needs the anatomy skill's 3D mode, which is not film-safe yet.
- No shaders in the lane yet (the kit's WebGL layer integrates state over time in its examples).
- A figure of ~40 parts draws in ~10 ms; a 250-part figure still renders fine offline but `check` reports the cost.
