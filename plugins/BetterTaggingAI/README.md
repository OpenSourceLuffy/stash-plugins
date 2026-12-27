# Better Organizing AI Add-on (local AI)

Local AI for Stash: it tags scenes and images, writes titles and descriptions, recognises your performers' faces,
reads studios from watermarks, finds markers, searches by description or picture, and keeps your tags healthy.
Everything runs on your own computer (an [Ollama](https://ollama.com) model plus a small helper program), so no
picture ever leaves it.

It works best next to [Better Organizing Tools](../BetterTaggingTools), and works on its own too.

**📖 [Full documentation](../../docs/better-organizing/README.md)** - every feature, setting and task, with
pictures and diagrams. Each of the add-on's pages, settings groups and task groups also has a **? Help** link to
the right page.

<table><tr><td><img src="../../docs/screenshots/Review_Swipe.png" width="260" alt="A Tags → Suggested card"></td><td><img src="../../docs/better-organizing/images/healthy_tags.png" width="260" alt="Healthy tags"></td><td><img src="../../docs/better-organizing/images/search_picture.png" width="260" alt="Search by picture"></td></tr></table>

*Review, Healthy tags and Search by picture. (Pictures are stand-ins; names and tags are examples.)*

## How it's different

- **Runs on a Mac (and any ordinary computer)** - no special graphics card; about 5 s a picture on an Apple M4.
- **Stays on your computer** - a small open model in Ollama and a tiny local helper; nothing uploaded, no account.
- **Learns your tags, not someone else's** - it only picks from your tag list and learns from what you've tagged,
  plus who's in the item, its gallery and the tags that usually go together.
- **Suggests; you decide** - the [Review](../../docs/better-organizing/review.md) page shows suggestions to accept
  with a swipe, and every change can be undone. Tags you take off stay off.

## What it does

| | |
| --- | --- |
| **Tags** | look-alike, AI model, body and clothing tags, poses, rare tags, a bar for each tag - [How tagging works](../../docs/better-organizing/how-tagging-works.md) |
| **Review** | faces, tags, studios and galleries to accept or turn down, and what the nightly jobs added - [Review](../../docs/better-organizing/review.md) |
| **Healthy tags** | what skews your tags and how to fix it - [Healthy tags](../../docs/better-organizing/healthy-tags.md) |
| **Faces** | finds your performers, and new people who keep turning up - [Faces](../../docs/better-organizing/faces.md) |
| **Markers** | AI markers where scenes shift, marker tags, positions in videos - [Markers](../../docs/better-organizing/markers.md) |
| **Search** | by description, by picture (contact sheets), find more pictures for a tag - [Search](../../docs/better-organizing/search.md) |
| **Text and pictures** | AI titles and details, studios from watermarks, tag and marker pictures, covers - [Titles, studios and pictures](../../docs/better-organizing/titles-studios-pictures.md) |
| **Automation** | new items after a scan, nightly and after-scan jobs - [Automation](../../docs/better-organizing/automation.md) |

## Install

1. Install the plugin from this repository's source (see the [main README](../../README.md)).
2. Install [Ollama](https://ollama.com) and run `ollama pull gemma3:4b`.
3. Install the face helper: `sh face-helper/setup.sh` from this plugin's folder (Windows: `setup.ps1`).
4. To use Text Semantics, install its separate RapidOCR environment from this plugin's folder:

   **Windows (PowerShell):**

   ```powershell
   Set-Location X:\plugins\BetterTaggingAI
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\text-semantics-ocr\setup.ps1
   ```

   If Stash runs in Docker, add `-ListenAll` to the setup command. The execution-policy bypass applies only to that PowerShell process.

   **macOS/Linux:**

   ```sh
   cd /path/to/plugins/BetterTaggingAI
   sh text-semantics-ocr/setup.sh
   ```

   If Stash runs in Docker, add `--listen-all`. This creates a separate environment for RapidOCR and language detection, then starts its local service; it does not install packages into face-helper or Stash's Python. Re-run setup to add updates such as `langdetect`.
5. Open **AI setup & troubleshooting** (`/ai-setup`) and follow it.

Step by step: [Getting started](../../docs/better-organizing/getting-started.md). Other computers, Windows and
graphics cards: [Models, hardware and other computers](../../docs/better-organizing/models-and-hardware.md).

## Models

| Model | Used for | Comes with the plugin? |
| --- | --- | --- |
| YuNet, SFace | finding and recognising faces | ✅ in [`face-helper/models`](face-helper/models) |
| NudeNet 320n | body tags | ✅ |
| CLIP ViT-B/32 | look-alikes and search | ⬇️ downloaded by `setup.sh` |
| Gemma 3 4B | everything marked "(AI model)" | ⬇️ `ollama pull gemma3:4b` (switchable) |
| Auto Seek's video model | AI markers and positions | ⬇️ downloaded by a task |

Why these: [Models, hardware and other computers](../../docs/better-organizing/models-and-hardware.md).

## Image text and semantic tags

After installing the RapidOCR service above, run **Text Semantics: extract text from images** to read writing from every attached image file. OCR runs locally in its
own virtual environment; RapidOCR itself does not use Gemma or the face-helper. The optional translation setting uses the configured Ollama AI model. Text Semantics evaluation and preview also require
this service to be installed and running. Without it, the extension stops before contacting the embedding model.
Extracted text is saved in the image's Stash custom field named `caption`; the isolated service uses `langdetect` to fill `caption_lang`. The original caption is kept as recognized, un-translated text. If Stash runs in Docker, install with `-ListenAll` (Windows) or `--listen-all` (macOS/Linux)
so the container can reach the service; set **Setup: Text Semantics OCR service address** if it uses a different host or port.
The extraction task also maintains the image custom field `text_extracted`, set to `true` only when `caption` contains
non-whitespace text. In Stash, open **Images → Filter → Custom fields**, choose `text_extracted`, and use **is not null**
to show images with extracted text; use **is null** for images without it. Re-run the extraction task once to populate this
filter marker for captions extracted before this feature was added. Empty and whitespace-only captions count as no text.
That field name can collide with a caption field used by another plugin or workflow; enable **Text Semantics: overwrite
existing captions** only when replacing its contents is intended. Very tall or wide images are sent as a single image
and are not tiled. By default, images with a side longer than 512 pixels are downscaled proportionally before OCR;
change **Text Semantics: maximum image dimension for OCR (pixels)** if small writing needs more detail. OCR results
shorter than **Text Semantics: minimum extracted text length (characters)** are discarded; the default is 30 characters
to filter out short watermarks and usernames while retaining sentence-length text. This threshold applies per image file
and changing it invalidates cached no-text results. Run
**Text Semantics: evaluate image captions for tags** to queue supported suggestions in
**Review > Tags (Semantics) > Suggested**. The matcher compares each caption chunk with a normalized average embedding of eligible captions on images carrying each tag. Tag names and aliases are display labels only; they do not affect the score. The selected classifier starts with the best chunk-to-centroid score, then subtracts a cautious penalty from explicit No answers: up to half the caption's non-negative similarity to the tag's No centroid, shrunk when there are fewer No examples (`0.5 × nNo / (nNo + 3)`). Healthy Tags compares this with positive-centroid-only scoring on held-out `Captions:` examples when there are enough assigned Yes and explicit No answers. Unassigned tags are unknown and are never treated as negatives. It does not call a generative judge. Install the
default embedding model with `ollama pull embeddinggemma-2:270m`. The 10-image preview makes no Review or Stash changes.
The preview includes top candidates below the Medium threshold so you can inspect and tune the caption-only cosine scores.
Each tag prototype is built only from eligible captions on images carrying that tag, with Medium and High cosine thresholds of 0.35 and 0.45 and at most three suggestions per image. Cosine values are raw similarity scores, not percentages. Captions need 140 non-whitespace characters for matching; this gate preserves CJK and other space-less text. **Text Semantics: child tags don't teach their parent tags** is off by default, so an image tagged with a child tag also trains the semantic prototypes for its parent tags. On, each tag learns only from images directly assigned to it. Parent tags still aren't suggested for an image already carrying one of their child tags. Use **Manage tag eligibility** in the Text Semantics settings to see each tag's automatic caption-coverage status and choose **Automatic**, **Include**, or **Exclude**. Automatic excludes a tag when fewer than 25% of its tagged images have `text_extracted=True`, regardless of its image count; tags with no tagged images are excluded until coverage exists. Coverage uses the explicit extraction marker, not caption text alone. Tags created or selected from semantic **New** groups are automatically included. Optional translation is controlled by **Text Semantics: translate extracted captions** (off by default). When enabled, the configured Ollama AI model translates captions in parallel with OCR and saves the result separately in `caption_translated`; the original `caption` stays unchanged. Set **Text Semantics: target language for translation** to a language code such as `en` or a language name. The evaluator uses a cached translation only when it matches the current caption, target language, and translation model. Visual look-alike learning separately leaves out images whose original caption exceeds **Text Semantics: visual learning caption cutoff (characters)** (default 140 non-whitespace characters). Those images can still receive visual suggestions and remain in the text-semantic pool; set the threshold to 0 for no cutoff.
**Text Semantics: clear local cache** clears extraction and matching caches and removes `caption`, `caption_lang`,
`caption_translated`, and `text_extracted` from Stash images.

Text Semantics also has a **New** category under **Review > Tags (Semantics)**. It clusters eligible caption embeddings by local cosine density, using the cohesion of same-tag caption pairs to set the cutoff when enough examples are available. Candidate groups need at least twenty images and are hidden when one existing tag already covers most of the group or most images come from one gallery or folder. You can create a new tag or add the group to an existing tag using the same undoable actions as look-alike groups.

## Notes

- Stash v0.31 (tested); plugin tasks use Python's standard library; ffmpeg (the one Stash uses). Text Semantics OCR has its own RapidOCR environment, which also installs `langdetect` for caption language detection.
- The code is in `btt_core.py`, shared with Better Organizing Tools, so each plugin works on its own.
- What it keeps and what leaves your computer (nothing): [Your data](../../docs/better-organizing/your-data.md).
- Something not working? [Troubleshooting](../../docs/better-organizing/troubleshooting.md).
- Changes: [changelog](CHANGELOG.md).
