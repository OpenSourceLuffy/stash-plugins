# Your data

[← Docs home](README.md)

## What leaves your computer

**Nothing.** The AI model runs in Ollama and the face helper on your own computer (or one on your home network that
you chose). No picture, name or tag is sent to any online service, and nothing needs an account.

What does reach the internet:

- **Downloads you start:** the models (setup, and the video-model task).
- **Tag descriptions** (Tools): the tag's name is looked up on StashDB, E-Hentai's and Danbooru's wikis.
- **Update check:** about twice a day your browser reads the plugins' public version list and changelogs on GitHub
  to tell you about new versions (it sends nothing about your library). **Don't show again** in the update window
  turns it off.
- **Report a problem** (setup page) opens a GitHub issue *for you to read and submit*; it leaves out file paths,
  addresses and names.
- **? Help** links open these docs on GitHub.

```mermaid
flowchart LR
    subgraph home["Your computer or home network"]
      S[Stash + plugins] <--> O[Ollama]
      S <--> F[Face helper]
      S --- D[("Small files in the<br/>plugins' folders")]
    end
    S -. "only downloads you start" .-> I((Internet))
```

## What's kept, and where

The plugins keep small files in their own folders (`plugins/BetterTaggingAI` and `plugins/BetterTaggingTools`).
**Deleting them is safe** - the add-on just forgets what it remembered and works things out again (fingerprints
need scanning again).

| File | What it remembers |
| --- | --- |
| `better_organizing.db` | every item's look-alike fingerprint and the faces found in it (since 1.13 - see [The database](#the-database)) |
| `face_index.json` | each performer's known faces |
| `video_frames/`, `sprite_frames/` | frame fingerprints for AI markers and search by picture |
| `machine_tags.json` | which tags the add-on added (so it never learns from its own guesses) |
| `tag_review_not.json` | your No answers in Review |
| `tag_watch.json` | a snapshot of everyone's tags, to notice what you take off |
| `night_added.json`, `night_review_done.json` | what each nightly job added, and your answers |
| `look_bars.json` | each tag's bar |
| `ai_done.json`, `body_done.json`, `handle_scan.json` | which items the tasks have done |
| `night_jobs_last.json`, `job_lists.json` | the nightly and after-scan lists and how they last ran |
| `*_cache.json` | worked-out suggestions, kept a few minutes |
| Tools: `auto_tags.json`, `auto_titles.json`, `gallery_tags.json` | which top tags, titles and gallery tags it set |

Kept in Stash's config folder instead (so updating the plugin keeps them): the video model
(`plugin-data/BetterTaggingAI/auto-seek`), original scene covers (`cover-originals`) and original screenshots
(`screenshot-originals`).

## The database

Since 1.13 the biggest records - every item's look-alike fingerprint and the faces found in it - are kept in one
database file, `better_organizing.db` (SQLite, built into Python: nothing to install), instead of `look_items.json`
and `face_items.json`. Those two files were read whole by almost everything the add-on does and rewritten whole on
every save: fine for a few thousand items, minutes and gigabytes of memory for millions. The database reads and
saves just the items it needs.

**Moving in happens by itself**, once, the first time after updating:

- **A small or medium library** (up to roughly 300,000 items) moves in a few seconds the first time something needs
  the records. You'll see a line in the log: *look_items.json: 15376 item(s) moved into better_organizing.db*.
- **A big library** moves in the background (about 10 seconds per million items, on a normal disk). Until it's done,
  Review and the tasks that need the records say *Moving your scan records into the add-on's database (45%, about 2
  min left)* instead of working; everything else works as usual. Nothing needs to be done - it carries on by itself.
  **Data: move the scan records into the database now** does the same as a task, with a progress bar.
- Before moving, it checks there's room (about the size of the two files, free next to them) and that it can write
  there. If not, it says so and changes nothing.
- **The old files are kept** as `look_items.json.before-db` and `face_items.json.before-db`. They aren't used any
  more: delete them once the add-on has worked well for a while.

**Is it all right?** The setup page (`/ai-setup`) has a **Database** section, and **Data: check the database**
checks it thoroughly (that it opens, saves and is intact, the disk space, how the move went) and says what to do
about anything wrong. More in [Troubleshooting → The database](troubleshooting.md#the-database).

**Going back to an older version** (1.12 or before): run **Data: write the records back as JSON files (before going
back to 1.12)** first, then install the older version - it finds its files as it left them. Keep
`better_organizing.db`: when you update again, whatever the older version scanned meanwhile is brought in, and
nothing twice.

<details>
<summary><b>Technical details</b></summary>

- Tables `looks` (key, file path, 512-byte fingerprint) and `faces` (key, file path, the rest as JSON), one row per
  scene / image, keyed `scene:ID` / `image:ID`; `meta` counts each table's changes (what cached results compare
  against).
- Saved with SQLite's rollback journal, not WAL: on a folder Docker Desktop shares with a Mac, WAL mode corrupted
  test databases within seconds when several tasks saved at once; the rollback journal never did. Saves also take the
  add-on's own lock, as the JSON files did.
- The move reads the JSON files a megabyte at a time (a 6-million-item file doesn't have to fit in memory: a million
  items moved with 53 MB), in one transaction: if it fails, nothing is kept and the old files stay where they are.
  The background move notes its progress in `store_move.json`.
- Checked before release against the old files on the author's library: every Review tab and Healthy tags give the
  same results.

</details>

## What it changes in Stash

- **Tasks only add** - tags, performers, studios, titles, details, markers - and skip what's done. Nothing you set
  yourself is overwritten (a title, a date, a cover you picked, a tag picture you chose).
- **Nothing is deleted** except when you say so in Review (merging or deleting a studio, removing a tag in Check),
  and those can be undone.
- Things that replace something (scene covers, cropped screenshots) keep the original and have a task to put them
  back.

## Starting over

- One feature: delete its file above (e.g. `tag_review_not.json` forgets your No answers).
- Everything: delete the plugin's folder's `.json` files, `better_organizing.db` and the `video_frames` /
  `sprite_frames` folders, then run
  the [first runs](getting-started.md#4-first-runs-in-this-order) again.
- The face helper: on a Mac, `launchctl bootout gui/$(id -u)/face-helper`, then delete
  `~/Library/LaunchAgents/face-helper.plist` and its folder; `ollama rm gemma3:4b` removes the model.

---

[← Models and hardware](models-and-hardware.md) · [Docs home](README.md) · Next: [Troubleshooting →](troubleshooting.md)
