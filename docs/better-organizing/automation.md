# Automation

[← Docs home](README.md)

Both plugins can do their work by themselves: right after a scan for new items, and every night for the whole
library.

## New items after a scan

Turn on what you want under **Settings → Plugins → Better Organizing AI → New items** (AI tags, titles, details,
studios from watermarks) and **Better Organizing Tools → New items** (titles and dates from file names, auto tag,
gallery-name tags).

With **New items: wait until night for the AI model steps** on, new items get only the quick steps straight away
(file-name tags, look-alike tags, body tags, faces - about a second each) and the AI model's slow steps run at
night, so a big scan doesn't hold Stash up for hours.

```mermaid
flowchart LR
    S["Scan finds new files"] --> Q["Quick steps now<br/>file names · look-alikes · body · faces"]
    Q --> W{"Wait until night?"}
    W -- yes --> N["AI model steps at night"]
    W -- no --> A["AI model steps now"]
```

## Nightly and after-scan jobs

The **Nightly & after-scan jobs** page (🌙 on the setup page, the link above the add-on's tasks, or `/ai-nightly`)
has two lists:

- **Every night** - at the night time (default 03:00, in your time zone).
- **After a scan** - when a scan you start finishes (not one the night run starts).

![Nightly & after-scan jobs](images/nightly_jobs.png)

Each list can hold **Stash's own tasks** (back up, scan, clean, identify, auto tag, generate, clean generated files,
optimise) and **any plugin's tasks**, in the order you give them (**↑ Up / ↓ Down**). Stash runs one job at a time;
each waits until the one before - and what it set off - has finished. **Run them now** starts a list straight away,
and **Last run** shows how each job went.

- **Clean** is skipped if a library folder is missing or empty that night, so an unmounted drive can't empty your
  library.
- New items saved for tonight are always done, even if their task isn't in the list.

### A good nightly order

```mermaid
flowchart TD
    A[Back up the database] --> B[Scan for new files]
    B --> C[Identify / Auto Tag<br/>if you use them]
    C --> D[Dates / titles from file names]
    D --> E[Faces: scan, learn, find]
    E --> F["Tags: scan for look-alikes"]
    F --> G["Tags: learn each tag's bar"]
    G --> H[Tags: look-alike tags / tonight's new items / body tags]
    H --> I[Markers: AI markers, then Search: scrubber thumbnails]
    I --> J[Studios, titles, top tags, pictures]
    J --> K[Generate, Optimise last]
```

Scan first (so the rest see new files), the look-alike scan before anything that uses look-alikes, and the bars
right after the scan. [Healthy tags](healthy-tags.md#nightly-jobs-that-add-tags) checks your list for jobs that
undo each other.

## What happens to your answers overnight

- Tags you took off stay off: the nightly runner notes what you removed before it starts, and no job of the add-on's
  or Tools' puts it back.
- Everything the night's jobs added shows in **Review → Tags → [Last night](review.md#last-night)** the next
  morning, with the job that added it.

<details>
<summary><b>Technical details</b></summary>

- A small background timer, started by the add-on whenever it runs, wakes at the night time and starts the list.
  Stash's tasks use the options saved on Stash's Tasks page.
- A tracker follows each queued job (every 15 s), waits for Stash's job queue to be clear (20 s, at most 45 min)
  before the next, and records each result in `night_jobs_last.json`.
- Before the first job, after each one and at the end, `tag_watch.json` is compared with everyone's tags: a tag that
  appeared is noted with the job (`night_added.json`, 5 nights kept) and a tag you removed that reappeared is pinned
  on it.
- After a scan, the list starts about 30 seconds after the last scan finishes, once; a cancelled scan doesn't start
  it.

</details>

---

[← Titles, details, studios and pictures](titles-studios-pictures.md) · [Docs home](README.md) · Next: [Tools: suggestions and top tags →](tools-suggestions-and-top-tags.md)
