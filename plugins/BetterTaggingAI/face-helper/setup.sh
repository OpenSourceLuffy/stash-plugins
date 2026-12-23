#!/bin/sh
# Sets up the face helper for Better Organizing AI Add-on on a Mac (or Linux):
# a Python environment with OpenCV, the face and picture models, and (on a Mac) a
# login service so it starts by itself. Run it once:  sh setup.sh
#
# The small models (YuNet, SFace, NudeNet) come with it, in models/ (see
# models/README.md for where each is from and its licence). The CLIP picture
# model (about 350 MB) is downloaded. Options:
#   --from DIR   take every model, CLIP included, from DIR instead (a backup,
#                e.g. on a NAS); nothing is downloaded
#   --listen-all answer other computers too (Stash on another computer): no
#                SSH tunnel needed; only on a home network you trust
#   --gpu        Linux with an NVIDIA graphics card: run the picture fingerprints and
#                body detector on it (onnxruntime-gpu with CUDA and cuDNN; needs a
#                current NVIDIA driver). Faces are found on the processor either way
#   --body       (kept for older instructions; NudeNet is always set up now)
#   --faces-second-look  also download InsightFace's SCRFD face detector (17 MB, as
#                Immich uses): when the small detector finds no face, it looks
#                again - small, sideways, upside-down and half-hidden faces. Its
#                weights are for NON-COMMERCIAL use only (InsightFace's licence)
#   --no-service Mac: no login service (launchd) - start it yourself when you
#                need it with: sh start.sh in the install folder (Ctrl-C stops
#                it). Removes the service an earlier run set up
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
DEST="${FACE_HELPER_DIR:-$HOME/Library/Application Support/face-helper}"
[ "$(uname)" = "Darwin" ] || DEST="${FACE_HELPER_DIR:-$HOME/.local/share/face-helper}"
# a Python that onnxruntime has packages for (it lags behind the newest
# Python); PYTHON=... picks one yourself
PY="${PYTHON:-}"
if [ -z "$PY" ]; then
  for v in python3.14 python3.13 python3.12 python3.11 python3.10 python3; do
    command -v "$v" >/dev/null 2>&1 && { PY="$v"; break; }
  done
fi
FROM=""
LISTEN=""   # --listen-all: answer other computers too (Stash on another computer)
GPU=""
while [ $# -gt 0 ]; do
  case "$1" in
    --from) FROM="$2"; shift 2 ;;
    --body) shift ;;
    --faces-second-look) SECOND=1; shift ;;
    --listen-all) LISTEN="--host 0.0.0.0"; shift ;;
    --gpu) GPU=1; shift ;;
    --no-service) NOSERVICE=1; shift ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done

SMALL="face_detection_yunet_2023mar.onnx face_recognition_sface_2021dec.onnx nudenet_320n.onnx"
CLIP=clip_vit_b32_vision.onnx
CLIP_URL="https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/vision_model.onnx"
# CLIP's text half (quantized, about 65 MB) and its tokenizer: search by description
CLIP_TEXT=clip_vit_b32_text_quantized.onnx
CLIP_TEXT_URL="https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/text_model_quantized.onnx"
# the optional second look for faces (--faces-second-look): InsightFace SCRFD det_10g, non-commercial use only
SCRFD=face_detection_scrfd_10g.onnx
SCRFD_URL="https://huggingface.co/immich-app/buffalo_l/resolve/main/detection/model.onnx"
CLIP_TOK=clip_tokenizer.json
CLIP_TOK_URL="https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/tokenizer.json"

# downloads go to a .part file first, so one that's cut off isn't kept
fetch() {
  curl -sSLf -o "$1.part" "$2" && mv -f "$1.part" "$1" || { rm -f "$1.part"; return 1; }
}

# a model file is right if its checksum is the one in models/SHA256SUMS
check() {
  want="$(grep " $2\$" "$HERE/models/SHA256SUMS" | cut -d' ' -f1)"
  got="$( (shasum -a 256 "$1" 2>/dev/null || sha256sum "$1" 2>/dev/null) | cut -d' ' -f1)"
  [ -n "$want" ] && [ "$want" = "$got" ]
}

