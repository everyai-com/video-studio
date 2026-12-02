#!/bin/sh
# Video Studio installer: the director skill, every department, the critic agent, render dependencies, and the
# third-party skills the studio commands (installed from their own repositories, never copied here).
#
#   sh install.sh                     for your user: ~/.claude/skills + ~/.claude/agents (works in every project)
#   sh install.sh --project <dir>     into one project: <dir>/.claude/skills + <dir>/.claude/agents
#   sh install.sh --link              symlink instead of copy (for contributors working on this repo)
#   sh install.sh --no-external       skip third-party skills (anatomy, clayzo, make-ugc + treg, remotion, hyperframes family,
#                                     earshot + real-sound, real-sfx, motion-craft skills)
#
# Safe to re-run: anything it replaces is moved to <name>.bak-<time> first.
set -e
KIT="$(cd "$(dirname "$0")" && pwd)"
BASE="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"; MODE=copy; EXTERNAL=1; SCOPE=-g; PROJ="$HOME"
while [ $# -gt 0 ]; do
  case "$1" in
    --project) [ -d "$2" ] || { echo "no such folder: $2"; exit 1; }; PROJ="$(cd "$2" && pwd)"; BASE="$PROJ/.claude"; SCOPE=""; shift ;;
    --link) MODE=link ;;
    --no-external) EXTERNAL=0 ;;
    *) echo "unknown option $1"; exit 1 ;;
  esac
  shift
done
say() { printf '\n\033[1m%s\033[0m\n' "$1"; }
ok() { printf '  ✓ %s\n' "$1"; }
warn() { printf '  ! %s\n' "$1"; }
STAMP=$(date +%Y%m%d-%H%M%S)

say "1/5  Tools"
command -v node >/dev/null || { echo "Node is missing. Install Node 22+ (macOS: brew install node) and re-run."; exit 1; }
[ "$(node -p "process.versions.node.split('.')[0]")" -ge 20 ] && ok "node $(node -v)" || warn "node $(node -v) is old; Node 22+ is recommended"
command -v ffmpeg >/dev/null && ok "ffmpeg" || { echo "ffmpeg is missing (macOS: brew install ffmpeg; Linux: apt install ffmpeg)."; exit 1; }
command -v python3 >/dev/null && ok "python3" || { echo "python3 is missing. Install Python 3.9+."; exit 1; }

say "2/5  Skills and agent → $BASE"
mkdir -p "$BASE/skills" "$BASE/agents"
place() {  # place <src> <dest>
  if [ -e "$2" ] || [ -L "$2" ]; then mv "$2" "$2.bak-$STAMP"; warn "kept your previous $(basename "$2") as $(basename "$2").bak-$STAMP"; fi
  if [ "$MODE" = link ]; then ln -s "$1" "$2"; else cp -R "$1" "$2"; fi
}
for d in "$KIT"/skills/*/; do
  n=$(basename "$d"); place "${d%/}" "$BASE/skills/$n"; ok "skill $n"
done
for a in "$KIT"/agents/*.md; do place "$a" "$BASE/agents/$(basename "$a")"; ok "agent $(basename "$a" .md)"; done

say "3/5  Render engine (Playwright + Chromium, Clayzo runtime)"
MR="$BASE/skills/motion-reel"
(cd "$MR" && npm install --silent --no-audit --no-fund >/dev/null && npx --yes playwright install chromium >/dev/null) \
  && ok "playwright + chromium + clayzo ready (shared by motion-reel, screen-demo, video-finish)" \
  || { echo "npm install failed in $MR"; exit 1; }
(cd "$BASE/skills/ui-walkthrough" && npm install --silent --no-audit --no-fund >/dev/null) \
  && (cd "$BASE/skills/ui-walkthrough" && npx --yes playwright install chromium >/dev/null) \
  && ok "ui-walkthrough engine ready" || warn "npm install failed in $BASE/skills/ui-walkthrough"

say "4/5  Python audio libraries"
if python3 -c "import numpy, scipy, soundfile, librosa, PIL" 2>/dev/null; then ok "already installed"
elif python3 -m pip install --user -q -r "$KIT/skills/motion-reel/requirements.txt" 2>/dev/null || python3 -m pip install -q -r "$KIT/skills/motion-reel/requirements.txt" 2>/dev/null; then ok "installed"
else warn "pip refused (common with Homebrew Python). Run: /usr/bin/python3 -m pip install --user -r $KIT/skills/motion-reel/requirements.txt"; fi

say "5/5  Third-party skills (from their own repositories)"
if [ "$EXTERNAL" = 1 ]; then
  ext() { if (cd "$PROJ" && npx -y skills add "$1" --skill "$2" $SCOPE -y >/dev/null 2>&1); then ok "$2  ($1)"; else warn "$2 not installed: npx skills add $1 --skill $2 $SCOPE"; fi; }
  ext wheresryan22/anatomy anatomy
  ext clayzo/agent-skills clayzo-animation-authoring
  ext clayzo/agent-skills clayzo-animation-shipping
  ext superdesigndev/treg make-ugc
  ext superdesigndev/treg treg
  ext remotion-dev/skills remotion-best-practices
  ext heygen-com/hyperframes hyperframes
  ext heygen-com/hyperframes hyperframes-cli
  ext heygen-com/hyperframes hyperframes-registry
  ext heygen-com/hyperframes media-use
  ext heygen-com/hyperframes reverse-any-video
  ext heygen-com/hyperframes style-sampling
  ext heygen-com/hyperframes remotion-to-hyperframes
  ext heygen-com/hyperframes slideshow
  ext heygen-com/hyperframes figma
  ext Leonxlnx/earshot earshot
  ext Leonxlnx/earshot real-sound
  ext Clipwing/skills real-sfx
  ext emilkowalski/skills emil-design-eng
  ext emilkowalski/skills animation-vocabulary
  ext emilkowalski/skills review-animations
  # app-installed: cardboard (the Cardboard app installs its own skill)
  echo "  Optional: video-edit tools (sh $BASE/skills/video-edit/scripts/install-tools.sh), Cardboard (File › Install Agent Tools…), the treg CLI (curl -fsSL https://treg.to/install.sh | sh), the Fish Audio MCP."
else
  warn "skipped (--no-external); the studio routes around missing departments"
fi

say "Doctor"
node "$BASE/skills/video-studio/scripts/doctor.mjs" || true
say "Done."
echo "  Start a NEW Claude Code session (skills load at session start) and type:"
echo
echo "    /video-studio a 20-second launch video for https://yoursite.com, 16:9 and 9:16"
echo
