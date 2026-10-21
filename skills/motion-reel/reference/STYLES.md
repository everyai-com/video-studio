# Styles: the director's catalogue

Fifty visual styles, each written so it can be picked in one read and executed in this kit's lanes, springs and beats. A style is the **world around the product**: it sets palette, type treatment, layout, motion grammar, texture and sound. It never replaces the product's real UI, logo or fonts.

All sizes are at 16:9, 1920×1080. Shot lengths are in beats on the measured grid (`beats.json`); one bar = 4 beats. Spring presets are `lib/motion.js`: snappy (~1.5 % overshoot), default (~0.5 %), heavy (none), playful (~20 %, mascots only). Cut types are the EDL's: `hard`, `match`, `whip`, `wipe`, `push`. SFX names are `sfx.mjs`'s: pop, click, tick, whoosh, riser, thump, shutter.

## 1. How the director picks a style

1. **Read the brief for five things:** the product (UI, physical object, idea, platform), the audience (developers, investors, consumers, designers), the platform (X autoplay at phone size, LinkedIn, a keynote screen), the brand's own look (measured tokens, mark, faces from `capture.mjs`), and the one feeling the film must leave.
2. **Shortlist 3 candidates**, one sentence each on why it fits *this* brief, and put them in `docs/inspiration.md` beside the directions (step 2). A style that only fits "tech in general" is not a candidate. Prefer the one closest to the brand's own look: a brand that is already Swiss gets Swiss pushed further, not Memphis.
3. **The style never overrides real assets.** Real UI is captured and shown as is; the real logo and the real display and UI faces stay. The style's palette yields to the brand's tokens wherever they conflict (each entry says how). The style's type advice applies to the type the film adds, set in the brand's faces; a style's "type class" only picks which of the brand's weights, cases and spacings to use, or a face for a brand that has none.
4. **Write it down** in `docs/treatment.md` as a `Style:` block (snippet at the end): the style, the lane per shot, the palette mapping, and the bans it lifts.
5. **Ban-lift rule.** The house bans (CLAUDE.md, RULES.md "Look") are against *unchosen defaults*. A style may lift a named ban only when it is the film's declared style, and only the bans listed under **Lifts** in its entry, and only as that style's own grammar, never as decoration. Glitch lifts "glitches" because the glitch is how its shots cut and reveal; Particles lifts "particle bursts" because particles are its material and they form the product's own mark. Everything else in the ban list still holds. **Never lifted by any style:** everything fading in, crossfades between shots, bouncy easing on UI, dead time, pure-opacity enters or exits, redrawn real UI, and more than one accent unless the brief says so.
6. **Mixing:** one style per film, plus at most one accent technique borrowed from another style when the treatment names it (for example Swiss + a brush-lane marker circle on the key number). An accent technique appears in at most two shots and never lifts its source style's bans.
7. **Lane honesty.** If the kit can only approximate a style (marked **Approximate** below), say so in the direction and pitch the closest faithful version, not the reference's look.

## 2. Quick pick

| # | Style | Best for | Lanes | Energy |
|---|---|---|---|---|
| 1 | Swiss style | dev tools, infra, fintech, design tools | engine, clayzo | medium |
| 2 | Kinetic type | launch announcements, manifestos, one-claim films | engine | high |
| 3 | Pop art | consumer apps, food and drink, creator tools | engine, clayzo | high |
| 4 | Flat 2D | explainers, onboarding, B2B SaaS | engine, clayzo | medium |
| 5 | Clay 3D | consumer and kids' apps, friendly hardware, mascots | anatomy, clayzo, engine | medium |
| 6 | Glassmorphism | AI features, OS-level tools, premium SaaS | clayzo, engine | calm |
| 7 | Y2K chrome | music, fashion, Gen-Z consumer, creative tools | clayzo, engine | high |
| 8 | Synthwave | games, audio tools, retro-tech launches | engine, clayzo | high |
| 9 | Risograph | indie tools, publishing, studios, events | clayzo, engine | medium |
| 10 | Paper collage | marketplaces, community, education, nonprofits | engine, brush | medium |
| 11 | Glitch | security, data, music, dev tools with an edge | engine, clayzo | high |
| 12 | Particles | AI and data platforms, logo reveals, networks | engine, clayzo | medium |
| 13 | Neobrutalism | dev tools, no-code, indie SaaS, newsletters | engine | high |
| 14 | Bauhaus | design tools, architecture, education | engine, clayzo | medium |
| 15 | Memphis | creator tools, events, playful consumer | engine, clayzo | high |
| 16 | Vaporwave | music, nostalgia campaigns, art drops | engine, clayzo | calm |
| 17 | Pixel art | games, dev tools, retro features, indie launches | engine, clayzo | medium |
| 18 | Isometric | hardware, infra diagrams, logistics, "how it works" | anatomy, engine | medium |
| 19 | Low poly | games, maps, travel, data landscapes | engine, anatomy | medium |
| 20 | ASCII art | CLIs, terminals, dev infra, security | engine | medium |
| 21 | Frutiger Aero | wellness, cloud sync, consumer utilities | clayzo, engine | calm |
| 22 | Op art | audio, optics, fashion, brand idents | clayzo, engine | high |
| 23 | Cel shading | games, animation tools, hardware with character | anatomy, engine | medium |
| 24 | Art Deco | finance, hospitality, premium launches, anniversaries | engine, clayzo | calm |
| 25 | Neumorphism | settings, smart-home, audio controls, calm utilities | engine | calm |
| 26 | Stained glass | brand idents, culture, faith-adjacent, light products | clayzo, engine | calm |
| 27 | Film noir | security, investigations, mysteries, legal tech | clayzo, engine | calm |
| 28 | Aurora gradient | AI, wellness, climate, ambient products | clayzo, engine | calm |
| 29 | Blueprint | hardware, engineering, infra, "how it's built" | anatomy, brush, engine | medium |
| 30 | Graffiti | streetwear, music, youth, creator platforms | brush, engine | high |
| 31 | Split-flap | travel, status pages, release notes, live data | engine | medium |
| 32 | Watercolor | food, travel, wellness, books, gentle consumer | brush | calm |
| 33 | Sci-fi HUD | analytics, monitoring, security, mobility | engine, clayzo | high |
| 34 | Origami | logistics, packaging, education, paper products | engine | medium |
| 35 | Manga | games, creator tools, fandom, youth apps | brush, engine, clayzo | high |
| 36 | Psychedelic | music, festivals, art drops, wellness-curious | clayzo | high |
| 37 | Infographic | investor films, reports, analytics, explainers | engine, clayzo | medium |
| 38 | Woodcut | craft brands, food, publishing, heritage | brush, clayzo | calm |
| 39 | Neon sign | nightlife, food, gaming, open-late launches | clayzo, engine | medium |
| 40 | Mid-century | travel, furniture, finance, heritage consumer | engine, clayzo | medium |
| 41 | Topographic | maps, outdoors, climate, geodata, mobility | engine, brush, clayzo | calm |
| 42 | Cross-stitch | craft, family, community, small-business tools | engine | calm |
| 43 | Skeuomorphism | audio tools, hardware companions, tactile apps | anatomy, engine | medium |
| 44 | Tilt-shift | cities, logistics, travel, scale stories | anatomy, clayzo | calm |
| 45 | Pencil sketch | design tools, product origin stories, explainers | brush | calm |
| 46 | Art Nouveau | beauty, tea, botanics, premium craft | brush, clayzo | calm |
| 47 | Bento grid | feature roundups, release films, platform launches | engine | medium |
| 48 | Grunge | music, streetwear, games, punk-voiced brands | brush, engine, clayzo | high |
| 49 | Surrealism | brand films, AI image tools, campaigns | engine, clayzo | medium |
| 50 | Line art | explainers, health, B2B with a light touch | clayzo, brush, engine | calm |

## 3. The styles

### 1. Swiss style
- **Look:** an asymmetric grid, flush-left grotesk at extreme scale contrast, flat fields of one colour, rules and numbers as structure.
- **Best for:** dev tools, infrastructure, fintech, design tools. **Avoid for:** kids' apps, anything that must feel warm or handmade.
- **Palette:** `#F2F0EB` paper · `#111111` ink · `#E4301C` accent · `#8A8A85` secondary text. The brand accent replaces the red; keep ~5 % accent by area.
- **Type:** neo-grotesk 700 at −0.04 em for heads (180–260 px), 500 at −0.01 em for labels (32–40 px), tabular figures; flush left at x = 120, ragged right, never centred.
- **Layout:** 12 columns, 120 px margins, 24 px gutters, 8 px baseline; headline spans 7–9 columns; one hairline rule (2 px) per frame at most.
- **Motion:** heavy on type, default on fields and rules, snappy on numbers; shots 4–8 beats; cuts `hard` on bar lines and `wipe` along a grid column; camera static or a 1.00 → 1.04 push.
- **Signature moves:** *Column wipe* (a flat accent field wipes across exactly 4 columns and leaves the headline in its place); *Scale jump* (a 40 px label becomes the 240 px head on a hard cut, same x); *Rule draw* (a 2 px rule draws to the next column edge on the hit).
- **Build:** engine: TYPE.rise on a measured grid, rules as `clip: inset()` bars, fields as divs; real UI sits in a grid cell at true scale. Clayzo `overlay` only for the logo ending.
- **Sound:** minimal techno or click-house, 118–126 BPM; shutter on cuts, tick on rules, thump only on the lockup.
- **Lifts:** none.
- **Pitfalls:** centring anything ("Swiss" with a centred head is a template); using four colours, which turns grid into dashboard.

