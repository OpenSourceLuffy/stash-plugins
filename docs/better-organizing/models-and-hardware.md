# Models, hardware and other computers

[← Docs home](README.md)

## Which models, and why

Each job uses the smallest model that does it well, so everything runs on an ordinary computer - no special
graphics card needed (about 5 seconds a picture on an Apple M4).

| Job | Model | Size | Comes with the plugin? | Can you switch it? |
| --- | --- | --- | --- | --- |
| Tags, titles, details, watermarks, hair and eye colour | **Gemma 3 4B** (Google), in Ollama | 3.3 GB | no - `ollama pull gemma3:4b` | yes: *Setup: AI model*, any vision model in Ollama or LM Studio (only gemma3:4b is tested) |
| Finding faces | **YuNet** (OpenCV) | 0.2 MB | yes | no |
| Finding faces YuNet missed (optional) | **SCRFD** (InsightFace, as Immich uses) - `setup.sh --faces-second-look` | 17 MB | yes | no |
| Telling faces apart | **SFace** (OpenCV) | 39 MB | yes | no |
| Look-alikes, search | **CLIP ViT-B/32** (OpenAI) | 350 MB | downloaded by setup | no |
| Body tags | **NudeNet 320n** | 12 MB | yes | no |
| AI markers, positions | **Auto Seek's video model** | 90 MB | downloaded by a task | no |
| Picture scores, poses, text in comics | **Apple Vision** | built in | on a Mac only | no |

- **Why not a bigger AI model?** `gemma3:12b` or `27b` are more accurate but 3-7 times slower and need 8-20+ GB of
  memory - hours become days on a big library. Instead, the small model's picks are checked against your own tags
  (see [How tagging works](how-tagging-works.md)).
- **SCRFD (optional):** InsightFace's pretrained models are for **non-commercial use only**, so it's only downloaded
  when you ask (`setup.sh --faces-second-look`, on Windows `setup.ps1 -FacesSecondLook`).
- **Licences:** Gemma under Google's [Gemma terms](https://ai.google.dev/gemma/terms); YuNet MIT, SFace Apache 2.0,
  NudeNet 320n AGPL-3.0 (in `face-helper/models` with their licences); CLIP MIT; Auto Seek's code AGPL-3.0.

## Speed

| Work | Roughly |
| --- | --- |
| Look-alike fingerprint | well under a second an item |
| Faces | a few seconds a scene, under a second a photo |
| AI model (tags, titles) | 5 s a photo, 15 s a scene on an Apple M4 |
| AI details | 10 s a scene |
| AI markers | under a minute a scene |
| Scrubber-thumbnail fingerprints | about a second a scene |

Tasks that would take 10 minutes or more say roughly how long first, and can be added to the nightly run instead.

## Ollama or the face helper on another computer

Both can run on another computer (say, a PC with a graphics card). No SSH tunnel is needed - each only has to listen
on the network:

```mermaid
flowchart LR
    S["Computer running Stash"] -- "http://192.168.1.20:11434" --> O["Other computer<br/>Ollama (OLLAMA_HOST=0.0.0.0)"]
    S -- "http://192.168.1.20:11535" --> F["Other computer<br/>face helper (--listen-all)"]
```

- **Ollama:** set `OLLAMA_HOST` to `0.0.0.0` on that computer and restart Ollama.
  - Windows: `setx OLLAMA_HOST 0.0.0.0`, then quit and reopen Ollama.
  - Mac (the app): `launchctl setenv OLLAMA_HOST 0.0.0.0`, then quit and reopen Ollama.
  - Mac (Homebrew): add `OLLAMA_HOST` to the service's plist (`/usr/libexec/PlistBuddy -c "Add
    :EnvironmentVariables:OLLAMA_HOST string 0.0.0.0" <plist>`), then reload it with `launchctl`.
  - Linux: `sudo systemctl edit ollama`, add `[Service]` / `Environment="OLLAMA_HOST=0.0.0.0"`, restart.
- **Face helper:** `sh face-helper/setup.sh --listen-all` (Windows: `.\setup.ps1 -ListenAll`).
- Let ports **11434** and **11535** through that computer's firewall, then set *Setup: AI server address* and *Setup:
  face helper address* to `http://<its IP>:11434` / `:11535`.
