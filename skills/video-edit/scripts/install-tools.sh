#!/bin/sh
# Optional tools for video-edit. Each one is installed from its own source, and only after you say yes.
# Every prompt defaults to No. With no terminal attached (CI, an agent), nothing is installed.
#
#   sh install-tools.sh            ask about each tool
#   sh install-tools.sh --list     print what each tool is and how it installs, install nothing
set -e
VENVS="${XDG_DATA_HOME:-$HOME/.local/share}/video-studio/venvs"   # sound_design.py looks for earshot here

ask() {
  [ -t 0 ] || return 1
  printf '%s [y/N] ' "$1"; read -r a
  case "$a" in y|Y|yes|YES) return 0 ;; *) return 1 ;; esac
}
venv_pip() {  # venv_pip <name> <pip spec>
  python3 -m venv "$VENVS/$1" && "$VENVS/$1/bin/python" -m pip install -q --upgrade pip && "$VENVS/$1/bin/python" -m pip install -q "$2" \
    && echo "  installed $1 in $VENVS/$1 (add $VENVS/$1/bin to PATH to use its CLI)"
}

TOOLS="ffmpeg-skill|Typed FFmpeg operations and MCP (MIT)|npx --yes ffmpeg-skill@3.10.1
fablecut|FableCut browser timeline editor as an MCP server (MIT)|claude mcp add --scope user fablecut -- npx -y fablecut@1.18.0 mcp
faster-whisper|Local transcription; model downloads on first use (MIT)|python3 -m pip install --user faster-whisper
whisperx|Word alignment and speaker labels; large PyTorch stack (BSD-2-Clause)|venv whisperx
pyscenedetect|Shot boundary detection (BSD-3-Clause)|venv scenedetect[opencv-headless]
earshot|CPU sound effects for sound_design.py; ~350 MB; from GitHub at a pinned commit (MIT; Python 3.10+)|venv earshot @ git+https://github.com/Leonxlnx/earshot@7a7f7c5c70d4a763a1eca4b3666af7c77e313f97"

if [ "$1" = "--list" ]; then
  echo "$TOOLS" | while IFS='|' read -r n d c; do printf '%-15s %s\n                %s\n' "$n" "$d" "$c"; done
  echo "Openverse music search needs no install: sound_design.py search ... --allow-network (CC0/PDM by default)."
  exit 0
fi

command -v ffmpeg >/dev/null || echo "ffmpeg is missing (macOS: brew install ffmpeg). video-edit needs it; this script does not install it."
[ -t 0 ] || { echo "No terminal attached: installing nothing. Run this script yourself to choose tools."; exit 0; }

echo "$TOOLS" | while IFS='|' read -r n d c; do
  if ask "Install $n? $d" </dev/tty; then
    case "$c" in
      venv\ *) venv_pip "$n" "${c#venv }" || echo "  $n failed; skipped" ;;
      *) sh -c "$c" || echo "  $n failed; skipped" ;;
    esac
  fi
done
