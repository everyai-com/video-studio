#!/bin/sh
# Scaffold a motion-reel project:  sh <skill>/scripts/init.sh videos/<slug> [--preset presets/<name>]
# Copies the engine (film/), the pipeline scripts (scripts/) and the templates (brief, timeline, docs) into a NEW folder.
# Refuses an existing non-empty folder: parallel sessions often pick the same slug. Pick a distinctive one.
set -e
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$1"
[ -z "$DEST" ] && { echo "usage: sh $0 <project-dir> [--preset <preset-dir>]   e.g. videos/acme-launch-kinetic --preset presets/blank"; exit 1; }
PRESET=""
if [ "$2" = "--preset" ]; then
  # a path, or a bare name looked up in ./presets/ then in the skill's own presets/
  for P in "$3" "presets/$3" "$SKILL/presets/$3" "$SKILL/presets/$(basename "$3")"; do
    [ -f "$P/preset.jsonc" ] && { PRESET="$(cd "$P" && pwd)"; break; }
  done
  [ -n "$PRESET" ] || { echo "no preset '$3' (looked in ./presets and $SKILL/presets)"; exit 1; }
fi
if [ -d "$DEST" ] && [ -n "$(ls -A "$DEST" 2>/dev/null)" ]; then
  echo "REFUSING: $DEST exists and is not empty (another session may own it). Choose a new slug."; exit 2
fi
mkdir -p "$DEST"/film/lib "$DEST"/scripts "$DEST"/docs "$DEST"/audio/vo "$DEST"/assets/fonts "$DEST"/assets/brand "$DEST"/assets/cap "$DEST"/renders "$DEST"/review
cp "$SKILL"/engine/index.html "$SKILL"/engine/core.js "$SKILL"/engine/type.js "$SKILL"/engine/film.js "$SKILL"/engine/clayzo-data.js "$SKILL"/engine/anatomy.js "$SKILL"/engine/anatomy-data.js "$SKILL"/engine/brush.js "$SKILL"/engine/crew.js "$DEST"/film/
mkdir -p "$DEST"/film/vendor && cp "$SKILL"/engine/vendor/* "$DEST"/film/vendor/
cp "$SKILL"/engine/lib/motion.js "$SKILL"/engine/lib/motion.test.js "$DEST"/film/lib/
for f in render.mjs render-worker.mjs sync.mjs sfx.mjs capture.mjs inspect.mjs whatships.mjs beats.py music.py vo.py mix.py review.py preset.mjs clayzo.mjs clayzo-kit.mjs anatomy.mjs soundcheck.py edl.mjs audition.mjs audition_measure.py sfx-real.mjs sfxlib.mjs ears.py soundreview.mjs; do cp "$SKILL/scripts/$f" "$DEST/scripts/"; done
mkdir -p "$DEST"/scripts/lib && cp "$SKILL"/scripts/lib/hf.mjs "$DEST"/scripts/lib/
mkdir -p "$DEST"/scripts/clayzo-templates && cp "$SKILL"/templates/clayzo/*.mjs "$DEST"/scripts/clayzo-templates/
mkdir -p "$DEST"/scripts/anatomy-templates && cp "$SKILL"/templates/anatomy/*.js "$DEST"/scripts/anatomy-templates/ && cp "$SKILL"/templates/anatomy-brief.md "$DEST"/scripts/
mkdir -p "$DEST"/scripts/crew-templates && cp "$SKILL"/templates/crew/* "$DEST"/scripts/crew-templates/
cp "$SKILL"/templates/brief.md "$SKILL"/templates/timeline.json "$DEST"/
cp "$SKILL"/templates/docs/*.md "$DEST"/docs/
date -u +"created %Y-%m-%dT%H:%M:%SZ by motion-reel init" > "$DEST"/.owner

[ -n "$PRESET" ] && node "$SKILL"/scripts/preset.mjs "$PRESET" "$DEST"
cd "$DEST"
# rendering needs playwright: if this project doesn't have it, reuse the copy install.sh put next to the skill
if ! node -e "require.resolve('playwright', { paths: [process.cwd()] })" 2>/dev/null && [ -d "$SKILL/node_modules/playwright" ]; then
  ln -s "$SKILL/node_modules" node_modules && echo "linked playwright from the skill install"
fi
echo "scaffolded $DEST"
# toolchain checks (warn, don't fail)
command -v ffmpeg >/dev/null || echo "WARN: ffmpeg not on PATH"
node -e "require.resolve('playwright', { paths: [process.cwd()] })" 2>/dev/null \
  || echo "WARN: playwright not resolvable from $DEST → run: npm i -D playwright && npx playwright install chromium"
node --input-type=module -e "await import('@clayzo/animation/authoring')" 2>/dev/null \
  || echo "WARN: Clayzo shots need @clayzo/animation here → npm i @clayzo/animation && npm i -D clayzo (or npx clayzo@latest init)"
python3 -c "import numpy, scipy, soundfile, librosa, PIL" 2>/dev/null \
  || echo "WARN: python deps missing → pip install numpy scipy soundfile librosa pillow"
# real sound (AUDIO.md §1–2): HyperFrames media-use for the HeyGen catalog, earshot + real-sound + real-sfx, the shared SFX library
[ -f "$HOME/.claude/skills/media-use/audio/scripts/lib/heygen.mjs" ] || echo "WARN: HyperFrames skills missing → npx hyperframes skills update (then the user signs in: npx hyperframes auth login)"
[ -x "${EARSHOT:-$HOME/tools/earshot/.venv/bin/earshot}" ] || echo "WARN: earshot missing (music is not ranked by ear) → github.com/Leonxlnx/earshot into ~/tools/earshot"
[ -f "${REAL_SFX_DIR:-$HOME/tools/clipwing-skills/skills/real-sfx}/scripts/from_cues.py" ] || echo "WARN: real-sfx missing → SFX fall back to the synth (scripts/sfx.mjs)"
[ -f "${MOTION_REEL_HOME:-$HOME/.motion-reel}/sfx/mixkit/catalog.json" ] || echo "WARN: no shared SFX library yet → node scripts/sfxlib.mjs grow"
[ -f "$HOME/.claude/agents/sound-engineer.md" ] || echo "NOTE: no sound-engineer agent → cp $SKILL/agents/sound-engineer.md ~/.claude/agents/ (or video-studio's install.sh); AUDIO.md §8 is its brief"
node film/lib/motion.test.js >/dev/null && echo "motion.js tests pass"
node scripts/sync.mjs >/dev/null && echo "film/data.js written (nominal grid until beats.json exists)"
echo "next: SKILL.md step 2: inspiration + directions (docs/inspiration.md), then talk with the user"
