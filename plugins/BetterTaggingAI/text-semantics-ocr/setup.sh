#!/bin/sh
# Install RapidOCR in an environment separate from face-helper and start its service.
set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
DEST="${TEXT_OCR_DIR:-}"
[ -n "$DEST" ] || { [ "$(uname)" = Darwin ] && DEST="$HOME/Library/Application Support/text-semantics-ocr" || DEST="$HOME/.local/share/text-semantics-ocr"; }
PYTHON="${PYTHON:-}"
if [ -z "$PYTHON" ]; then
  for candidate in python3.12 python3.13 python3.11 python3.10 python3; do
    if command -v "$candidate" >/dev/null 2>&1; then PYTHON="$candidate"; break; fi
  done
fi
[ -n "$PYTHON" ] || { echo "Python 3 is required."; exit 1; }
PORT="${TEXT_OCR_PORT:-11536}"
HOST="127.0.0.1"
START=1
while [ $# -gt 0 ]; do
  case "$1" in
    --listen-all) HOST="0.0.0.0"; shift ;;
    --no-startup) START=0; shift ;;
    --port) PORT="$2"; shift 2 ;;
    --dest) DEST="$2"; shift 2 ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done
mkdir -p "$DEST"
"$PYTHON" -m venv "$DEST/venv"
"$DEST/venv/bin/python" -m pip install -q --disable-pip-version-check --upgrade pip
"$DEST/venv/bin/python" -m pip install -q --disable-pip-version-check 'rapidocr>=3.10,<4' onnxruntime || {
  echo "RapidOCR installation failed with $($PYTHON --version). Try PYTHON=python3.12 sh setup.sh"; exit 1;
}
cp "$HERE/text_ocr_helper.py" "$DEST/text_ocr_helper.py"
pkill -f "$DEST/text_ocr_helper.py" 2>/dev/null || true
if [ "$(uname)" = Darwin ] && [ "$START" -eq 1 ]; then
  mkdir -p "$HOME/Library/LaunchAgents"
  PLIST="$HOME/Library/LaunchAgents/text-semantics-ocr.plist"
  cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
 <key>Label</key><string>text-semantics-ocr</string>
 <key>ProgramArguments</key><array><string>$DEST/venv/bin/python</string><string>$DEST/text_ocr_helper.py</string></array>
 <key>EnvironmentVariables</key><dict><key>TEXT_OCR_HOST</key><string>$HOST</string><key>TEXT_OCR_PORT</key><string>$PORT</string></dict>
 <key>RunAtLoad</key><true/><key>KeepAlive</key><true/>
 <key>StandardOutPath</key><string>$DEST/text-semantics-ocr.log</string>
 <key>StandardErrorPath</key><string>$DEST/text-semantics-ocr.log</string>
</dict></plist>
PL
  launchctl bootout "gui/$(id -u)/text-semantics-ocr" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$PLIST"
elif [ "$START" -eq 1 ]; then
  nohup env TEXT_OCR_HOST="$HOST" TEXT_OCR_PORT="$PORT" "$DEST/venv/bin/python" "$DEST/text_ocr_helper.py" >>"$DEST/text-semantics-ocr.log" 2>&1 </dev/null &
fi
echo "RapidOCR has its own environment at $DEST/venv."
if [ "$START" -eq 1 ]; then echo "Check it: curl http://127.0.0.1:$PORT/health"; else echo "Start it with: TEXT_OCR_HOST=$HOST TEXT_OCR_PORT=$PORT $DEST/venv/bin/python $DEST/text_ocr_helper.py"; fi
