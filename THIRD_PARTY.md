# Third-party software

## Included in this repository
| What | Where | License |
|---|---|---|
| p5.brush 2.2.4 (standalone build), by Alejandro Campos Uribe | `skills/motion-reel/engine/vendor/brush.js` | MIT (`brush.LICENSE.md` beside it) |
| Video Studio by Shaswat Raj ([playlikeboy/video-studio](https://github.com/playlikeboy/video-studio)): its editing skill, adapted into `video-edit` (rewritten SKILL.md; `references/`, `scripts/sound_design.py`, `presets/*.json`, `templates/*.md` and the example manifests copied with path fixes) | `skills/video-edit/` | MIT (`LICENSE.upstream` beside it) |
| Figures ported from the anatomy skill's examples (arcade cabinet, desk computer, dial indicator, rocket engine, ripple tank, spot plate, test rig, turning dial), by Ryan ([wheresryan22/anatomy](https://github.com/wheresryan22/anatomy)) | `skills/motion-reel/templates/anatomy/` | MIT |
| Caveat font, by The Caveat Project Authors | `skills/ui-walkthrough/assets/caveat.ttf` | SIL OFL 1.1 (`OFL-caveat.txt` beside it) |
| Kalam font, by Indian Type Foundry | `skills/ui-walkthrough/assets/kalam.ttf` | SIL OFL 1.1 (`OFL-kalam.txt` beside it) |

Everything else in this repository is original work under the repository's MIT license.

## Installed on your machine, not included here
These are fetched from their own sources by `install.sh` or `doctor.mjs --fix`, under their own terms. This repository does not redistribute them.

| What | Installed from | License |
|---|---|---|
| Playwright + Chromium | npm | Apache-2.0 |
| Clayzo SDK (`@clayzo/animation`, `@clayzo/webgl-player`, `clayzo` CLI) | npm | Clayzo SDK License (proprietary; free to use for authoring and exporting media; not redistributable). Read it in `node_modules/@clayzo/animation/LICENSE.md`. |
| `anatomy` skill | github.com/wheresryan22/anatomy | MIT |
| `clayzo-animation-authoring`, `clayzo-animation-shipping` skills | github.com/clayzo/agent-skills | see that repository |
| `make-ugc`, `treg` skills (and the `ugc-talking-head-video`, `portrait-clone` skills they read) | github.com/superdesigndev/treg, github.com/agentara/skills | see those repositories |
| `remotion-best-practices` skill | github.com/remotion-dev/skills | see that repository; Remotion itself has its own license for companies |
| `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use`, `reverse-any-video`, `style-sampling` skills | github.com/heygen-com/hyperframes | Apache-2.0 (see that repository) |
| `remotion-to-hyperframes`, `slideshow`, `figma` skills | github.com/heygen-com/hyperframes | Apache-2.0 |
| `earshot`, `real-sound` skills (and the earshot tool) | github.com/Leonxlnx/earshot | MIT |
| `real-sfx` skill | github.com/Clipwing/skills | MIT scripts, CC0 bundled sounds (per its README) |
| `emil-design-eng`, `animation-vocabulary`, `review-animations` skills (motion craft bar for the critic) | github.com/emilkowalski/skills | MIT |
| `cardboard` skill | installed by the Cardboard app (cardboard.ai), File › Install Agent Tools | see Cardboard's terms |
| video-edit optional tools: ffmpeg-skill, FableCut, faster-whisper, WhisperX, PySceneDetect, earshot | their own repositories / PyPI, only when you say yes in `install-tools.sh` | MIT, MIT, MIT, BSD-2-Clause, BSD-3-Clause, MIT |
| Openverse audio found by `sound_design.py search` | openverse.org | each item keeps its own licence; CC0/PDM by default, credits written to `*.credits.md` |
| numpy, scipy, soundfile, librosa, pillow | PyPI | BSD / ISC / HPND |

Generated media: models reached through treg (Seedance, Veo, Hailuo, Wan, MiniMax, Lyria and others) have their own terms of use and content policies; you are responsible for following them and for disclosing AI-generated content where a platform requires it.