mkdir -p "$DEST/models"
cp "$HERE/face_helper.py" "$DEST/"
"$PY" -m venv "$DEST/venv"
if [ -n "$GPU" ] && [ "$(uname)" = "Darwin" ]; then
  echo "Note: --gpu is for NVIDIA graphics cards on Linux; a Mac uses the processor."
  GPU=""
fi
# (set up with --gpu before: an update without it keeps the graphics card)
[ -z "$GPU" ] && "$DEST/venv/bin/pip" show -q onnxruntime-gpu >/dev/null 2>&1 && GPU=1 && echo "Keeping the NVIDIA graphics card set-up from before (onnxruntime-gpu)"
ORT=onnxruntime
if [ -n "$GPU" ]; then
  ORT="onnxruntime-gpu[cuda,cudnn]"
  # onnxruntime and onnxruntime-gpu are one package inside: with both, the processor-only one wins
  "$DEST/venv/bin/pip" uninstall -y -q onnxruntime >/dev/null 2>&1 || true
fi
"$DEST/venv/bin/pip" install -q opencv-python-headless numpy "$ORT" tokenizers || {
  echo "Couldn't install the Python packages with $("$PY" --version). onnxruntime may not support it yet:"
  echo "install an older Python (e.g. brew install python@3.13) and run: PYTHON=python3.13 sh setup.sh"
  exit 1
}
# make sure onnxruntime really loads (and with --gpu, offers CUDA): onnxruntime and onnxruntime-gpu share one
# folder, so removing the plain one after both were installed damages the GPU one - a reinstall fixes that
WANT_CUDA=0; [ -n "$GPU" ] && WANT_CUDA=1
ORT_CHECK="import onnxruntime as o, sys; p = o.get_available_providers(); o.__version__; sys.exit(0 if ('CUDAExecutionProvider' in p or not $WANT_CUDA) else 3)"
if ! "$DEST/venv/bin/python" -c "$ORT_CHECK" 2>/dev/null; then
  PKG=onnxruntime; [ -n "$GPU" ] && PKG=onnxruntime-gpu
  echo "onnxruntime doesn't load as it should - reinstalling $PKG"
  "$DEST/venv/bin/pip" install -q --force-reinstall --no-deps "$PKG" || true
  "$DEST/venv/bin/python" -c "$ORT_CHECK" 2>/dev/null || echo "Note: onnxruntime still doesn't load as it should - see http://127.0.0.1:11535/gpu once the helper runs."
fi
# on a Mac: Apple's Vision too (comic chapter headings, clothing labels, hand
# bra); not needed elsewhere
if [ "$(uname)" = "Darwin" ]; then
  "$DEST/venv/bin/pip" install -q pyobjc-framework-Vision pyobjc-framework-Quartz || echo "Note: couldn't install Apple's Vision (pyobjc); gallery chapters won't read comic pages and body tags won't use Apple's labels."
fi

SRC="${FROM:-$HERE/models}"
for f in $SMALL; do
  [ -f "$SRC/$f" ] || { echo "Missing $SRC/$f"; exit 1; }
  check "$SRC/$f" "$f" || { echo "$SRC/$f isn't the expected file (checksum)"; exit 1; }
  cp "$SRC/$f" "$DEST/models/$f"
done
if [ -n "$FROM" ]; then
  [ -f "$FROM/$CLIP" ] || { echo "Missing $FROM/$CLIP"; exit 1; }
  cp "$FROM/$CLIP" "$DEST/models/$CLIP"
elif ! check "$DEST/models/$CLIP" "$CLIP"; then
  # CLIP ViT-B/32 picture model (about 350 MB), for tags from look-alikes
  fetch "$DEST/models/$CLIP" "$CLIP_URL" || { echo "Couldn't download $CLIP_URL"; exit 1; }