### 2. Kinetic type
- **Look:** the words are the picture: big type that rises, stacks, scales and re-sets on every beat, with the product appearing as a word.
- **Best for:** launch announcements, manifestos, one-claim films, hiring. **Avoid for:** feature-dense demos where UI must be read.
- **Palette:** `#0E0E0E` field · `#F5F5F0` type · brand accent on the key word only · `#2A2A2A` ghost layer. Brand tokens replace all but the field-vs-type contrast (≥ 12:1).
- **Type:** the brand display face at 700–900, −0.03 to −0.05 em, 160–320 px; one line at a time, ≤ 5 words; sentence case.
- **Layout:** left edge at x = 120; lines sit on 3 fixed baselines (y = 380 / 600 / 820) so swaps share positions; at most 2 lines on screen.
- **Motion:** heavy on every word (TYPE.rise, masked, ≥ 140 % below the mask); per-word hits on eighths; swaps sequential with exit 30 % faster; shots 2–4 beats; cuts `hard` and `match` (a word becomes the next word's box); camera `heavy` push-ins of 1.00 → 1.08 per bar.
- **Signature moves:** *Word swap* (one word changes while the line holds, the box retargets width with `track()`); *Stack slam* (three words land on three baselines on three eighths); *The product as a word* (the logo takes a word's slot and size, then locks).
- **Build:** engine: `TYPE.line`/`TYPE.rise`, `Motion.track` for the box width, `C.spHit` per word with a pop; `--reading` must pass every line.
- **Sound:** driving drums with a vocal chop or none, 120–140 BPM; pop per word at 0.45–0.6, thump on the product word.
- **Lifts:** none.
- **Pitfalls:** pulling lines before their reading time (pace comes from cuts, not early exits); type on a gradient, centred.

### 3. Pop art
- **Look:** flat primaries, Ben-Day halftone dots, thick black outlines, comic panels and one shouted word.
- **Best for:** consumer apps, food and drink, creator tools, social features. **Avoid for:** security, finance, healthcare.
- **Palette:** `#FFE600` yellow · `#E8202A` red · `#1E5BD8` blue · `#111111` outline · `#FFF8E7` paper. Counts as one accent system only when the brief allows multi-colour; otherwise map to the brand accent at 100 / 60 / 30 % tints plus black.
- **Type:** condensed grotesk 800–900 uppercase at 0 em, 200–300 px, in a burst or panel; captions in a rounded sans 600 at 36 px in a white box with a 6 px black stroke.
- **Layout:** 2–4 panels with 16 px black gutters, panels tilted ±2–4°; halftone dots 12–18 px pitch at 1080.
- **Motion:** snappy on panels and bursts, heavy on the shouted word; shots 2–4 beats; cuts `hard` and `push` (the next panel slides over); camera snap-zooms 1.0 → 1.15 on hits.
- **Signature moves:** *Halftone flood* (dots grow from 0 to full pitch outward from the hit point, revealing the next colour); *Panel slam* (the real UI screenshot lands in a panel with a 6 px outline on the downbeat); *Burst word* (a star polygon with the key word pops on the accent).
- **Build:** clayzo for the halftone flood and burst (`star`, `dithering` or a dot `repeater` with radius driven by distance from the front); engine for panels holding real UI; outlines are SVG strokes, never filter shadows.
- **Sound:** surf or garage-funk, 110–130 BPM; pop on panels, thump on the burst, shutter on cuts.
- **Lifts:** none.
- **Pitfalls:** redrawing the product UI as a comic (the UI stays real inside the panel); halftone too fine (< 8 px) so it moirés on phones.

### 4. Flat 2D
- **Look:** vector shapes with no gradients, rounded geometry, a small set of icons and objects that build ideas on a clean field.
- **Best for:** explainers, onboarding, B2B SaaS, fintech basics. **Avoid for:** premium or luxury briefs; anything that needs physical weight.
- **Palette:** `#F7F7FA` field · `#1C1C28` ink · brand accent · `#DADAE5` neutral shapes · `#FFFFFF` cards. Brand tokens replace everything; neutrals derive from the brand's ink at 10–20 %.
- **Type:** geometric or humanist sans 600 at −0.02 em, heads 120–160 px, body 36–44 px.
- **Layout:** 8 px grid, corner radius 16–24 px everywhere, objects at 1/3–1/2 frame height, generous 160 px margins.
- **Motion:** default on shapes, snappy on icons and checks, heavy on heads; grow-out-of-something enters (0.85 → 1 with opacity in ≤ 4 frames); shots 4–6 beats; cuts `match` on shapes (a circle becomes the next shot's avatar) and `push`; camera static.
- **Signature moves:** *Shape relay* (one shape morphs into the next object across a match cut); *Build-a-diagram* (nodes land in sequential hand-off, connectors draw between them); *Icon to UI* (an icon grows into the real UI card).
- **Build:** engine SVG for shapes, `Motion.track` for morphs, real UI cards captured; clayzo path morphs when vertex counts match and draw-on connectors (`trim`).
- **Sound:** light marimba-pop or plucks, 100–118 BPM; pop on shapes, click on checks.
- **Lifts:** none.
- **Pitfalls:** stock-illustration people with no face; every object entering the same way (vary verbs per shot).

### 5. Clay 3D
- **Look:** soft, matte, slightly lumpy forms with rounded bevels, warm studio light, contact shadows and fingerprint texture.
- **Best for:** consumer and kids' apps, friendly hardware, mascots. **Avoid for:** enterprise security, finance, anything precise.
- **Palette:** `#F3E9DC` backdrop · `#E9765B` clay accent · `#F5C76A` secondary clay · `#3C2F2F` shadow tone. Brand accent becomes the clay colour; keep one painted colour, the rest neutral clays.
- **Type:** rounded sans 700 at −0.01 em, 120–180 px, set in the engine beside the object, never "clay type".
- **Layout:** one hero object at 45–60 % of frame height on a seamless floor; horizon at 62 % height.
- **Motion:** heavy on the object landing, default on camera; playful only on a mascot character; shots 4–8 beats; cuts `hard` and `match` on silhouette; camera slow `default` orbit-like tumble.
- **Signature moves:** *Squash land* (the object drops and settles with heavy, no bounce, contact shadow tightening); *Assemble the toy* (parts land stage by stage); *Mascot wave* (playful, the one place overshoot shows).
- **Build:** **Approximate.** No true 3D or sculpted clay in the kit. Closest faithful version: anatomy figures with `paint` (four-tone shading reads as matte clay), generous `bevel` (2–3), `halo` contact shadows, tumble and assemble; add clayzo `depth-blur` on a backdrop copy and a seeded low-amplitude grain for the matte. Say "claymation-lite isometric" in the direction.
- **Sound:** pizzicato and soft percussion, 96–112 BPM; thump (low, soft) per landing, pop on parts.
- **Lifts:** none.
- **Pitfalls:** glossy highlights (clay is matte); promising real 3D clay renders the kit can't make.

### 6. Glassmorphism
- **Look:** frosted, refractive panels floating over real UI and colour, thin bright rims, depth from blur and parallax.
- **Best for:** AI features, OS-level tools, premium SaaS, privacy features. **Avoid for:** flat or brutalist brands; films with no structure behind the glass.
- **Palette:** `#0B0D12` deep field · `#E9ECF2` rim and type · brand accent as the light behind · `rgba(255,255,255,0.08)` panel tint. Brand accent drives the colour behind the glass.
- **Type:** the brand UI face 600 at −0.02 em, 96–140 px heads; labels on glass ≥ 32 px with ≥ 4.5:1 contrast against the blurred field.
- **Layout:** the real UI screenshot at 70–90 % frame width as the structure; 1–2 glass panels at most, radius 28–40 px.
- **Motion:** default on panels, snappy on the lens, heavy on camera; shots 4–8 beats; cuts `match` (the lens carries across) and `whip`; camera 2.5D parallax, glass moving 1.3× the UI.
- **Signature moves:** *Lens pass* (a round lens slides across the real UI, refracting it, snappy stop on the feature); *Spotlight scrim* (alpha-inverted matte dims everything but the glass); *Frost lift* (a panel rises off the UI with depth blur growing behind it).
- **Build:** clayzo `glass` and `refraction` over the real screenshot, matte scrim, accent rim; never CSS `backdrop-filter`. Engine holds the UI and type.
- **Sound:** airy pads and soft sidechained keys, 90–110 BPM; whoosh on the lens (peaks on landing), click on the stop.
- **Lifts:** none.
- **Pitfalls:** glass over a flat fill (a grey slab); stacking 4+ panels so nothing reads.

### 7. Y2K chrome
- **Look:** liquid chrome type and blobs, iridescent foil, star sparkles, bubbly pills and a lot of shine.
- **Best for:** music, fashion, Gen-Z consumer, creative tools. **Avoid for:** B2B, health, anything that must feel trustworthy and sober.
- **Palette:** `#C9D2DC` chrome mid · `#F7F9FC` highlight · `#3A4250` chrome shadow · `#B6A3FF` iridescent tint · `#0A0A12` field. Brand accent becomes the iridescent tint.
- **Type:** the brand display face; add chrome only to the 1–3 hero words at 220–320 px; captions stay flat white 600 at 36 px.
- **Layout:** centre-weighted object with type flush left; sparkles ≤ 3 per frame, 24–48 px.
- **Motion:** heavy on chrome objects, snappy on sparkles (one quick scale pop, no twinkle loops), default camera; shots 2–4 beats; cuts `whip` and `hard`; camera 2.5D orbit ±12°.
- **Signature moves:** *Chrome pour* (the wordmark floods in chrome from a front); *Liquid blob merge* (two blobs weld into the logo via blur-into-threshold); *Highlight sweep* (one specular band crosses the type on the accent).
- **Build:** **Approximate.** No environment-mapped reflections. Closest: clayzo `custom-sksl` gradient-mapped chrome (a banded 5-stop ramp warped by a seeded noise normal) or `mesh-gradient` clipped to type; gooey weld from `blur` → threshold. Real logo via `K.svg`.
- **Sound:** bubbly synth-pop or UK garage, 128–140 BPM; pop on sparkles, whoosh on sweeps, thump on lockup.
- **Lifts:** none (sparkles are pops, not particle bursts; no spins).
- **Pitfalls:** chrome on everything, including captions; a spinning logo.

### 8. Synthwave
- **Look:** a neon perspective grid floor, a striped sunset sun, magenta-cyan gradients, chrome or outlined type, night sky.
- **Best for:** games, audio tools, retro-tech launches, events. **Avoid for:** sober B2B, health, finance.
- **Palette:** `#0D0221` night · `#FF2E88` magenta · `#21D4FD` cyan · `#FFB86B` sun · `#F5F5F5` type. Brand accent replaces magenta; cyan only if the brief allows two.
- **Type:** wide or extended sans 800 uppercase at +0.04 em, 140–220 px, or an outlined 4 px stroke version; never script.
- **Layout:** horizon at 55 % height, sun centred on the horizon at 40 % frame height, grid with 12 vanishing lines; product UI floats above the horizon at 50 % width.
- **Motion:** default on camera, heavy on type and sun, snappy on grid pulses; grid scrolls toward camera at 1 tile per beat; shots 4–8 beats; cuts `hard` on bars and `wipe` behind a horizon line; camera dolly forward.
- **Signature moves:** *Sunrise lockup* (the sun rises behind the horizon line, slats opening, logo lands on its centre); *Grid pulse* (a line of light runs down the grid on each kick); *Horizon wipe* (the next shot rises from behind the horizon).
- **Build:** engine canvas: grid lines projected in closed form (z = (t × speed + i) mod n), sun slats as clip rects; glow on the grid and sun via clayzo `blur` layer (never CSS filter); real UI in the engine.
- **Sound:** synthwave with gated snare, arpeggiated bass, 96–118 BPM; riser into the sunrise, thump on lockup, shutter on cuts.
- **Lifts:** centered title on a gradient (only the logo lockup on the sun, once per film).
- **Pitfalls:** glow on the product's UI chrome (glow stays on the world); a 60-second scroll with nothing new every 2–4 s.

### 9. Risograph
- **Look:** two or three spot inks overprinting, grain, slight misregistration, dot or stochastic dither, uncoated paper.
- **Best for:** indie tools, publishing, studios, events, newsletters. **Avoid for:** glossy premium, OS-level polish.
- **Palette:** `#F4EFE6` paper · `#FF48B0` fluorescent pink · `#0078BF` blue · `#FFE800` yellow; overprints multiply. With a single-accent brand, use accent + black ink only.
- **Type:** grotesk 700 at −0.02 em, 140–200 px, printed in one ink; captions 36 px in the second ink.
- **Layout:** poster grid, large shapes bleeding off one edge, ink layers offset 2–4 px from each other.
- **Motion:** default on ink layers, heavy on type, snappy on stickers; layers land on successive eighths (each ink as its own pass); shots 4–6 beats; cuts `hard` and `wipe` (a new ink floods); camera static with 1.00 → 1.03 drift.
- **Signature moves:** *Print pass* (ink layers land one by one, each misregistered 3 px, then settle to 1 px); *Ink flood* (a full-frame overprint flood inverts the frame); *Duotone UI* (the real UI screenshot printed as two inks).
- **Build:** clayzo `duotone` and `dithering` on the screenshot copy, grain as `custom-sksl` seeded noise; misregistration as per-layer offsets from `K.track`; real UI stays crisp in at least one shot.
- **Sound:** lo-fi beat, tape hiss, 84–100 BPM; shutter on passes, tick on dither steps.
- **Lifts:** none.
- **Pitfalls:** grain that boils every frame (seed it by layer, not by frame, unless boil is chosen at 8 fps); misregistration so large the UI is unreadable.

### 10. Paper collage
- **Look:** cut and torn paper, visible fibres and shadows, cut-out photos, tape and staples, layers at slight angles.
- **Best for:** marketplaces, community, education, nonprofits. **Avoid for:** dev tools, security, AI infra.
- **Palette:** `#EFE6D8` kraft · `#FAF7F0` white stock · brand accent as coloured paper · `#2B2B2B` ink · `#C9B79C` tape. Brand accent is the one coloured stock.
- **Type:** the brand display face cut from paper (letter blocks with 6 px drop shadows), 140–200 px; captions on torn strips at 36 px.
- **Layout:** 3–5 layers per frame, rotated −4 to +4°, each with a 2–8 px offset shadow; real UI as a "printed" card with a paper edge.
- **Motion:** default on pieces, snappy on tape and staples; pieces arrive from off-frame like a hand placing them (one piece per eighth); shots 4–6 beats; cuts `push` (a new sheet slides over) and `match`; camera static, slight 1° roll drift.
- **Signature moves:** *Hand placement* (pieces land and settle with a shadow that tightens); *Tear reveal* (a torn edge wipes away to the next layer); *Tape lock* (two strips of tape snap on the real UI card on the hit).
- **Build:** engine: seeded torn-edge polygons (mulberry32 jitter along the edge), paper fibre texture painted once on canvas, offset SVG shadows; brush `mass` for paper grain on large sheets.
- **Sound:** acoustic guitar or kalimba with paper foley, 90–110 BPM; tick for paper, click for staples, shutter for tears.
- **Lifts:** none.
- **Pitfalls:** clip-art cut-outs with no shadows (looks pasted); a texture so busy the real UI can't be read.

### 11. Glitch
- **Look:** datamosh slices, RGB channel splits, pixel sort and blocky compression artefacts used as structure.
- **Best for:** security, data products, music, dev tools with an edge. **Avoid for:** wellness, finance trust films, healthcare.
- **Palette:** `#050505` field · `#F2F2F2` type · brand accent · `#FF003C` / `#00F0FF` channel split (only during a glitch, ≤ 4 frames). With a strict one-accent brand, split into accent and white only.
- **Type:** mono or grotesk 700, 140–220 px, crisp between glitches; captions 36 px.
- **Layout:** full-bleed UI with horizontal slices of 8–64 px height.
- **Motion:** glitches are cuts and reveals: 2–6 frames on a beat or half-beat, then a clean hold of ≥ 1 beat; snappy on anything after; shots 2–4 beats; cuts `hard` through a glitch frame; camera hard reframes.
- **Signature moves:** *Slice cut* (the outgoing shot shatters into 12 seeded slices offset ±120 px for 3 frames, the incoming resolves); *Corrupt reveal* (the real UI resolves from pixel blocks 64 → 1 px); *Channel lock* (RGB split collapses onto the logo on the thump).
- **Build:** engine canvas: slices drawn from a cached frame image with offsets from `C.mulberry32(seed + beatIndex)`, never per-frame randomness that changes with seek order; clayzo `pixelation` for the block resolve.
- **Sound:** glitch-hop or broken techno, 120–150 BPM; shutter on glitch cuts, tick bursts, thump on lock.
- **Lifts:** glitches (only as cuts and reveals on beats; max 1 per bar; never over a must-read line during its hold).
- **Pitfalls:** constant glitching (reads as broken, not designed); glitching the reading time away.

### 12. Particles
- **Look:** thousands of points that flow, gather into the mark or the data, and disperse; depth by size and alpha.
- **Best for:** AI and data platforms, logo reveals, networks, scale stories. **Avoid for:** UI-heavy demos, warm handmade brands.
- **Palette:** `#06070B` field · `#EDEFF5` particles · brand accent on 5–10 % of particles · `#3A4058` far particles. Brand accent replaces the hot particles.
- **Type:** the brand display face, 140–200 px, set in the engine next to the formation, never made of particles below 160 px.
- **Layout:** formation at 50–70 % of frame height; type in the left third.
- **Motion:** every particle is a closed-form spring from its seeded origin to its target (sampled from the real SVG mark or the data), staggered by distance; heavy for the gather, default for drift; shots 4–8 beats; cuts `match` (the formation becomes the next shape) and `hard`; camera slow 2.5D push.
- **Signature moves:** *Gather to mark* (a field condenses into the real logo on the accent); *Data become dots* (each record a particle that sorts into a chart); *Scatter to UI* (particles disperse and the real UI is underneath).
- **Build:** engine canvas: N ≤ 20 000 particles, positions = `lerp(origin, target, spring(t − delay))` plus `C.noise1` drift, no integration over frames; targets sampled once in `build()` from the logo path.
- **Sound:** granular pads and ticking clocks, 100–124 BPM; riser into the gather, thump on lock.
- **Lifts:** generic particle bursts (only as the material that forms the mark or data; never a celebratory burst).
- **Pitfalls:** a simulated system that differs by seek order (fails `--verify`); particles as confetti.

### 13. Neobrutalism
- **Look:** flat high-saturation fills, thick 4–6 px black borders, hard offset shadows, raw grids and default-looking type.
- **Best for:** dev tools, no-code, indie SaaS, newsletters. **Avoid for:** luxury, wellness, enterprise trust.
- **Palette:** `#FFFDF5` field · `#000000` borders and shadow · brand accent (often a loud yellow, pink or lime) · `#FFFFFF` cards. Brand accent replaces the loud fill.
- **Type:** grotesk or mono 800 at −0.02 em, 160–240 px; labels in mono 600 at 32 px uppercase.
- **Layout:** cards with 4 px borders and 8–12 px hard shadows down-right; 0–8 px radius; strict grid, overlaps allowed only by one card.
- **Motion:** snappy on cards and buttons (press = shadow 12 → 0 px as the card moves 12 px down-right), heavy on type; shots 2–4 beats; cuts `hard` and `push`; camera static.
- **Signature moves:** *Hard press* (the real button presses into its shadow on a click); *Card stack* (cards drop and stack with hard shadows on eighths); *Sticker slap* (a rotated label lands with a snappy stop).
- **Build:** engine: divs, borders, box-shadow with zero blur; real UI framed in a bordered card.
- **Sound:** punchy indie-electronic, 120–132 BPM; click on presses, pop on stickers, shutter on cuts.
- **Lifts:** none (the borders are around cards, not the frame).
- **Pitfalls:** borders around the whole frame (still banned); soft blurred shadows, which ends the style.

### 14. Bauhaus
- **Look:** primary geometry (circle, square, triangle), primary colours, diagonal and orthogonal composition, constructed type.
- **Best for:** design tools, architecture, education, cultural brands. **Avoid for:** playful consumer, AI mystique.
- **Palette:** `#EFE9DD` paper · `#D7261E` red · `#1F4E9A` blue · `#F2B81B` yellow · `#151515` black. On a one-accent brand: accent + black + one grey.
- **Type:** geometric sans 700 lowercase or uppercase, −0.02 em, 160–220 px; captions 36 px; type may rotate 90° on one axis line.
- **Layout:** 3 primary shapes per frame max, one dominant at ≥ 50 % frame height; diagonals at 15° or 45°.
- **Motion:** heavy on shapes and type, default on the camera; shapes slide along their own axis (no spins); shots 4–8 beats; cuts `match` on a shape (the circle becomes a dial in the UI) and `wipe` along a diagonal; camera static.
- **Signature moves:** *Construct* (circle, square, triangle land in sequence and compose the logo's geometry); *Axis slide* (a bar slides along a 15° diagonal and becomes the next frame's rule); *Shape to UI* (a primary shape becomes a real UI control by match cut).
- **Build:** engine SVG; clayzo for constructive draw-ons (`trim`) and boolean shape merges.
- **Sound:** minimal percussion, marimba, 108–124 BPM; thump on large shapes, click on smaller ones.
- **Lifts:** none.
- **Pitfalls:** all three primaries at equal area (busy); shapes rotating for no reason.

### 15. Memphis
- **Look:** squiggles, confetti shapes, terrazzo dots, zigzags, pastel-plus-loud fills, shadows offset in black.
- **Best for:** creator tools, events, playful consumer, social. **Avoid for:** security, B2B finance, healthcare.
- **Palette:** `#FFF4E8` field · `#FF5E9C` pink · `#3EC1D3` teal · `#FFD23F` yellow · `#1A1A1A` linework. One-accent brands: accent + black linework + one pastel tint of the accent.
- **Type:** chunky geometric 800, 160–220 px, slight −3° rotation allowed on one word; captions 36 px.
- **Layout:** pattern confined to ≤ 25 % of the frame (corners or a band); the real UI clear of pattern.
- **Motion:** snappy on shapes (shapes are not mascots: no playful), heavy on type; shapes arrive in a measured irregular order; shots 2–4 beats; cuts `push` and `wipe` with a zigzag edge; camera static.
- **Signature moves:** *Pattern tile-in* (a terrazzo band tiles in as a wave with two rates); *Squiggle underline* (a squiggle draws under the key word on the hit); *Shape cascade* (shapes hand off around the UI card).
- **Build:** engine SVG shapes; clayzo `repeater` tiles and `trim` draw-on squiggles.
- **Sound:** bright funk-pop, 112–128 BPM; pop on shapes, tick on tiles.
- **Lifts:** none.
- **Pitfalls:** pattern behind the UI (unreadable); playful overshoot on everything.

### 16. Vaporwave
- **Look:** pastel gradients, marble busts and palms (fictional, generic), early-OS windows, VHS softness, wide-spaced type, slow drift.
- **Best for:** music, nostalgia campaigns, art drops. **Avoid for:** most product launches; anything needing urgency.
- **Palette:** `#FFB6E6` pink · `#8EE3F5` cyan · `#B79CED` lavender · `#2B1B44` deep · `#FFFFFF` type. One-accent brands: accent tinted to pastel + deep.
- **Type:** wide sans or serif at +0.2 em tracking, 96–140 px; a full-width second line in a wide mono at 40 px.
- **Layout:** centre-weighted objects, type flush left; windows built from scratch (generic bevels, never a real OS's chrome).
- **Motion:** heavy everything, slow: shots 8 beats; cuts `hard` and `wipe` behind a window; camera slow drift 1.00 → 1.06 over 2 bars; VHS tracking band at most twice per film.
- **Signature moves:** *Window stack* (generic dialogs open with snappy in sequence, the last holding the real UI); *Tracking roll* (a 40 px VHS band rolls up the frame on a cut); *Sunset drift* (the field gradient pans 10 % per bar).
- **Build:** engine for windows and type, canvas for the VHS band (seeded per beat); clayzo `pixelation` and `color-matrix` for softness on backdrops only.
- **Sound:** slowed, reverb-heavy, 70–90 BPM; shutter on cuts, soft tick under windows.
- **Lifts:** glitches (VHS tracking bands only, ≤ 2 per film).
- **Pitfalls:** dead time (slow is not static: something new every 2–4 s); imitating a real OS's windows.

### 17. Pixel art
- **Look:** a low-resolution grid with hard pixel edges, limited palette, sprite animation at 8–12 fps.
- **Best for:** games, dev tools, retro features, indie launches. **Avoid for:** premium hardware, luxury.
- **Palette:** a 6–8 colour palette: `#1A1C2C` ink · `#F4F4F4` light · `#94B0C2` mid · brand accent · two ramp shades of the accent. Derive the ramp from the brand accent.
- **Type:** a pixel face at integer scale (8 or 16 px glyphs × 6–10), 96–160 px; the real UI face for any must-read sentence over 6 words.
- **Layout:** world drawn at 320×180 or 480×270 and scaled by 6 or 4 with nearest-neighbour; everything snaps to the art grid.
- **Motion:** positions snap to art pixels; sprites step at 8 or 12 fps from `t` (frame = floor(t × 12)); springs drive positions, then quantise; shots 4 beats; cuts `hard` and `wipe` (pixel dissolve by ordered dither); camera pans in whole art pixels.
- **Signature moves:** *Dither wipe* (a Bayer-pattern wipe in 8 steps); *Sprite walk-in* (a character walks to the real UI and presses it); *Level up* (the logo assembles block by block).
- **Build:** engine canvas at art resolution, `imageSmoothingEnabled = false`, scaled up; clayzo `pixelation` and `dithering` for turning real UI into pixels for one transition (then back to real UI).
- **Sound:** chiptune square and noise channels, 120–150 BPM; pop and tick on blocks, riser into the level up.
- **Lifts:** none.
- **Pitfalls:** mixed pixel scales in one frame; pixelating the real UI for the whole film.

### 18. Isometric
- **Look:** 30° axonometric objects and scenes, crisp facets, consistent light from upper left, clean shadows.
- **Best for:** hardware, infra diagrams, logistics, "how it works". **Avoid for:** pure UI demos, emotional brand stories.
- **Palette:** `#F1F1EE` paper · `#2C2C2C` linework · kit greys for faces · one `paint` colour = brand accent. The kit's four-tone shading derives the rest.
- **Type:** grotesk 700 at −0.03 em, 120–180 px, flush left; counters and readouts in tabular 600 at 40 px.
- **Layout:** object at 55–70 % frame height on the right two thirds; type left; the counter in a fixed slot.
- **Motion:** assemble on eighths (`step: 0.125`), heavy camera to HERO, snappy macro whips, default explode, snappy snap back; shots 4–8 beats; cuts `match` (macro detail → next shot) and `hard`; camera = ANAT.camera keys.
- **Signature moves:** *Tumble-in* (TUMBLE → HERO on heavy in the first second); *Exploded view* (assemblies leave staggered, return on the thump); *Macro readout* (whip to a gauge whose number comes from the same control value).
- **Build:** anatomy lane, natively: figure.js with stages, assemblies, controls, focus; `ANAT.assemble/explode/operate/camera`; engine type and counters.
- **Sound:** precise percussion and mechanical foley, 100–120 BPM; tick per landing part, click per stage, whoosh on explode, thump on snap.
- **Lifts:** none.
- **Pitfalls:** the part list changing between poses (fails `check`); an isometric drawing of UI that exists (capture it instead).

### 19. Low poly
- **Look:** faceted triangle meshes with flat shading per facet, gradient-sampled colour, crisp landscapes or objects.
- **Best for:** games, maps, travel, data landscapes. **Avoid for:** text-heavy explainers, premium fashion.
- **Palette:** `#0F1A2B` deep · `#2E4C6D` mid · `#7FB3D5` light · brand accent on one landmark · `#F5F3EE` type. Facet colours are sampled from a 3–4 stop ramp of the brand palette.
- **Type:** geometric sans 700, 140–200 px, flat colour, never faceted.
- **Layout:** terrain or object fills the bottom 60 %; type on a clear band.
- **Motion:** facets rise into place in a centre-out wave, default; camera heavy, slow flyover; shots 4–8 beats; cuts `hard` and `whip`.
- **Signature moves:** *Facet bloom* (triangles grow out of their centroids, centre-out to the mark); *Flyover* (camera glides over a data terrain where height = the metric); *Pin drop* (an accent pin lands on the landmark on the accent).
- **Build:** engine canvas: seeded points → Delaunay triangulation once in `build()`, colours sampled per centroid, flat Lambert shade from a fixed light; height-field "3D" projected in closed form. Objects: anatomy prisms with `steps` low (6–8) read as low poly. **Approximate** for free 3D rotation (tumble only about the vertical axis).
- **Sound:** ambient electronic with plucks, 96–116 BPM; tick in the bloom, thump on the pin.
- **Lifts:** none.
- **Pitfalls:** triangles so small it reads as noise (keep 40–120 px facets at 1080); a rainbow ramp.

### 20. ASCII art
- **Look:** images, logos and motion made of monospace characters on a terminal grid.
- **Best for:** CLIs, terminals, dev infra, security, open source. **Avoid for:** consumer lifestyle, beauty.
- **Palette:** `#0B0B0B` field · `#D9D9D9` glyphs · brand accent on the key glyphs · `#5A5A5A` dim glyphs. One accent, never rainbow.
- **Type:** the brand mono or an open mono at 600; grid cells 16–24 px at 1080 for imagery; must-read lines at ≥ 36 px.
- **Layout:** a fixed character grid (e.g. 120×45 cells at 16 px); type and imagery snap to cells.
- **Motion:** characters change by luma mapping (` .:-=+*#%@`) each frame from closed-form fields; typing at 16–24 chars per beat; snappy cursors; shots 4 beats; cuts `hard` and `wipe` (a row-by-row scan); camera static, zoom by changing cell size on cuts only.
- **Signature moves:** *Logo from noise* (a seeded glyph field resolves into the real logo's luma); *Terminal truth* (a real CLI command types and its output scrolls); *Scanline wipe* (rows flip to the next scene top to bottom on sixteenths).
- **Build:** engine canvas or DOM grid: sample the logo's luma once into a buffer, map per cell; `TYPE.type` for commands with tick SFX; real terminal output, with fictional hosts and keys.
- **Sound:** dark minimal techno, 120–132 BPM; tick under typing at low gain, click on enter, thump on logo.
- **Lifts:** none.
- **Pitfalls:** showing real tokens or hostnames in terminal output; cells under 12 px (phone mush).

### 21. Frutiger Aero
- **Look:** glossy optimism: sky blues and greens, glassy bubbles, water, clean humanist type, soft reflections.
- **Best for:** wellness, cloud sync, consumer utilities, education. **Avoid for:** edgy, dark or developer-cool brands.
- **Palette:** `#E8F6FF` sky · `#4FB3F6` aqua · `#7ED957` leaf · `#FFFFFF` gloss · `#18324A` type. Brand accent replaces aqua; leaf only when the brief allows two.
- **Type:** humanist sans 600, 120–160 px, sentence case, dark navy on light.
- **Layout:** bright field, 1–3 glossy objects, real UI in a rounded glossy frame at 70 % width.
- **Motion:** default and heavy, gentle; bubbles rise along closed-form paths; shots 4–8 beats; cuts `match` (a bubble becomes a UI icon) and `push`; camera slow 2.5D parallax.
- **Signature moves:** *Bubble to icon* (a glossy bubble grows into the app icon); *Water line* (a refracting water surface rises over the UI); *Gloss pass* (one highlight band crosses the frame on the accent).
- **Build:** clayzo `glass`/`refraction` for bubbles and water over real UI, `mesh-gradient` sky; engine UI and type. Gloss is a specular highlight shape, never a glow.
- **Sound:** bright pads, piano, chimes as pops, 96–112 BPM; pop on bubbles, whoosh on water.
- **Lifts:** none.
- **Pitfalls:** glow around UI chrome; stock-photo nature as filler.

### 22. Op art
- **Look:** high-contrast stripes, checkers and concentric rings that warp to create motion and depth illusions.
- **Best for:** audio, optics, fashion, brand idents. **Avoid for:** long explainers, anything with dense reading.
- **Palette:** `#000000` · `#FFFFFF` · brand accent for one band only. Strictly two values plus one accent.
- **Type:** grotesk 800, 180–260 px, on a solid knockout panel so pattern never sits behind letters.
- **Layout:** pattern fills the frame; the hero cut out as a solid shape; stripe width ≥ 12 px at 1080.
- **Motion:** pattern phase advances on the beat (one stripe per beat), warps follow springs (default); concentric patterns may rotate slowly as the style's grammar; shots 2–4 beats; cuts `hard` on phase inversions; camera static.
- **Signature moves:** *Bulge* (stripes bend around an invisible sphere that becomes the product); *Phase flip* (black and white invert on the downbeat); *Moiré lock* (two patterns slide until they align into the logo).
- **Build:** clayzo `custom-sksl` with uniforms driven by `K.track` (warp centre, radius, phase); engine knockout panels and type.
- **Sound:** minimal techno, pulsing, 124–132 BPM; tick on phase steps, thump on lock.
- **Lifts:** spins (only the slow rotation of a concentric pattern, ≤ 30° per bar).
- **Pitfalls:** stripes under 12 px that alias in H.264 and on phones; photosensitive flicker (no full-frame inversions faster than 3 per second).

### 23. Cel shading
- **Look:** solid forms with two or three flat shade bands, ink outlines, animation-cel clarity.
- **Best for:** games, animation tools, hardware with character, youth brands. **Avoid for:** sober finance, medical.
- **Palette:** `#F7F3EA` field · brand accent as base paint · accent at −18 % and −36 % lightness for shade bands · `#1B1B1B` ink.
- **Type:** chunky rounded or grotesk 800 with a 4 px ink outline, 140–200 px.
- **Layout:** one object at 50–65 % frame height, bold silhouette, speed-line backgrounds allowed in one shot.
- **Motion:** heavy landings, snappy accents, default camera; held key poses for 1 beat (anime-style holds), then snappy changes; shots 2–4 beats; cuts `hard` and `match`; camera tumble then hold.
- **Signature moves:** *Pose hold* (object snaps to a key pose and holds a full beat); *Ink outline draw* (outline draws around the object on eighths); *Shade swing* (the light rotates and shade bands step to new positions).
- **Build:** anatomy lane's four-tone shading is cel shading on isometric solids: `paint` + ink lines; brush `pen` for outlines in a hand-drawn variant. **Approximate** for characters (no rigged 3D bodies); use anatomy for objects, engine SVG for a flat mascot.
- **Sound:** anime-op energy, 140–170 BPM (or half-time 70–85); pop on poses, whoosh on swings.
- **Lifts:** none.
- **Pitfalls:** gradients sneaking into shade bands; outlines that thin to hairlines at phone size (≥ 4 px).

### 24. Art Deco
- **Look:** symmetrical geometry, sunbursts, stepped forms, fine metallic lines, high-contrast serif or geometric caps.
- **Best for:** finance, hospitality, premium launches, anniversaries. **Avoid for:** casual consumer, dev tools.
- **Palette:** `#0F1418` ink · `#C9A45C` gold (accent) · `#EDE6D6` ivory · `#1E3A34` deep green. A non-gold brand accent replaces gold, kept as fine lines.
- **Type:** high-contrast Didone or geometric caps at +0.12 em, 120–180 px; small caps captions at +0.2 em, 32 px.
- **Layout:** strong central axis is allowed for ornament, type still flush left on its panel; 2 px gold lines, stepped frames around the hero object (an ornamental frame, not the video frame).
- **Motion:** heavy and stately; lines draw on (heavy), sunburst rays fan out centre-out; shots 4–8 beats; cuts `wipe` behind a stepped arch and `hard`; camera slow vertical crane 1.00 → 1.05.
- **Signature moves:** *Sunburst fan* (rays draw from the logo outward on sixteenths); *Stepped arch reveal* (an arch opens in 3 steps to the real UI); *Gold line lock* (fine lines converge and frame the wordmark).
- **Build:** engine SVG for geometry; clayzo `trim` draw-ons for gold lines and a banded gradient for metal (no glow).
- **Sound:** big-band swing or orchestral strings, 96–120 BPM; thump on arches, click on lines.
- **Lifts:** corner labels and frame borders (ornamental frames around the hero only; never a border on the video frame edge).
- **Pitfalls:** ornament everywhere so the product shrinks; faux-gold gradients with glow.

### 25. Neumorphism
- **Look:** soft extruded controls in the same colour as the field, defined only by paired light and dark shadows.
- **Best for:** settings, smart-home, audio controls, calm utilities. **Avoid for:** dense dashboards, accessibility-critical reading.
- **Palette:** `#E6E9EF` field · `#FFFFFF` highlight shadow · `#B8BEC9` dark shadow · brand accent on the active state · `#2E3440` type.
- **Type:** rounded sans 600, 96–140 px, high contrast (≥ 7:1); never embossed.
- **Layout:** 3–6 large controls (≥ 200 px), radius 32–48 px, shadows ±12 px offset, 24 px blur.
- **Motion:** snappy presses (shadows flip from outset to inset over 3 frames), default on panels; shots 4 beats; cuts `match` on a control and `push`; camera static, 1.00 → 1.03 push.
- **Signature moves:** *Press in* (a control sinks: outer shadows → inner shadows on the click); *Dial turn* (an extruded dial turns, the accent ring tracks with `Motion.indicator`); *Surface rise* (a control grows out of the field).
- **Build:** engine: box-shadow pairs (static blur radius only; run `--verify`), real UI states where they exist.
- **Sound:** soft clicks and felt percussion, 88–104 BPM; click on presses, tick on dial steps.
- **Lifts:** none.
- **Pitfalls:** low-contrast labels that fail the phone test; restyling the brand's real UI into neumorphism (style the world, not the UI).

### 26. Stained glass
- **Look:** jewel-tone glass cells separated by dark leading, light passing through and shifting.
- **Best for:** brand idents, culture and heritage, light and display products. **Avoid for:** UI demos, fast product tours.
- **Palette:** `#121212` leading · `#1F5FBF` cobalt · `#C62E2E` ruby · `#E3B23C` amber · `#2E8B57` emerald. One-accent brands: accent at 4 lightness steps + leading.
- **Type:** an uncial-leaning or high-contrast serif only for one title; captions in the brand UI face 36 px on a solid panel.
- **Layout:** cells 60–180 px; the logo or object is the central panel; leading 6–10 px.
- **Motion:** light sweeps behind the glass (heavy), cells light up centre-out lagging by distance; shots 8 beats; cuts `wipe` (cells fill with the next image) and `hard`; camera slow push.
- **Signature moves:** *Light through* (a light source sweeps and cells brighten in order); *Assemble the window* (leading draws, then cells fill); *Logo panel* (the central cell is the real mark).
- **Build:** clayzo: Voronoi cells and leading from a seeded `custom-sksl` or path set built in the kit, `trim` for leading draw-on, `refraction` for glass; engine captions.
- **Sound:** choral pads, bells as pops, 70–90 BPM; pop per cell group, thump on the logo panel.
- **Lifts:** none.
- **Pitfalls:** a pastiche of a real church window; too many colours with no light logic.

### 27. Film noir
- **Look:** deep blacks, hard single-source light, venetian-blind shadows, smoke, high-contrast type.
- **Best for:** security, investigations, legal tech, mystery teasers. **Avoid for:** wellness, kids, sunny consumer.
- **Palette:** `#050505` black · `#EDEDED` key light · `#7A7A7A` mid · brand accent on one object only. Monochrome plus accent.
- **Type:** condensed serif or grotesk caps 700, 140–220 px; typewriter mono for evidence labels at 32 px.
- **Layout:** 70 % of the frame in shadow; light slats at 18–24° across the UI; one lit object.
- **Motion:** heavy, slow; light slats slide (default); shots 8 beats; cuts `hard` on bars and `match` on a shape (a magnifier becomes a lens over UI); camera slow 1.00 → 1.08 push.
- **Signature moves:** *Blind light* (slat shadows pass over the real UI, the threat lit in the accent); *Evidence pin* (typed labels land on the case board); *Match strike* (the lockup lit by a single hard source).
- **Build:** **Approximate.** No live-action footage or real actors in the kit (see SKILL.md hybrid branch). Closest: graphic noir: clayzo alpha mattes for light slats over the real UI, `duotone` on backdrops, seeded smoke as low-frequency noise on canvas; engine type.
- **Sound:** muted trumpet, upright bass, brushed drums, 70–90 BPM; shutter on cuts, tick for typewriter.
- **Lifts:** none.
- **Pitfalls:** crushing the UI to black so it can't be read; clichéd detective silhouettes.

### 28. Aurora gradient
- **Look:** slow, luminous colour fields that drift like aurora behind crisp UI and type.
- **Best for:** AI, wellness, climate, ambient products. **Avoid for:** urgent launches, brutalist brands.
- **Palette:** `#05070F` night · brand accent · accent ±25° hue · `#E9EEF7` type. Hues kept within 50° of the accent so the frame reads as one accent.
- **Type:** the brand display face 600 at −0.02 em, 120–180 px, flush left, never centred on the field.
- **Layout:** gradient field behind the real UI at 70 % width; type left third.
- **Motion:** the field drifts slowly (control points on `C.noise1`), product and type do the beat work (heavy type, default UI); shots 4–8 beats; cuts `hard` and `push`; camera 1.00 → 1.05 push.
- **Signature moves:** *Field bloom* (a new colour arrives behind a front, never a ramp across saturated hues); *UI on light* (the real UI rises out of the brightest region); *Aurora sweep* (a band of light crosses on the accent).
- **Build:** clayzo `mesh-gradient` with animated control points; add seeded ±1.5/255 grain to prevent H.264 banding; engine UI and type on top.
- **Sound:** ambient electronica, warm pads, 80–100 BPM; whoosh on sweeps, pop on UI.
- **Lifts:** none (a centred title on this gradient remains banned).
- **Pitfalls:** the banned centred title on a gradient; banding on phones.

### 29. Blueprint
- **Look:** white technical linework on blueprint blue, dimension lines, callouts, grids, a title block.
- **Best for:** hardware, engineering, infra, "how it's built". **Avoid for:** lifestyle, beauty, emotional stories.
- **Palette:** `#1D4F91` blueprint · `#F4F7FB` linework · `#8FB3E0` grid · brand accent on one callout. On a brand with its own blue, use it as the sheet.
- **Type:** technical mono or condensed grotesk caps 500 at +0.06 em, 32–48 px labels; heads 120–160 px.
- **Layout:** 40 px grid at 30 % opacity, dimension lines with arrowheads, title block bottom-right 480×160 px.
- **Motion:** lines draw on (snappy leading edge, default body), dimensions extend then their numbers type; shots 4–8 beats; cuts `match` (a line becomes the next part's edge) and `wipe` along a grid line; camera pans along the sheet.
- **Signature moves:** *Draw the part* (the object's outline draws in 3–4 strokes on eighths); *Dimension call* (a dimension line extends and the real spec types in); *Blueprint to object* (the drawing fills into the anatomy figure).
- **Build:** anatomy figure for the object (line-led theme); clayzo `trim` for crisp white draw-on lines; brush `rotring` for a hand-drafted variant (brush multiplies pigment onto paper, so white-on-blue needs a non-multiply `blend`: verify on a still first, otherwise use clayzo lines).
- **Sound:** precise minimal, pencil-scratch foley, 100–116 BPM; tick on lines, click on dimensions.
- **Lifts:** corner labels and frame borders (the sheet border and title block only).
- **Pitfalls:** fake specs (every number comes from the brief or the figure's controls); hairlines under 2 px.

### 30. Graffiti
- **Look:** spray paint, drips, marker tags, wildstyle letters, wheat-paste posters on brick or concrete.
- **Best for:** streetwear, music, youth, creator platforms. **Avoid for:** enterprise, healthcare, finance.
- **Palette:** `#2A2A2A` wall · brand accent spray · `#F2F2F2` highlight · `#111111` outline. One spray colour plus black and white.
- **Type:** the brand display face for anything to read (140–200 px); the tag is hand-drawn decoration, never the only copy.
- **Layout:** one wall plane, the piece at 60 % width, real UI as a pasted poster.
- **Motion:** strokes reveal along their paths (heavy for long fills, snappy for tags), drips run down after fills; shots 4 beats; cuts `hard` and `whip`; camera handheld-feel drift from seeded noise (≤ 6 px).
- **Signature moves:** *Tag on* (a marker tag writes itself on eighths); *Spray fill* (a spray mass fills the letters from bottom); *Paste up* (the real UI poster slaps onto the wall).
- **Build:** brush lane: `spray` fills, `marker`/`marker2` tags, drips as short strokes revealed after the fill; wall paper colour as the layer paper; engine for the UI poster and copy.
- **Sound:** boom-bap or drill, 85–100 / 140 BPM; spray hiss as tick texture, pop on paste-ups, thump on the piece.
- **Lifts:** none.
- **Pitfalls:** unreadable wildstyle as the only text; drips that start before the paint.

### 31. Split-flap
- **Look:** an airport-style board of mechanical flaps cascading to new characters, clacking.
- **Best for:** travel, status pages, release notes, live data, countdowns. **Avoid for:** soft consumer, illustration-led stories.
- **Palette:** `#141414` board · `#2A2A2A` flap · `#F2F2F2` characters · brand accent on one row. One accent row.
- **Type:** condensed grotesk or mono 700 caps, cells 64×96 to 96×144 px, 6 px gap.
- **Layout:** 3–6 rows × 16–24 columns; the real UI beside or below the board.
- **Motion:** each flap: top half shrinks via clip, bottom half grows (2D only, no CSS 3D), 2–3 flaps per character change, columns cascade left to right on 1/16 beats with a measured irregular order; shots 4 beats; cuts `hard`; camera static or a slow push.
- **Signature moves:** *Board cascade* (a row cascades to the product name on the accent); *Status flip* (a row flips from DELAYED to ON TIME, fictional data); *Count down* (digits roll to the launch date).
- **Build:** engine: per cell two clipped halves, progress from `C.sp(t, b + col/16, 'snappy')`; never animate scale from exactly 0 (use `clip: inset()`).
- **Sound:** mechanical clack as tick at 0.3–0.4 (texture), click per row landing, 100–120 BPM.
- **Lifts:** none.
- **Pitfalls:** every column flipping in lockstep (reads as a font swap); loud clacks over the music.

### 32. Watercolor
- **Look:** transparent washes with blooms and hard drying edges, paper texture, a pencil or ink line under the colour.
- **Best for:** food, travel, wellness, books, gentle consumer. **Avoid for:** dev infra, security, data-dense films.
- **Palette:** `#F6F5F1` paper · brand accent wash · `#5B7C99` cool wash · `#3A2D2A` line. Washes darken by overlap (multiply), so 2–3 pigments are enough.
- **Type:** the brand display face in the engine at 120–160 px on clear paper; never painted text to be read.
- **Layout:** illustration on 60 % of the frame with generous white paper; real UI on a paper card.
- **Motion:** line work draws first (heavy pen pace, 2–4 strokes per contour on successive eighths), washes bloom on `heavy` from `center` or `bottom`; shots 8 beats; cuts `wipe` (a wash floods the next frame) and `match`; camera 1.00 → 1.04 push.
- **Signature moves:** *Sketch then wash* (pencil contour, then the wash blooms in); *Wet-on-wet flood* (a big wash floods and becomes the next scene's paper); *Marker circle* (a brush marker circles a real UI number).
- **Build:** brush lane natively: `stroke` (`2B`, `HB`, `pen`), `fill` with `bleed` 0.2–0.35 and `texture`, `BRUSH.reveal` on beats; engine type.
- **Sound:** piano, strings, light percussion, 72–96 BPM; soft pops on blooms, tick under drawing at low gain.
- **Lifts:** none.
- **Pitfalls:** washes that only fade in (they must bloom or rise); pushing in past 1.5× on a mark (pixels).

### 33. Sci-fi HUD
- **Look:** thin vector readouts, arcs, brackets, scanning reticles and data labels overlaid on a product.
- **Best for:** analytics, monitoring, security, mobility, AI agents. **Avoid for:** warm consumer, craft.
- **Palette:** `#05080C` field · `#E6F1F5` lines · brand accent on targets · `#3C5A66` dim lines. One accent, no rainbow data.
- **Type:** mono or condensed grotesk 500 caps at +0.08 em, 28–40 px labels; heads 120–160 px in the brand face.
- **Layout:** the real UI as the "world", HUD lines 2 px, arcs 120–360 px radius, brackets around targets.
- **Motion:** snappy for reticles and brackets, default for arcs, heavy for heads; readouts type and count from real or fictional-stand-in data; shots 2–4 beats; cuts `hard` and `match` (a reticle carries across); camera snap-zooms on lock.
- **Signature moves:** *Target lock* (brackets close on a UI element on the click, the label types); *Arc sweep* (a radial arc draws to the metric's value); *Scan* (a line sweeps the UI and highlights issues in order).
- **Build:** clayzo `overlay` (arcs, rings, `trim` draw-ons) over engine UI; numbers from `C.trk` so they match the arcs.
- **Sound:** pulsing sci-fi electronica, 110–130 BPM; click on locks, tick on readouts, whoosh on sweeps.
- **Lifts:** glow on UI chrome (on the HUD layer only, never on the product's real UI) and corner labels and frame borders (target brackets and readout labels only, never on the frame edge).
- **Pitfalls:** HUD clutter on every surface; numbers that don't match the arcs.

### 34. Origami
- **Look:** folded paper planes and creases, crisp facets with paper shading, objects that fold into existence.
- **Best for:** logistics, packaging, education, paper and print products. **Avoid for:** dense UI, fast feature tours.
- **Palette:** `#F5F1E8` paper · brand accent paper · accent −15 % and −30 % for folds · `#2B2B2B` type.
- **Type:** geometric sans 600, 120–160 px, flat on paper, flush left.
- **Layout:** one object at 40–60 % frame height on a paper field, folds lit from upper left.
- **Motion:** each fold is one spring (default), folds hand off sequentially; heavy for the final shape; shots 4–8 beats; cuts `match` (the fold edge becomes the next shot's edge) and `wipe` along a crease; camera static.
- **Signature moves:** *Fold into mark* (a square folds 3–4 times into the logo silhouette); *Unfold the plan* (a sheet unfolds into the real UI); *Crease wipe* (the frame folds along a crease to the next scene).
- **Build:** **Approximate.** No free 3D rotation (CSS 3D breaks determinism; anatomy can't flip parts). Closest: engine canvas facets with fold progress mapped to skew + scale-y + per-facet shade (cosine of fold angle), all 2D; run `--verify`.
- **Sound:** koto or pizzicato with paper foley, 84–104 BPM; tick per fold, thump on the final shape.
- **Lifts:** none.
- **Pitfalls:** folds that look like sliding cards (shade must change with angle); too many folds per shot (≤ 4).

### 35. Manga
- **Look:** black ink line, screentone, speed lines, dramatic panel framing, onomatopoeia.
- **Best for:** games, creator tools, fandom, youth apps. **Avoid for:** finance, healthcare, sober B2B.
- **Palette:** `#FFFFFF` paper · `#111111` ink · `#9A9A9A` tone · brand accent on one element per panel.
- **Type:** the brand face for copy in speech-style boxes (36–44 px); onomatopoeia hand-drawn, decorative only.
- **Layout:** 2–5 panels with 12 px gutters and diagonal splits; speed lines converging on the hero.
- **Motion:** snappy panel arrivals, heavy for the hero pose, held key frames of 1 beat; shots 2–4 beats; cuts `hard` and `push` (panel slides); camera snap-zooms 1.0 → 1.25 on impact.
- **Signature moves:** *Speed-line punch* (radial lines snap in as the UI card lands); *Panel break* (the real UI breaks out of its panel border); *Tone reveal* (screentone floods across the background).
- **Build:** brush `pen`/`rotring` ink lines; engine canvas speed lines (seeded angles, fixed per shot); clayzo `dithering` or a dot `repeater` for screentone; real UI in panels.
- **Sound:** J-rock or high-energy electronic, 150–180 BPM; whoosh on speed lines, thump on impacts.
- **Lifts:** none.
- **Pitfalls:** drawing a manga version of the product UI; copying a real series' characters.

### 36. Psychedelic
- **Look:** liquid colour warps, melting type, kaleidoscopes, oil-projection swirls.
- **Best for:** music, festivals, art drops, wellness-curious brands. **Avoid for:** any product that needs trust or clarity first.
- **Palette:** `#3B0A45` deep · `#FF6B35` orange · `#F7C548` gold · `#2EC4B6` teal · `#FBF5F3` type. One-accent brands: accent with 3 hue-near shades.
- **Type:** the brand display face 800 at 160–240 px; warping only on the one display word, never on must-read lines.
- **Layout:** full-bleed warp field; type on a clear knockout or a solid band.
- **Motion:** warp fields flow continuously (default), surges on the downbeat (heavy); kaleidoscope rotation allowed as grammar; shots 4–8 beats; cuts `hard` on bars; camera slow push.
- **Signature moves:** *Melt to logo* (the field warps and settles into the logo); *Kaleido bloom* (the real mark mirrored in 6 segments opens to one); *Oil drift* (colour cells drift and merge on the bassline).
- **Build:** clayzo `custom-sksl` domain-warp shader with `K.track` uniforms (amplitude, phase, centre); engine type and UI.
- **Sound:** psych-rock or acid, 100–124 BPM; riser into surges, thump on settle.
- **Lifts:** spins (kaleidoscope and swirl rotation only).
- **Pitfalls:** melting the product UI; photosensitive strobing (no luminance swings > 3 per second).

### 37. Infographic
- **Look:** clean charts, numbers that count, icons and annotations explaining one claim at a time.
- **Best for:** investor films, reports, analytics, explainers. **Avoid for:** pure brand mood films.
- **Palette:** `#FAFAF8` field · `#1A1A1A` ink · brand accent on the series that matters · `#C9CCD1` other series · `#6B6F76` labels.
- **Type:** grotesk 600 with tabular figures; the number is the hero at 180–280 px; labels 32–40 px; sources at 28 px.
- **Layout:** one chart per shot, axis at x = 120, 8 px grid; annotations with 2 px leader lines.
- **Motion:** bars and lines grow from the axis (default), numbers count with `C.trk` (heavy settle), the accent series last; `Motion.indicator` for highlight bars; shots 4–8 beats; cuts `match` (a bar becomes the next chart's axis) and `hard`; camera static.
- **Signature moves:** *Count and land* (the key number counts on the beat and locks); *Bar to bar* (the hero bar becomes the next shot's frame); *Annotate* (a leader line draws to the insight).
- **Build:** engine SVG/divs with numbers from one data object (the bars and counters read the same values); clayzo `overlay` callouts.
- **Sound:** confident, clean electronic, 100–120 BPM; tick under counts (low), click on landings.
- **Lifts:** none.
- **Pitfalls:** invented numbers (every figure sourced in the brief); five series on one chart.

### 38. Woodcut
- **Look:** carved black relief, gouged white lines, rough edges, one or two ink colours on paper.
- **Best for:** craft brands, food, publishing, heritage, outdoors. **Avoid for:** sleek tech, AI futurism.
- **Palette:** `#EFE7D6` paper · `#141414` ink · brand accent as a second block · `#B8AE98` paper shadow.
- **Type:** a slab or old-style serif 700 at 140–200 px, slightly rough edges allowed on display only; captions in the brand face.
- **Layout:** strong silhouettes, parallel gouge lines following forms, 1–2 colour blocks.
- **Motion:** heavy; blocks print as a press (black lands, then the colour block, misregistered 2 px); gouge lines sweep in like hatching; shots 4–8 beats; cuts `hard` and `wipe` (a new print rolls across); camera static.
- **Signature moves:** *Press print* (the block lands on the paper on the thump); *Carve* (gouge lines sweep across the form on sixteenths); *Two-block lock* (the accent block registers onto the black).
- **Build:** brush `hatch` with `pen` at weight 1.5–2.5 for gouges and `charcoal` masses; clayzo threshold (`color-matrix`) or `dithering` for converting a photo or object to relief.
- **Sound:** acoustic folk percussion, 80–100 BPM; thump on prints, tick on carving.
- **Lifts:** none.
- **Pitfalls:** fine lines that disappear on phones (≥ 3 px gouges); medieval clip-art.

### 39. Neon sign
- **Look:** bent glass tubes glowing on a dark wall, the tube brighter than its halo, ignition flicker.
- **Best for:** nightlife, food, gaming, open-late launches. **Avoid for:** daylight consumer, clinical, finance.
- **Palette:** `#0B0B10` wall · brand accent tube · tube core `#FFFFFF` at 80 % · `#1F1F2A` brick tone.
- **Type:** a monoline script or rounded sans as tubes, stroke 10–14 px at 1080, 160–240 px; captions in the brand face flat.
- **Layout:** one sign at 50–70 % width on a wall; real UI on a phone or card lit by the sign.
- **Motion:** ignition: segments light in sequence, each with a seeded 2–4 frame flicker, then steady; heavy for the full sign; shots 4–8 beats; cuts `hard`; camera slow push.
- **Signature moves:** *Ignite* (tube segments light in order on eighths, the last on the accent); *Lit by the sign* (the UI's edge picks up the accent colour); *Buzz cut* (sign switches off on a hard cut).
- **Build:** clayzo: logo or word as stroked paths (`K.svg`), `trim` for segment order, `blur` copy beneath for the halo; flicker from `K.fn` with a seeded table. Never CSS `filter: blur()`.
- **Sound:** night synth or soul, 90–110 BPM; tick buzz on ignition (low gain), thump on full-on.
- **Lifts:** none (glow belongs to the sign; UI chrome never glows).
- **Pitfalls:** halo brighter than the tube (mud); flicker that never settles.

### 40. Mid-century
- **Look:** flat organic shapes, boomerangs and starbursts, muted warm palettes, grain, optimistic illustration.
- **Best for:** travel, furniture, finance, heritage consumer, home. **Avoid for:** edgy youth, cybersecurity.
- **Palette:** `#F2E8D5` cream · `#D9772B` orange · `#2F6B6B` teal · `#E6B33C` mustard · `#2B2B2B` ink. One-accent brands: accent + cream + ink + one muted neutral.
- **Type:** a geometric or brush-like display face 700 at 140–200 px; captions in the brand face 36 px.
- **Layout:** asymmetric balance, shapes overlapping at 10–20 % opacity steps, grain at 3 %.
- **Motion:** default on shapes, heavy on type; shapes slide and grow on gentle diagonals; shots 4–8 beats; cuts `wipe` (a shape crosses the frame) and `match`; camera horizontal pans.
- **Signature moves:** *Boomerang wipe* (a boomerang shape crosses and carries the next scene); *Starburst stamp* (a starburst lands behind the price or claim); *Shape cascade* (organic shapes hand off into the product).
- **Build:** engine SVG shapes; clayzo grain as seeded `custom-sksl`; brush `mass` for crayon texture on large shapes.
- **Sound:** cool jazz or bossa, 100–120 BPM; pop on shapes, click on stamps.
- **Lifts:** none.
- **Pitfalls:** retro pastiche that hides the product; grain that boils.

### 41. Topographic
- **Look:** contour lines of a terrain or data field, elevation as line density, map labels.
- **Best for:** maps, outdoors, climate, geodata, mobility. **Avoid for:** fast social hooks with no space to breathe.
- **Palette:** `#F3F1EA` paper · `#5E6B5A` contours · brand accent on one contour or route · `#2A2A2A` labels. Dark variant: `#0E1512` field, `#A7B8A3` contours.
- **Type:** condensed grotesk 500 caps at +0.06 em for labels 28–36 px; heads 120–160 px.
- **Layout:** contours every 12–20 px; index contours every 5th at 2× weight; the route or data peak as the accent.
- **Motion:** contours draw on in elevation order (default), the field morphs slowly (heavy, closed-form); route draws snappy leading edge; shots 4–8 beats; cuts `match` (a contour becomes the next shape's outline) and `hard`; camera slow pan 1.00 → 1.06.
- **Signature moves:** *Rising terrain* (contours appear from low to high, the peak is the logo or metric); *Route draw* (the accent route traces across); *Contour morph* (the field reshapes into the next data set).
- **Build:** engine canvas: marching squares over a 2D value-noise field built from `C.mulberry32` (seeded lattice, smooth interpolation), recomputed per frame as a pure function of t; clayzo `trim` or brush `rotring` for a single hero contour.
- **Sound:** ambient with field-recording textures, 80–100 BPM; tick on contour steps (low), thump on the peak.
- **Lifts:** none.
- **Pitfalls:** noise that changes with seek order; real location data that reveals a private address.

### 42. Cross-stitch
- **Look:** a fabric grid with X-shaped stitches building pixel images, visible thread and weave.
- **Best for:** craft, family, community, small-business tools. **Avoid for:** fast tech launches, security.
- **Palette:** `#EFE8DA` aida cloth · brand accent thread · `#3B3B3B` backstitch · 2 accent shades. Thread colours are a 4–6 colour chart.
- **Type:** stitched only for one short word (6–8 cells tall, cells 16–24 px); everything to read in the brand face.
- **Layout:** cell grid 16–24 px at 1080; image 30–60 cells wide; a hoop is allowed as an object, not a frame border.
- **Motion:** stitches land in thread order (row by row, two rates), snappy per stitch (scale 0.8 → 1 with opacity in ≤ 4 frames); backstitch draws last; shots 4–8 beats; cuts `hard` and `push`; camera static.
- **Signature moves:** *Stitch the mark* (the logo stitches in on sixteenths); *Backstitch outline* (a running outline draws the shape); *Thread pull* (one thread draws from the needle to the UI card).
- **Build:** engine canvas: each stitch two short strokes with seeded thread jitter, cloth weave painted once; stitch order from a fixed list.
- **Sound:** acoustic, warm, 84–100 BPM; tick per stitch at texture gain 0.3, pop on completion.
- **Lifts:** none.
- **Pitfalls:** stitches all appearing at once; tiny cells that mush on phones.

### 43. Skeuomorphism
- **Look:** real-world materials and physical controls: brushed metal, leather, glass, knobs, switches, shadows.
- **Best for:** audio tools, hardware companions, tactile apps, pro tools. **Avoid for:** flat brand systems where it fights the real UI.
- **Palette:** `#2B2B2E` dark metal · `#B9BCC2` brushed metal · `#E8E1D3` paper · brand accent as indicator light or LED.
- **Type:** the brand UI face; engraved-looking labels only on drawn objects, 28–36 px caps.
- **Layout:** one device panel at 60–80 % width; real UI shown on the device's screen.
- **Motion:** snappy for switches and buttons, default for knobs (`Motion.indicator` on value), heavy for lids; mechanisms stop at detents; shots 4 beats; cuts `match` on a control and `hard`; camera macro pushes to controls.
- **Signature moves:** *Detent turn* (a knob turns through 3 clicks and the readout follows); *Toggle throw* (a switch flips on the click); *Screen on* (the real UI appears on the drawn device).
- **Build:** anatomy lane for the device (the dial-indicator template is a ready worked example), controls from `ANAT.operate`; engine for the real UI on its screen; seeded brushed-metal texture painted once.
- **Sound:** tactile foley-driven electronic, 96–116 BPM; click per detent, thump on lids.
- **Lifts:** none.
- **Pitfalls:** redrawing the product's own UI in leather; readouts not tied to control values.

### 44. Tilt-shift
- **Look:** a miniature-world illusion: high angle, a thin focal band, blurred foreground and background, saturated toy colours.
- **Best for:** cities, logistics, travel, scale stories. **Avoid for:** UI-first films, close-up product shots.
- **Palette:** saturated scene colours from the figure; brand accent on the hero vehicle or building; `#F4F4F0` type panels.
- **Type:** the brand display face 700 at 120–160 px on a solid panel or clear sky.
- **Layout:** focal band 20–30 % of frame height across the middle; blur ramps above and below.
- **Motion:** objects move in steps like stop-motion toys (default, quantised to 12 fps), camera heavy; shots 4–8 beats; cuts `hard` and `match` (focal band moves to the next subject); camera slow pan.
- **Signature moves:** *Focus rack* (the band slides from the street to the hero object on the beat); *Toy traffic* (vehicles step through a route); *Zoom to real* (the miniature cuts to the real UI tracking the same route).
- **Build:** **Approximate.** No footage layer, so photographic tilt-shift is out. Closest faithful version: an anatomy isometric scene (buildings and vehicles as figures) with clayzo `depth-blur` driven by a band position from `K.track`, slightly boosted saturation.
- **Sound:** music-box or ukulele whimsy, 96–112 BPM; tick on steps, pop on arrivals.
- **Lifts:** none.
- **Pitfalls:** blur so strong nothing reads; promising real tilt-shift footage.

### 45. Pencil sketch
- **Look:** graphite contours and hatching drawing themselves on paper, construction lines, erasure.
- **Best for:** design tools, product origin stories, explainers, founder films. **Avoid for:** fast social hooks needing colour punch.
- **Palette:** `#F6F5F1` paper · `#2A2A2A` 2B graphite · `#8A8A8A` HB · brand accent as one coloured pencil or marker.
- **Type:** the brand face in the engine, 120–160 px; hand lettering only as decoration.
- **Layout:** sketch on 50–70 % of the frame; the real UI appears where the sketch becomes product.
- **Motion:** contours draw at hand pace (heavy, 2–4 strokes per contour on successive eighths), hatching sweeps after; boil 3 at 8 fps on finished lines if chosen; shots 4–8 beats; cuts `match` (sketch → real UI at the same geometry) and `wipe`; camera 1.00 → 1.04 push.
- **Signature moves:** *Sketch to real* (a wireframe sketch match-cuts to the real UI at identical layout); *Hatch shade* (hatching sweeps across a form on the beat); *Accent circle* (a coloured pencil circles the key number).
- **Build:** brush lane natively: `2B`, `HB`, `2H`, `cpencil` strokes, `hatch` with `HB`, `BRUSH.reveal`; engine UI and type.
- **Sound:** acoustic piano or soft beat, pencil foley, 80–100 BPM; tick under drawing at low gain, pop on the real UI.
- **Lifts:** none.
- **Pitfalls:** uniform linear pen speed (looks plotted); a sketch of the UI that stays a sketch instead of becoming real.

### 46. Art Nouveau
- **Look:** whiplash curves, botanical ornament, flowing borders around a central figure, elegant serif or organic letters.
- **Best for:** beauty, tea, botanics, premium craft, culture. **Avoid for:** dev tools, data films.
- **Palette:** `#F1E6CF` cream · `#4F6B4A` sage · `#B5714A` copper · `#2E2A24` ink. Brand accent replaces copper.
- **Type:** an organic display serif 500 at 120–180 px; captions in the brand face 36 px.
- **Layout:** central product with ornament on 2 sides max; curves frame the hero, never the frame edge.
- **Motion:** curves grow along their paths (heavy body, snappy tip), leaves unfurl in sequence; shots 8 beats; cuts `wipe` along a curve and `match`; camera slow crane.
- **Signature moves:** *Whiplash growth* (a vine draws and frames the product on the accent); *Bloom* (a flower opens petal by petal around the logo); *Curve wipe* (a curve sweeps and reveals the next scene).
- **Build:** brush `pen`/`rotring` strokes for hand line, washes for fills; clayzo `trim` for crisp curve draw-on with variable width; engine type.
- **Sound:** harp, strings, woodwinds, 70–96 BPM; pop on blooms, whoosh on curve wipes.
- **Lifts:** none.
- **Pitfalls:** ornament smothering the product; a frame border around the video.

### 47. Bento grid
- **Look:** a modular grid of rounded tiles, each one feature, number or UI crop, assembled like a lunch box.
- **Best for:** feature roundups, release films, platform launches. **Avoid for:** one-idea films, emotional stories.
- **Palette:** `#0E0F12` field (or `#F5F5F7` light) · `#1A1C21` tiles · brand accent on one tile · `#E8E9EC` type.
- **Type:** the brand display face 700 at −0.03 em, 64–120 px in tiles; labels 28–36 px.
- **Layout:** 4×3 or 6×4 grid, 16–24 px gutters, radius 24–32 px; hero tile spans 2×2; real UI crops in tiles at true scale.
- **Motion:** tiles build in a wave with two rates (default), tile content enters after the tile lands (swapAlpha), camera pushes into one tile which becomes the next shot; shots 2–4 beats per tile focus; cuts `match` (tile → full frame) and `push`; camera default.
- **Signature moves:** *Grid assemble* (tiles land in a two-rate wave); *Tile dive* (the camera pushes into a tile and it becomes full-frame UI); *Hero swap* (the 2×2 tile morphs to a new feature with `track()`).
- **Build:** engine: CSS grid of divs, `Motion.track` for tile resizing, real UI crops; clayzo `overlay` callouts on one tile.
- **Sound:** modern electronic pop, 112–126 BPM; pop per tile (gain 0.45), whoosh on dives.
- **Lifts:** none.
- **Pitfalls:** 12 tiles all saying the same thing; tiles too small to read on phones (≥ 28 px text).

### 48. Grunge
- **Look:** photocopy noise, torn tape, scratched film, stencil and distressed type, dirty blacks.
- **Best for:** music, streetwear, games, punk-voiced brands. **Avoid for:** wellness, finance, healthcare.
- **Palette:** `#121110` black · `#E9E4DA` dirty white · brand accent · `#6E675E` grime.
- **Type:** condensed grotesk or stencil 800 caps, 160–260 px, distressed by a seeded mask; captions clean in the brand face.
- **Layout:** layered textures at 20–40 %, collage of photocopied UI crops, tape strips.
- **Motion:** snappy slams, heavy type; textures shift per beat (seeded by beat, held between); shots 2–4 beats; cuts `hard` with optional film-burn frames; camera jolts of 4–8 px on hits.
- **Signature moves:** *Photocopy pass* (the UI crop prints in high-contrast threshold then cleans to real); *Tape slam* (strips land and hold the card); *Burn cut* (a 3-frame film burn on a hard cut).
- **Build:** brush `charcoal` and `spray` for grime; engine canvas threshold noise (seeded per beat); clayzo `color-matrix` threshold on a screenshot copy.
- **Sound:** grunge or industrial rock, 90–140 BPM; shutter on cuts, thump on slams.
- **Lifts:** light leaks (film burns only, on hard cuts, ≤ 3 frames, ≤ 3 per film).
- **Pitfalls:** distressing must-read copy into illegibility; grime that boils every frame.

### 49. Surrealism
- **Look:** dream logic with a straight face: impossible scale, objects in the wrong place, UI as landscape, long shadows.
- **Best for:** brand films, AI image tools, campaigns, art-led launches. **Avoid for:** first-time explainers that must be literal.
- **Palette:** `#E8DCC8` desert · `#3B5A8C` sky · `#1E1E1E` long shadows · brand accent on the impossible object.
- **Type:** a refined serif or the brand display face 500 at 120–180 px; calm, flush left.
- **Layout:** horizon at 60 %, one impossible object at 40–60 % frame height, shadow at 4–6× its length.
- **Motion:** heavy and calm; objects scale through impossible ranges on one continuous spring; shots 8 beats; cuts `match` (a shape becomes a different object) and `hard`; camera slow dolly.
- **Signature moves:** *Scale shift* (a UI card the size of a monolith stands on the horizon); *Door in the sky* (a cut-out in the sky opens onto the real UI); *Object rhyme* (the product's noun appears as an object, then as UI by match cut).
- **Build:** **Approximate** for photographic surrealism (that needs generated imagery and the hybrid branch). Closest faithful version: graphic surrealism in engine SVG plus clayzo mattes and a 2.5D camera, with the real UI as the impossible object.
- **Sound:** sparse strings, music box, reversed textures, 70–90 BPM; whoosh on reveals, thump on the object landing.
- **Lifts:** none.
- **Pitfalls:** weirdness with no idea (the dream must say the product's one claim); melting clocks or other famous images.

### 50. Line art
- **Look:** a single-weight continuous line that draws objects, ideas and the product, often with one fill colour.
- **Best for:** explainers, health, B2B with a light touch, onboarding. **Avoid for:** high-energy hype films.
- **Palette:** `#FAFAF7` field · `#1C1C1C` line · brand accent as one fill or line · `#D9D9D2` secondary line.
- **Type:** the brand UI face 600 at 96–140 px; captions 36 px.
- **Layout:** one drawing at 40–60 % frame height; line weight 4–6 px at 1080; generous white.
- **Motion:** the line draws continuously (heavy), with the leading edge snappy; fills arrive behind the line front; shots 4–8 beats; cuts `match` (the line continues into the next drawing) and `hard`; camera follows the pen tip on a default spring.
- **Signature moves:** *One line* (a single line draws the object and continues into the next); *Fill follow* (the accent fill floods behind the line); *Line to logo* (the last stroke becomes the real mark).
- **Build:** clayzo `trim` draw-ons on SVG paths (subdivided by the kit), with fixed on-screen stroke width while scaling; brush `rotring` for a hand-drawn variant; engine type.
- **Sound:** light piano or plucked guitar, 84–104 BPM; tick under the line at low gain, pop on fills.
- **Lifts:** none.
- **Pitfalls:** hairlines that vanish at phone size; uniform linear pen speed.

## 4. Treatment snippet

Paste into `docs/treatment.md` above the shot table:

```md
## Style
Style: <name from STYLES.md>
Why this one: <one sentence tied to the brief: product, audience, platform, brand look, feeling>
Runners-up: <style> (<why not>), <style> (<why not>)
Accent technique: <none | technique from another style, the shots it appears in (max 2)>
Palette mapping: <style role → brand token, e.g. accent → --accent #xxxxxx; field → --bg #xxxxxx>
Type mapping: <style's type treatment → the brand's display and UI faces, weights, sizes at 16:9>
Lanes: <shot id → lane, e.g. hook → clayzo glass; demo → engine; ending → clayzo mark>
Motion grammar: <presets per element kind, shot length in beats, cut types used>
Signature move(s): <the 1–2 from the entry this film uses, and the shot that carries the signature moment>
Approximation: <none | what the kit cannot do faithfully and the closest version used>
Bans lifted: <none | exactly the bans listed in the entry, and the limits on them>
Bans that still hold: everything else in CLAUDE.md "Banned defaults"
```
