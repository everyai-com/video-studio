#!/bin/sh
# Checks everything a ui-walkthrough film needs and prints the fix for anything missing.
ok() { printf '  ok    %s\n' "$1"; }; bad() { printf '  MISS  %s\n        fix: %s\n' "$1" "$2"; FAIL=1; }
cd "$(dirname "$0")/.."
echo "ui-walkthrough doctor"
command -v node >/dev/null && ok "node $(node -v)" || bad node "install Node 20+"
command -v ffmpeg >/dev/null && ok ffmpeg || bad ffmpeg "brew install ffmpeg"
[ -d node_modules/playwright ] && ok playwright || bad playwright "cd $(pwd) && npm install"
node -e "require('playwright').chromium.executablePath()" >/dev/null 2>&1 && ls ~/Library/Caches/ms-playwright 2>/dev/null | grep -q chromium && ok chromium || bad chromium "cd $(pwd) && npx playwright install chromium"
command -v whisper-cli >/dev/null && ok whisper-cli || bad "whisper-cli (voice check)" "brew install whisper-cpp"
M="${WHISPER_MODEL:-$HOME/.cache/whisper-cpp/ggml-base.en.bin}"
[ -f "$M" ] && ok "whisper model $M" || bad "whisper model (voice check)" "mkdir -p ~/.cache/whisper-cpp && curl -L -o $M https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin"
if [ -n "$INWORLD_API_KEY" ] || grep -qs '^INWORLD_API_KEY=' .env ./.env "$PWD/.env"; then ok "Inworld key (natural voices)"; else printf '  note  no INWORLD_API_KEY: falls back to macOS voices (say), which can garble — the whisper check catches it\n'; fi
[ -d "$HOME/.motion-reel/sfx" ] && ok "motion-reel SFX library" || printf '  note  no ~/.motion-reel/sfx: films render without click/whoosh sounds\n'
[ -z "$FAIL" ] && echo "all good" || exit 1
