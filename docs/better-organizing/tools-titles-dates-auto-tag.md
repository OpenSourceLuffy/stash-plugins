# Tools: titles, dates, auto tag and studios from accounts

[← Docs home](README.md)

Better Organizing Tools fills in titles and dates from file names, runs Stash's Auto Tag in more places, and gives
scenes a studio from the account in their file name.

## Titles from file names

Scenes, images and galleries without a title get one made from their file name, cleaned up:

| File name | Title |
| --- | --- |
| `Jane Doe - 6 Nov 2026 - Beach Day [11166].mp4` | Beach Day |
| `the haunted house animation 4K.mp4` | The Haunted House Animation |
| `Studio.21.07.08.Garden.Party.XXX.1080p.mp4` | Garden Party |
| `SummerRoadTrip12_hd.png` | Summer Road Trip 12 |
| `IMG_3885.MP4`, `F61E88AC-CF2C-….mp4` | *(none)* |

- Taken out: ids, site names, `(1)`, dates (they go in the date), resolutions and codecs, and a performer's or
  studio's name (unless *Titles: keep performer and studio names* is on).
- Names that are only a camera or app name, a random id or a performer's name get no title.
- An image whose name makes no title gets one from its gallery (`Beach Trip #12`), unless *Titles: don't title
  images after their gallery* is on.
- **Titles: fill in titles from file names** (task, with a preview), *New items: fill in titles from file names*
  (setting), and **Titles: redo titles made from file names** after changing the names setting.
- A title you've set is never changed.

**Title ideas** under the Title box when editing suggest titles from the file name, performers, studio, date and
most telling tags.

## Dates from file names

| File name | Date |
| --- | --- |
| `2023-05-19_video_0042.m4v`, `IMG-20121202-00362.jpg` | 2023-05-19, 2012-12-02 |
| `Studio - 6 Nov 2026 - Title.mp4` | 2026-11-06 |
| `Studio.21.07.08.Name.XXX.1080p.mp4` | 2021-07-08 |

Only full dates count; ambiguous ones (`05-06-2014`) and future ones are left alone. A date you set is never changed.
**Dates: fill in dates from file names** (task) and *New items: fill in dates from file names* (setting).

## Auto tag

Stash's **Auto Tag** adds performers, studios and tags whose names appear in a file's path. Tools uses it in three
more places:

- **New performers, studios and tags** (*New items: auto tag new performers, studios and tags*): when one is
  created, Auto Tag runs for just that one across your library.
- **Auto tag this (from file name)** in a scene's, image's or gallery's ⋮ menu, and **Auto tag selected** in the
  lists - exactly the items you pick, organized ones too.
- **With the AI add-on**, an item gets its file-name matches before the AI looks at it.

*Auto tag: performers named in descriptions* and *… tags named in descriptions too* also match the item's
description (with the plugin's own auto tag, not Stash's task).

> Short, everyday tag names (like "Me") match lots of file names. Turn on **Ignore Auto Tag** on such tags.

## Studios from accounts

**Studios: find scenes' studios from file names and links** gives scenes without a studio a studio for the
`onlyfans.com/…`, `fansly.com/…`, `patreon.com/…`, `instagram.com/…` or `tiktok.com/@…` account in their file name,
title, details or URLs - an existing studio with that name, alias or link, or a new one under a platform studio.
An account name that matches a performer adds them. The AI add-on can also read accounts from watermarks.

<details>
<summary><b>Technical details</b></summary>

- Auto tag matching is the same as Stash's: the name, ignoring case, as a whole word anywhere in the path, with
  spaces also matching `.`, `-`, `_` or nothing; studios and tags by alias too. Anything marked Ignore Auto Tag, and
  gallery-name tags, are skipped.
- Titles made from file names are recorded in `auto_titles.json`, so "redo" only touches titles the plugin set.

</details>

---

[← Tools: suggestions and top tags](tools-suggestions-and-top-tags.md) · [Docs home](README.md) · Next: [Tools: tag pictures, names and hierarchy →](tools-tag-pictures-and-names.md)
