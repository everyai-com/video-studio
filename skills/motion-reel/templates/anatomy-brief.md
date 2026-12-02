# {{product}}: anatomy brief

Figure: `anatomy/{{slug}}/figure.js` (started from the worked figure `{{like}}`; redraw it as this object, keep its structure).
Reference photo: {{photo}}

Fill this in before any geometry. Most of the quality is decided here (anatomy skill, workflow steps 1–4).

## 1. Size
Figure (40–80 parts) · Hero (80–150) · Epic (more; propose a Hero first). A film's signature object is a Hero.

## 2. Truth
The real numbers and behaviour. Every readout, motion and caption comes from these; nothing invented.
- Overall size (mm, W × D × H):
- Moving parts and their real travel / angle / speed:
- The numbers a viewer should learn (pressure, temperature, count, ratio …), with sources:

## 3. The object in one sentence
What moves, and what that motion means.

## 4. Parts list (≥ 40, grouped; each part sits on another part)
- Base:
- Structure:
- Mechanism:
- Controls:
- The subject (the one lit or painted part):

## 5. Stages (assemble order; also the counter's labels)
1.
2.

## 6. Assemblies (explode vectors, world units, z up)
| assembly | move [x, y, z] | leaves |
|---|---|---|

## 7. Controls (the feature working) and what each drives
| control | min | max | rest | drives (parts) | readout |
|---|---|---|---|---|---|

## 8. Focus points (macro targets) and shaders
- focus:
- shader (steam, flame, water, glow; optional): what it shows, which layer, which control drives it

## 9. Shot plan (if it goes into a film)
hook (tumble or a macro) → assemble → macro → operate → explode → snap → hero. Mark the signature moment.

## Rules
- Use the photo for proportions, finish and the parts it shows. Never trace it; never copy a logo you are not allowed to show.
- Fictional stand-ins for any serial, name or label on the object.
- Then: `node scripts/anatomy.mjs check {{slug}}` → `shots {{slug}}` (LOOK at review/anatomy/{{slug}}.png) → `page {{slug}}` → `build`.
