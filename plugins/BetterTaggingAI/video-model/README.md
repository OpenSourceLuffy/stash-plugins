# Video model code (from Auto Seek)

The code Better Organizing AI uses to run the video model for **AI markers** and **positions in
videos**, so neither needs the Auto Seek plugin.

- `auto_seek.py` and `ort_api.py` come from the [Auto Seek](https://github.com/mrx-31415/stash-auto-seek)
  plugin by mrx-31415, version **0.3.1** (its plugin package, `auto-seek.zip`, SHA-256
  `161d7e14a20f5d76de04e139d37d60c5b9633ce6a55dc39f6c285a5221ce182c`). `ort_api.py` is unchanged;
  **`auto_seek.py` is modified** (the runtime hashes, see below). They are licensed under the
  **GNU AGPL-3.0** ([`LICENSE`](LICENSE)), unlike the rest of this repository (MIT); this folder's
  source is the source of that part.
- The add-on runs them with their data in Stash's config folder
  (`plugin-data/BetterTaggingAI/auto-seek/data`). The task **Video model: download it** fills that in:
  the model and every runtime come from this repository's
  [`extras/video-model`](../../../extras/video-model), each checked against its SHA-256; if this
  repository can't be reached, the model and Alpine runtimes are tried at their original addresses.
- What's changed in `auto_seek.py` from Auto Seek 0.3.1 (nothing else is): Microsoft's GitHub releases of ONNX Runtime went away in November
  2026, so the glibc Linux, macOS and Windows runtimes now come from `extras/video-model` too (the same
  1.31.1 libraries, from Microsoft's NuGet package). `auto_seek.py` pins their new SHA-256s and still
  accepts Microsoft's (`sha256_ms`), so a runtime downloaded before keeps working.
- To update: copy `auto_seek.py`, `ort_api.py` and `LICENSE` from a newer Auto Seek release, check the
  model and runtime hashes in `auto_seek.py` still match `extras/video-model/SHA256SUMS` (or add the
  new files there), note the version here, and keep the list of changes above up to date.
- The model's own licence (MIT) is in [`extras/video-model`](../../../extras/video-model), next to the mirrored file.
