# Departments: what each one takes and hands back

Every department owns one folder of the production and writes nowhere else. It reads the brief, the approved script rows for its shots and the style block from `studio.json`, and hands back files at the paths below, recorded in `studio.json → shots[].out`. Paths are relative to the production folder. `<skills>` is the folder holding the department skills (the parent of this skill).

## video-script → `script/`
**Takes:** recipe, direction, length, platform, voice, facts and sources from the user.
**Hands back:** `script/script.md` (readable) and `script/script.json`:
```json
{ "title": "…", "length": 30, "hook": "…", "beats": [
  { "id": "b1", "t": [0, 2.4], "vo": "…", "onScreen": "…", "visual": "…", "dept": "reel", "sfx": "hit", "source": "…" } ] }
```
`t` is a target window; the department making the shot may ask for more or less, the director decides.

## motion-reel → `reel/`
**Takes:** the brief and style block, the shots cast to it, assets (URL, codebase, logo, fonts).
**Run:** `sh <skills>/motion-reel/scripts/init.sh reel [--preset …]` (creates `reel/`; refuses an existing folder), then its own SKILL.md from step 2 or, inside a studio production, from the step the director names (directions were already agreed).
**Hands back:** `reel/renders/<fmt>.mp4` (finals, poster as frame 0), `reel/renders/poster_<fmt>.jpg`, Clayzo overlays and stingers as `reel/renders/<shot>.mov` (alpha), `reel/audio/mix.wav`, `reel/beats.json`.
**For a mixed film:** render only the reel's shots (`render.mjs --range a,b` or a reel per segment) and let `video-finish` cut them together. Text, titles and end cards for footage-led films come from here as alpha overlays.
**Speed:** `render.mjs --workers N` (parallel, same frames as serial; see SPEED.md), `--draft` for review rounds.

## ai-footage → `footage/`
**Takes:** the script rows for generated shots, the style bible, the character/product sheets, formats.
**Hands back:** `footage/bible.md` (style bible + character sheets, pasted verbatim into every prompt), `footage/prompts/<shot>.md`, `footage/stills/<shot>.png` (start frames), `footage/drafts/<shot>.mp4`, `footage/<shot>.mp4` (approved finals), `footage/spend.json`.
**Gates:** STOP before stills, before drafts, before finals, with model, count, unit price and total.

## screen-demo → `screen/`
**Takes:** the app URL (or a local dev server), a steps file, brand tokens.
**Run:** `node <skills>/screen-demo/scripts/record.mjs screen/steps.json` then `node <skills>/screen-demo/scripts/compose.mjs screen/take --fmt 16x9`.
**Hands back:** `screen/take/` (frames + `events.json`), `screen/demo_<fmt>.mp4`.
**Privacy:** demo accounts and seed data only. Never record a real inbox, real customer data or secrets; the steps file types fictional values.

## video-edit → `edit/`
Takes the user's footage and the brief. Hands back `edit/edl.json` (the cut as an edit decision list) and a clean edit in `edit/`, plus `edit/sheet.jpg` and transcripts when made. Final captions, reframing and delivery stay with video-finish. Optional tools: `sh skills/video-edit/scripts/install-tools.sh`.

## ui-walkthrough → `walkthrough/`
Takes the app (local copy with demo data by default), the roles and the script. Writes `walkthrough/films/<film>.mjs` and renders `out/<film>/` with the MP4, SRT, chapters, per-chapter clips and a transcript check. Check its toolchain with `sh skills/ui-walkthrough/scripts/doctor.sh`.

## make-ugc (external) → `ugc/`
**Takes:** product one-liner, vertical, reference accounts, a phone recording of the product.
**Hands back:** `ugc/hooks.md`, the character image + JSON prompt, one captioned clip per hook, optional voiced demo clip, `ugc/bill.md`.
**Studio adds:** hook variants assembled with one body in `video-finish`, delivery, QC.

## video-finish → `finish/`, `delivery/`
**Takes:** every department's files, `finish/cut.json` (one per format and per variant), VO and music.
**Run:** `assemble.mjs`, `transcribe.mjs`, `captions.mjs`, `reframe.mjs`, `sheet.mjs`, `qc.mjs`, `deliver.mjs` (each prints its usage with no arguments).
**Hands back:** `finish/master_<fmt>.mp4` (+ `_poster.jpg`, `.qc.json`), `finish/words.json`, `finish/captions_<fmt>.mov`, `review/sheet_<fmt>.jpg`, `delivery/<platform>/…`, `delivery/manifest.json`.

## Sound (shared)
Music, beat grid, SFX and mix follow motion-reel's `reference/AUDIO.md`. Inside a reel, motion-reel owns sound. For a mixed film, `video-finish` owns the final mix (`cut.json → audio`), using the reel's `audio/music.wav` or a supplied/generated track, VO, and SFX placed on the measured grid.

## External and optional
| Skill | When the studio calls it | Install |
|---|---|---|
| `anatomy` | motion-reel's Anatomy lane needs the anatomy kit for new figures | `npx skills add wheresryan22/anatomy -g` |
| `clayzo-animation-authoring`, `clayzo-animation-shipping` | Clayzo lane authoring/shipping detail | `npx skills add clayzo/agent-skills -g` |
| `make-ugc` (reads `ugc-talking-head-video` and `portrait-clone` from their URLs) + `treg` | UGC ads | `npx skills add superdesigndev/treg --skill make-ugc -g` (and `--skill treg`) |
| `remotion-best-practices` | data-driven templates a client edits or re-renders at scale | `npx skills add remotion-dev/skills -g` |
| `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use`, `reverse-any-video`, `style-sampling` | HTML-to-video, rebuilding a reference video, fetching media, sampling a style | `npx skills add heygen-com/hyperframes --skill <name> -g` |
| `cardboard` | the user edits in the Cardboard app | Cardboard › File › Install Agent Tools… |
| Fish Audio MCP | voiceover in a cloned or library voice | connect in Claude Code |
| treg MCP/CLI | video, image, music and voice generation; trend research | `curl -fsSL https://treg.to/install.sh \| sh && treg login` |