- **LM Studio instead of Ollama:** turn on *Serve on Local Network* in its server settings, let its port (1234 by
  default) through the firewall, and set *Setup: AI server address* to `http://<its IP>:1234` - see
  [Or LM Studio](getting-started.md#or-lm-studio-any-openai-compatible-server).

Neither has a password, so only do this on a home network you trust (or over a VPN like Tailscale).

## Windows

> **Stash installed directly on Windows:** set **Settings → System → Python executable path** to your Python's
> full path first (`py -c "import sys; print(sys.executable)"` shows it) - otherwise every task fails with
> *exit status 9009*.

Set up the face helper with `setup.ps1` in the plugin's `face-helper` folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

It finds Python 3.10-3.14, makes the environment in `%LOCALAPPDATA%\face-helper`, checks the bundled models,
downloads CLIP, starts the helper without a window and adds a Startup shortcut. Options: `-ListenAll` (for Docker
Desktop or another computer), `-Gpu` (NVIDIA card), `-From <folder>` (models from a backup), `-Python`, `-Port`,
`-Dest`, `-NoStartup`.

<details><summary>The same steps by hand</summary>

These are the steps a user tested on Windows 11 with Stash running natively (Python 3.12, opencv-python-headless
5.1, numpy 2.5, onnxruntime 1.32) - thank you! `<dest>` is any folder you like, and
`<stash plugins folder>` is where Stash keeps its plugins.

```powershell
# 1. Folder and Python virtual environment
New-Item -ItemType Directory -Force "<dest>\models" | Out-Null
py -3.12 -m venv "<dest>\venv"
& "<dest>\venv\Scripts\python.exe" -m pip install opencv-python-headless numpy onnxruntime tokenizers

# 2. The helper and the three small models, from the plugin's face-helper folder
$src = "<stash plugins folder>\BetterTaggingAI\face-helper"
Copy-Item "$src\face_helper.py" "<dest>"
Copy-Item "$src\models\face_detection_yunet_2023mar.onnx", "$src\models\face_recognition_sface_2021dec.onnx", "$src\models\nudenet_320n.onnx" "<dest>\models"

# 3. The CLIP picture model (about 335 MB)
curl.exe -L -o "<dest>\models\clip_vit_b32_vision.onnx" https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/vision_model.onnx

# 4. For Search by description: CLIP's text model (about 65 MB) and its tokenizer
curl.exe -L -o "<dest>\models\clip_vit_b32_text_quantized.onnx" https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/text_model_quantized.onnx
curl.exe -L -o "<dest>\models\clip_tokenizer.json" https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/tokenizer.json

# 5. Start it, without a console window
Start-Process -FilePath "<dest>\venv\Scripts\pythonw.exe" -ArgumentList "`"<dest>\face_helper.py`"" -WorkingDirectory "<dest>" -WindowStyle Hidden

# 6. Check it: should answer with "ok": true
Invoke-WebRequest http://127.0.0.1:11535/health -UseBasicParsing | Select-Object -ExpandProperty Content
```

- The helper finds its models in the `models` folder next to `face_helper.py`, so that layout is all
  it needs.
- To check the models against [`SHA256SUMS`](../../plugins/BetterTaggingAI/face-helper/models/SHA256SUMS):
  `Get-FileHash <file> -Algorithm SHA256`.
- Step 4 and the `tokenizers` package are only for **Search by description**; they came after the
  steps above were tested, so tell us how they go. Without them, everything else works and Search
  stays hidden.
- **NVIDIA graphics card:** install `onnxruntime-gpu[cuda,cudnn]` instead of `onnxruntime` (uninstall
  `onnxruntime` first if it's there) and the picture models run on the card;
  `http://127.0.0.1:11535/health` shows `"gpu": true`, or `"gpu": false` with a `gpu_note` saying why not.
  `http://127.0.0.1:11535/gpu` shows the details (packages, what onnxruntime offers, the NVIDIA driver, the
  log's last lines and what to do) - setup with `-Gpu` prints it when the card isn't used.
- To start it at login, put a shortcut in your Startup folder (`Win + R`, `shell:startup`) whose
  target is the command from step 5: `"<dest>\venv\Scripts\pythonw.exe" "<dest>\face_helper.py"`.
- With Stash running natively (not in Docker), the add-on looks for Ollama at
  `http://127.0.0.1:11434` and the helper at `http://127.0.0.1:11535` by itself (from 1.7.1). On
  older versions, set those two addresses in the add-on's settings.


</details>

## Graphics cards

- **NVIDIA:** `setup.sh --gpu` (Linux) or `setup.ps1 -Gpu` (Windows) runs the picture models on the card. Check with
  `http://127.0.0.1:11535/health` (`"gpu": true`) or `/gpu` for why not. Faces always run on the processor.
- **Mac:** Apple Silicon runs everything well without extra setup; Apple's own picture tools add aesthetic scores,
  poses, better marker pictures and comic text.

<details>
<summary><b>Technical details: the face helper</b></summary>

A small Python web service (OpenCV, NumPy, ONNX Runtime) on port 11535 (`FACE_HELPER_PORT`), installed in
`~/Library/Application Support/face-helper` (Mac), `~/.local/share/face-helper` (Linux) or
`%LOCALAPPDATA%\face-helper` (Windows). Endpoints: `/faces`, `/embed` (picture fingerprints), `/text` (CLIP text),
`/body`, `/knn`, `/knn_put` + `/knn_stored` (comparing big sets kept in memory), `/index` + `/search` (search by
description), `/apple`, `/ocr`, `/shotcrop`, `/health`, `/gpu`. On a Mac it starts at login (keep it out of
Documents, Desktop and Downloads - programs started at login can't read them).

</details>

---

[← Tasks reference](tasks-reference.md) · [Docs home](README.md) · Next: [Your data →](your-data.md)