fi
check "$DEST/models/$CLIP" "$CLIP" || echo "Note: $CLIP isn't the checked version (it still works if it's a CLIP ViT-B/32 vision model)."
# the text model and tokenizer (search by description): from --from, else downloaded
for pair in "$CLIP_TEXT $CLIP_TEXT_URL" "$CLIP_TOK $CLIP_TOK_URL"; do
  set -- $pair
  if [ -n "$FROM" ] && [ -f "$FROM/$1" ]; then
    cp "$FROM/$1" "$DEST/models/$1"
  elif [ ! -s "$DEST/models/$1" ]; then
    fetch "$DEST/models/$1" "$2" || echo "Note: couldn't download $1; search by description won't work."
  fi
done
# the second look for faces: asked for, or kept from before; from --from if it's there
if [ -n "$SECOND" ] || [ -s "$DEST/models/$SCRFD" ]; then
  if [ -n "$FROM" ] && [ -f "$FROM/$SCRFD" ]; then
    cp "$FROM/$SCRFD" "$DEST/models/$SCRFD"
  elif [ ! -s "$DEST/models/$SCRFD" ]; then
    echo "Downloading the second look for faces (InsightFace SCRFD - its weights are for non-commercial use only)"
    fetch "$DEST/models/$SCRFD" "$SCRFD_URL" || echo "Note: couldn't download $SCRFD; faces are found as before."
  fi
fi

# start.sh: start it by hand, in the foreground (Ctrl-C stops it); the same options as the service
cat > "$DEST/start.sh" <<ST
#!/bin/sh
# Starts the face helper for Better Organizing AI Add-on in this window. Ctrl-C stops it.
cd "\$(dirname "\$0")" && exec ./venv/bin/python face_helper.py ${LISTEN} "\$@"
ST
chmod +x "$DEST/start.sh"

PLIST="$HOME/Library/LaunchAgents/face-helper.plist"
if [ "$(uname)" = "Darwin" ] && [ -n "$NOSERVICE" ]; then
  # (an earlier run's login service: stopped and removed, so only start.sh starts it)
  if [ -f "$PLIST" ] || launchctl print "gui/$(id -u)/face-helper" >/dev/null 2>&1; then
    launchctl bootout "gui/$(id -u)/face-helper" 2>/dev/null || true
    rm -f "$PLIST"
    echo "Removed the face helper's login service from an earlier setup."
  fi
  echo "Face helper installed in $DEST. It doesn't start by itself: when you need it, run"
  echo "  sh \"$DEST/start.sh\""
  echo "(in a Terminal window you keep open; Ctrl-C stops it)."
  pgrep -f "$DEST/face_helper.py" >/dev/null 2>&1 && echo "One is running now with the old code: stop it (Ctrl-C) and start it again."
elif [ "$(uname)" = "Darwin" ]; then
  cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>face-helper</string>
  <key>ProgramArguments</key><array>
    <string>$DEST/venv/bin/python</string><string>$DEST/face_helper.py</string>${LISTEN:+<string>--host</string><string>0.0.0.0</string>}
  </array>
  <key>RunAtLoad</key><true/><key>KeepAlive</key><true/>
  <key>StandardErrorPath</key><string>$DEST/face-helper.log</string>
</dict></plist>
PL
  launchctl bootout "gui/$(id -u)/face-helper" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$PLIST"
  echo "Face helper installed in $DEST and started (it starts at login too)."
elif pgrep -f "$DEST/face_helper.py" >/dev/null 2>&1; then
  # (run again: the one running has the old code - restart it the same way, in the background)
  pkill -f "$DEST/face_helper.py"; sleep 1
  nohup "$DEST/venv/bin/python" "$DEST/face_helper.py" $LISTEN >>"$DEST/face-helper.log" 2>&1 &
  echo "Face helper updated in $DEST and restarted (log: $DEST/face-helper.log)."
else
  echo "Face helper installed in $DEST. Start it with: sh \"$DEST/start.sh\""
fi
echo "Check it: curl http://127.0.0.1:11535/health"
[ -n "$GPU" ] && echo "Graphics card: curl http://127.0.0.1:11535/gpu (why it is or isn't used - copy it into a forum post if you need help)"
echo "The AI model for tags and titles runs in Ollama (https://ollama.com): ollama pull gemma3:4b"
echo "  or in LM Studio (https://lmstudio.ai) - any vision model; set Setup: AI server address to it"
