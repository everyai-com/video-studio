---
name: ai-footage
description: Generated footage for Video Studio. Turns approved script beats into real-looking shots - people, places, products, atmosphere - with image and video models through treg (Seedance, Veo, Hailuo, Wan, MiniMax; Gemini Image, GPT Image, Seedream), keeping characters and look consistent across clips with a continuity bible, start frames and image-to-video, drafts first and finals only for approved shots, with the cost stated before every paid step. Use for cinematic brand films, trailers, B-roll, hybrid launch films, or when the user asks for AI video clips, Veo/Seedance/Kling prompts, or consistent characters across shots.
---

# AI footage

Video models are cameras with opinions. They are good at light, texture, weather, faces and motion, and bad at text, UI, logos, exact timing, hands holding small things, and remembering what the last clip looked like. So: let them shoot the world, and let motion-reel draw every word, logo and screen on top. Keep continuity by pasting the same descriptions into every prompt and by starting each clip from a still you approved.

## Before generating
1. Read the approved script rows cast to `gen`, the style block and formats from `studio.json`.
2. Find the models available now (prices and reliability move weekly):
   ```
   treg catalog search "generate video from image"      # or the treg MCP: catalog_search
   treg catalog search "generate image"
   treg catalog get <endpoint_id>                        # parameters, price, measured success rate
   ```
   Pick per shot: image-to-video for anything with a recurring character or product; text-to-video only for establishing atmosphere. Prefer the provider with the best measured success for the same model.
3. **STOP with a cost table:** shot, model, mode, resolution, duration, count, unit price, total. Say drafts first. Wait for an OK and record it in `studio.json → gates.spend` and each call in `spend`.

## The continuity bible: `footage/bible.md` (write once, paste verbatim everywhere)
- **Look:** lens and film feel, depth of field, grain, atmosphere, grade (per act if it changes).
- **Framing rule:** subjects centre-weighted so a 9:16 crop works (or shoot 9:16 natively for vertical-first films).
- **Character sheets:** one paragraph per recurring person (age range, build, face, hair, wardrobe, one signature prop), identical in every prompt they appear in. Fictional people only.
- **Product sheet:** shape, materials, colours, scale reference. For a real product, start every shot from a real product photo (image-to-video), never from a description alone.
- **Negative line:** appended to every prompt (no text, no logos, no watermarks, no extra fingers, no UI).
- **Text rule:** no words in generated footage. All titles are motion-reel overlays.

## Per shot: `footage/prompts/<shot>.md`
1. **Start-frame still** prompt ("cinematic film still, 16:9, …" + bible) → `footage/stills/<shot>.png`. Generate 2–4 options for hero shots; contact-sheet them; the user picks.
2. **Second-by-second action** (0–2 s, 2–4 s …) ending on a named cut point, so the edit lands.
3. **Video prompt**, self-contained: framing, subject (pasted sheet), observable action, camera move, light, audio direction (ambient only unless the model's native audio is wanted), negative line.
4. **Post line:** what the edit adds (VO timing, music cue, SFX, overlay text).

Then run drafts (lowest resolution that judges the motion, usually 480p/720p) into `footage/drafts/`, extract a contact sheet (`ffmpeg -i x.mp4 -vf fps=2,scale=320:-1,tile=6x2 sheet.jpg`), LOOK at every frame (Read the images), and show the user. Re-roll only what's wrong, with the prompt change named. Finals at full resolution for approved shots only → `footage/<shot>.mp4`.

## Reading the output honestly
Check every draft for: identity drift (face, wardrobe, prop), physics (hands, feet, liquids, cloth), text artefacts, flicker, and the cut point. A clip with a 1-second good section is a 1-second clip: note the in/out for `cut.json`. Never pass a broken clip to the edit hoping it's hidden.

## Rules
- No real person's likeness, voice or name without their documented consent; no public figures. Generated people are illustrative, never presented as customers or employees.
- No generated product shots presented as real photography of a real product's capabilities.
- Log every paid call (`ledger.mjs spend "<what>" <usd>`); stop and ask before exceeding the brief's budget.
- Respect each provider's content rules and disclose AI generation where the platform requires it (most ad platforms and TikTok/YouTube do for realistic synthetic content).

## Hand-off
`footage/<shot>.mp4` with its usable in/out in `studio.json → shots[].out` (`footage/s3.mp4#0.6-3.4`), the bible, and the spend. motion-reel and video-finish take it from there (FORMATS.md "hybrid-launch" for layering).
