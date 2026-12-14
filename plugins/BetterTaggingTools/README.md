# Better Organizing Tools

Tags each performer and studio with the tags used most often on their scenes, images and
galleries (and each gallery with its photos' most used tags), then suggests tags while you edit. It also adds bulk tagging to performer and
gallery pages, can tag a gallery's photos with the gallery's name, can give tags without
a picture one from your library, keeps tag names consistently capitalised, auto tags from file
names in more places than Stash does, fills in dates and titles from file names, suggests title ideas,
and gives scenes a studio from the account link in their file name.

No AI is involved. For AI tags, AI titles and reading watermarks, add the
[Better Organizing AI Add-on](../BetterTaggingAI): its buttons and tasks sit next to these.

![Suggested tags under the Tags box](../../docs/screenshots/Tag_Suggestions.png)

*Editing a photo: one click adds a suggested tag. (Shown with example names and tags.)*

## Suggested tags

Under the **Tags** box when you edit a scene, image or gallery:

The first row comes from the first of these the item has:

| The item has… | You see |
| --- | --- |
| Tags | **Goes with [tag]**: the tags most often found together with the ones it already has |
| A gallery | **Common in [gallery]**: the tags used most on that gallery's photos |
| Performers | **Common on [Name]'s scenes** (or images, galleries): the tags used most on that performer's items |
| A studio | **Common on [Studio]'s scenes** (or images, galleries): the tags used most on that studio's items |
| None of these | **Most used scene tags** (or image tags, …) across your library |

If one finds nothing new to suggest, the next one is used. With performers picked, **[Name]'s top
tags** is shown as well.

- **Goes with** looks at each tag already chosen (up to the 12 added last) on its own: which other
  tags usually come with it, on items of the same kind (scenes on a scene, images on an image, and so
  on). Tags that go with several of the chosen ones come first; a tag shows if it's with one of them
  at least 15% of the time. Hover over a tag to see why ("with Missionary 73% of the time · ...").
- The performer row works the same way: items with all the picked performers, else any of them.
  Once you add a tag, **Goes with** takes over.
- Click a tag to add it, or **Add all**. They go into the form like any other tag, so you still press **Save**.
- The rows update as soon as you change the tags, galleries, performers or studio in the form. Adding a
  suggested tag narrows the next suggestions.
- Tags already on the item aren't suggested.
- **Tags: never add or suggest these** are never suggested, and aren't used for **Goes with**.
- With [Better Organizing AI](../BetterTaggingAI) installed, body tags (the ones its body-part detector
  adds from what's shown, and their size tags) are left out of every row: they're neither suggested
  nor used for **Goes with**.

## Suggested galleries

![Suggested galleries under the Galleries box](../../docs/screenshots/Gallery_Suggestions.png)

*Editing a photo: one tap puts it in a suggested gallery (example names).*

Under the **Galleries** box when you edit an image, **Suggested** shows up to 6 galleries it
might belong in. Only galleries made in Stash are suggested, since a photo can't be put in a zip or
folder gallery. Each gallery scores points for:

- the share of the other photos **in the same folder** that are in it (up to 3 points; at least 10%
  of them must be),
- the share of the photos in the folder **around** that one that are in it (up to 1.5; at least 15%;
  not counted when that's a library folder from Settings → Library),
- the share of the **same performers'** other photos that are in it (up to 2),
- a tag on the photo with **the gallery's name** (2).

Hover over one to see why. Tap one to add it (then **Save**). Galleries it's already in aren't
suggested. With [Better Organizing AI](../BetterTaggingAI) installed, an **AI** row adds galleries
that the photo's look-alikes are in.

## Top tags for performers, studios and galleries

The **Top tags: tag performers with their top tags** task counts the tags on every performer's scenes,
images and galleries and adds their most used ones (10 by default) to the performer.
**Top tags: tag studios with their top tags** does the same for studios, and **Tag galleries with their top
tags** gives each gallery the most used tags of its photos (gallery-name tags never count).

- After that, whenever you save a change to the tags or performers of a scene, image or gallery,
  the performers in it are recounted. Batch edits are handled once at the end, in a background job.
  Turn on **Top tags: refresh studios' on edit** and **Top tags: refresh galleries' on edit** to keep
  studios and galleries up to date the same way.
- Performers only get tags that fit their gender: a woman isn't given male body or "(Male)"
  tags because her scenes have them, nor a man female body tags. (Only for performers marked
  Female or Male; tags naming both, like "Older Man / Younger Woman", and action tags are fine.)
- Tags the plugin added are taken off again when they drop out of the top list.
  **Tags you added yourself are never removed.**
- **Preview top tags** writes what the three tasks would change to the log without changing anything.

### Tags to ignore

Under the **Tags: never add or suggest these** setting, the plugin suggests tags that look like housekeeping rather than
what's shown: ones named like a note or a process ("Categories", "Site_Process", "To Review"...) or
that group other tags. With [Better Organizing AI](../BetterTaggingAI), "its items don't look alike" backs
a suggestion up. Hover for how many items each is on and why; tap to add it to the list.

## Bulk tagging

<img src="../../docs/screenshots/Bulk_Tag.png" width="420" alt="The bulk tag window">

- **Performer pages:** a **Bulk tag scenes, images & galleries…** button adds (or removes) tags on everything that performer is in.
- **Gallery pages:** the tags button in the image toolbar (also in its **…** menu) tags every photo in the gallery, just the ones you've selected, and/or the gallery itself.
- The performer's top tags are suggested in the window, and you can create new tags there.
- It runs as a background job, so you can follow it under **Settings → Tasks**.

## Tag descriptions

**Tag descriptions: fill in empty ones** gives every tag without a description one, looking in order at:
the stash-box the tag is linked to (StashDB, ThePornDB...), StashDB by exact name or alias, the
E-Hentai wiki (comic and doujinshi tags), and Danbooru's wiki (only its general tags, not artists or
characters). **Preview tag descriptions on 30 tags** shows what it would write first.

- Only empty descriptions are filled. Names, aliases and descriptions you've written stay as they are.
- Story or chapter names that start with a number ("12. Family Values 1 - ...") are skipped.
- A second or two per tag; cancel and run again to carry on.

## Gallery-name tags

Turn on **New items: tag gallery images with the gallery's name** and every photo in a gallery gets a tag
named after it (its title, or the zip or folder name). New galleries, renamed ones, scanned
photos and photos you move into a gallery are kept up to date. Run the **Tag gallery images with
the gallery's name** task once for the galleries you already have.

- An existing tag with the same name is reused.
- The gallery's studio is left out of the name ("[Studio] Beach Day" → "Beach Day"), unless the name is only the studio. Image titles made from gallery names do the same.
- Renaming a gallery swaps its photos over to the new name's tag.
- Tags that are just a gallery's name - named after it and (almost) only on its photos, like a comic's
  title - never count towards top tags, suggestions or look-alikes. A category folder's tag that's also used
  elsewhere ("Outdoor") counts like any other.
- Photos added from a gallery's **Add** tab don't trigger anything in Stash, so re-run the task to pick those up.

## A studio's tags on its items

Gives a studio's **scenes, images and galleries** the tags on the studio itself (the top tags this
plugin added and any you added by hand).

- **One studio:** **Tag all items with this studio's tags…** on the studio's page. The window lists
  each of the studio's tags and how many items would get it; untick any you don't want, and choose
  scenes, images and/or galleries.
- **Every studio:** the **Top tags: tag studios' items with the studio's tags** task (run **Preview studio
  tags on their items** first to see what it would add in the log).
- Only a studio's own items, not its sub-studios'. Nothing is removed. **Tags: never add or suggest these** are
  never copied.
- A top tag can be one only some of the studio's items have, so check the list before adding.

## A gallery's tags, performers and studio on its images

Gives every image in a gallery the gallery's **tags** and **performers**, and its **studio** if the
image has none yet.

- **One gallery:** **Tag images with this gallery's tags, performers & studio** in the **…** menu of
  the gallery's image list (or the gallery's **⋮** menu).
- **Several:** select them in the Galleries list and use **Tag images with their gallery's tags,
  performers & studio** in its **…** menu.
- **Every gallery:** the task **Gallery images: add the gallery's tags, performers and studio**,
  with **Preview gallery tags, performers and studio on images** to check first.
- It only adds: nothing is taken off, and a studio an image already has is kept.
- Tags this plugin added to a gallery as its top tags (counted from its images) aren't copied back
  down, or a tag on a few images would spread to all of them.
- Galleries tagged as sexual content involving minors are skipped.
- It runs as a background job; follow it under **Settings → Tasks**.

### Combine numbered series

The task **Galleries: combine numbered series** opens a window listing galleries that are parts of
one series: named alike with a part number, like "Family Values 1 - An Unexpected Guest", "Family
Values 2 - Game Night" (also "Part 2", "Vol. 3", "#4"; a reading-order number in front such as
"12." is ignored). **Combine** makes one new gallery with all their pages in order and a chapter at
the start of each part. Stash has no sub-galleries, so chapters stand in for them. You can rename
the series and untick parts first.

- The parts stay as they are (a gallery made from a zip or folder would come back on the next scan
  anyway), tagged **Combined into a series** so you can filter them out of the Galleries page.
- The new gallery gets the parts' studio, their performers, the tags all parts share, and the first
  part's cover.
- **Undo** in the window deletes the combined gallery (it's made in Stash, so no files are touched)
  and untags the parts.
- With the AI add-on, the same suggestion shows in **Review → Galleries → Suggested**.

## Tag pictures

The **Tag pictures: give tags without one a picture from your library (by tags)** task gives every tag without a picture
the photo that's most "about" that tag (the one with the fewest other tags, then the highest
rated). If there's no photo, it uses a scene screenshot, then a marker or gallery cover. Turn
on **Tags: give tags a picture automatically** to do the same whenever a tag without a picture gets used.
Tags that already have a picture are never changed.

**A picture is never used for two tags.** Related tags often share their best photo, so
the plugin compares each candidate with the pictures other tags already have and moves on to the
next one if it's taken. The rarest tags pick first, since they have the fewest pictures to choose
from. When a tag only appears on scenes that lots of other tags share, it takes a different frame
from one of those videos instead (using Stash's own ffmpeg). If every picture a tag has is already
another tag's, it's left without one (or keeps its old one) rather than sharing. With the
[AI add-on](../BetterTaggingAI)'s face helper running, pictures that look the same (variants of a
comic page, near-identical shots) count as the same picture too. Tags that are only on a gallery
can use the pages inside it, not just its cover.

**Good-looking pictures first.** With the AI add-on's face helper on a Mac, each candidate gets Apple's
aesthetics score (sharp, well lit, well framed). One that scores low (blurry, dark, a phone
screenshot) is passed over for the next; if none of the next 15 does better, the best of them is used,
so tags whose pictures are all comic pages or screenshots still get one.
Photos come first: one that isn't dark, blurry or a screenshot is used before any scene screenshot,
marker or video frame, even a better-scoring one.

### Don't like a tag's picture?

On the **Tags** page, select one or more tags and choose **••• → Pick a new picture**. Each one
gets its next-best picture by the same rules (never one another tag has), and the cards update
straight away. Press it again for another; it remembers a tag's recent pictures, and cycles back
through them once there's nothing new left.

### From a scene

On a scene's page, **⋮ → Use a frame as a tag's picture…** (next to Stash's own thumbnail
options) lets you pick any moment of the video as a tag's picture:

<img src="../../docs/screenshots/Frame_Tag_Picture.png" width="420" alt="Choosing a frame as a tag's picture">

1. It opens at the player's current position. Type a time instead (`1:23`, `1:02:03` or `83.5`), or scrub the video and press **Use current position**.
2. Choose the tag: one of this scene's tags with one click, or any tag from the picker.
3. Compare the tag's current picture with the new frame, then press **Set**.

The frame is taken from the video file at full quality (using Stash's own ffmpeg), so typing a
time doesn't move the video you're watching.

### Pictures for tags that share one

Already have tags sharing a picture? **Tag pictures: give tags that share a picture their own** fixes them: in
each group the rarest tag keeps the picture and the others get a new one. The first run compares
every tag's picture once, which can take a few minutes.

### A fresh picture for every tag

**Tag pictures: give every tag a new one (replaces earlier picks)** gives *every* tag a different picture
from the one it has now, picked the same way (unique, rarest tags first). Pictures you set yourself
(on the tag's page, or with Use a frame) since 2.6.0 stay - the plugin notes which pictures it picked,
so a different one on a tag is yours; it can't tell for pictures set before then. The old pictures
can't be brought back, so make a backup first (**Settings → Tasks → Backup**). A tag with no other
picture available keeps the one it has. With the [AI add-on](../BetterTaggingAI), its **Tag pictures**
page lets you choose tag by tag instead.

## Auto tag

Stash's **Auto Tag** adds performers, studios and tags whose names appear in a file's path. This plugin
uses it in three more places:

- **New performers, studios and tags** (setting **New items: auto tag new performers, studios and tags**): when
  one is created, by hand, by a scraper or by another plugin, Stash's Auto Tag runs for just that one
  across your library. No need to remember to run the whole task.
- **Auto tag this (from file name)** in the ⋮ menu of a scene, image or gallery page (a gallery: the
  gallery and its images), and **Auto tag selected (from file names)** in the ••• menu of the scene, image
  and gallery lists. Stash's own task can only be pointed at whole folders; these do exactly the items
  you pick, and also work on organized items.
- **With the [AI add-on](../BetterTaggingAI)**: before the AI looks at an item, it gets its file-name
  matches first, so the AI only adds what the file name doesn't already say.

**Descriptions too** (settings): with **Auto tag: performers named in descriptions** on, the plugin's
own auto tag (the menu items and the AI add-on's step, not Stash's task) also adds performers named
in the item's description. **Auto tag: tags named in descriptions too** adds tags as well; it's
separate because descriptions are sentences, so everyday words that are also tag names ("Good",
"Home") match often - turn on **Ignore Auto Tag** for those tags. The studio only ever comes from
the path.

The matching is the same as Stash's: the name, ignoring case, as a whole word anywhere in the path
(folders included), with spaces in the name also matching `.`, `-`, `_` or nothing. Studios and tags
also match by their aliases. A studio is only set when the item has none. Anything marked
**Ignore Auto Tag** is skipped. So are the plugin's gallery-name tags.

> Short, everyday tag names (like a tag called "Me") match a lot of file names. Turn on
> **Ignore Auto Tag** on such tags (edit the tag) to keep them out.

## Studios from accounts

Many downloaded clips name the account they come from in the file name or link. **Studios from
accounts: from file names and links only** gives scenes **without a studio** a studio for the
`onlyfans.com/…`, `fansly.com/…`, `patreon.com/…` (or `Patreon: name`), `instagram.com/…` or
`tiktok.com/@…` account in their file name,
title, details or URLs:

- An existing studio with that name, alias or profile link is used; otherwise a new one is made,
  with the profile link, under a parent studio for the platform (**OnlyFans**, **Fansly**,
  **Patreon**, **Instagram** or **TikTok**, made if needed). A scene that already has a studio is never changed.
- An account name that matches a performer's name or alias (ignoring case, spaces and dots, so
  `janedoe` matches *Jane Doe*) or one of their profile links adds that performer to the scene.

The [AI add-on](../BetterTaggingAI) can also read the account from the watermark in a video or photo.

## Dates from file names

Scenes, images and galleries without a date can get the one in their file name, or in the name of
the folder they're in:

| File name | Date |
| --- | --- |
| `2023-05-19_video_0042.m4v`, `IMG-20121202-00362.jpg` | 2023-05-19, 2012-12-02 |
| `Studio - 6 Nov 2026 - Title.mp4`, `Name 17 may 2026 title.mp4` | 2026-11-06, 2026-05-17 |
| `Studio - November 6th, 2025 - Title.mp4` | 2025-11-06 |
| `Studio.21.07.08.Name.XXX.1080p.mp4` (scene release names) | 2021-07-08 |
| `05-27-2014 17_26_15.jpg`, `ScreenRecording_05-19-2025 …` | 2014-05-27, 2025-05-19 |

Only full dates count, so a lone year (`1998_IMG_0004`) or a month (`01-January`) is ignored, and so
are dates in the future. When it can't tell the day from the month (`05-06-2014`), the file is left alone.
A date you've already set is never changed.

- **Dates: fill in dates from file names** (task), with **Preview dates from file names** to check first.
- **New items: fill in dates from file names** (setting): new items from a scan get their date.
- **Auto tag this / Auto tag selected** (and the AI add-on) fill in empty dates too.

## Titles from file names

Scenes, images and galleries without a title can get one made from their file name, cleaned up:

| File name | Title |
| --- | --- |
| `Jane Doe - 6 Nov 2026 - Beach Day [11166].mp4` | Beach Day |
| `the haunted house animation 4K.mp4` | The Haunted House Animation |
| `Studio.21.07.08.Garden.Party.XXX.1080p.mp4` | Garden Party |
| `SummerRoadTrip12_hd.png`, `it_s a trap.jpg` | Summer Road Trip 12, It's a Trap |
| `IMG_3885.MP4`, `RPReplay_Final1571040512.mp4`, `FullSizeRender.MOV` | *(none)* |
| `F61E88AC-CF2C-4A72-….mp4`, `v12044gd0000cj7f7….mp4`, `XplFXgK.jpg` | *(none)* |

- Taken out: `[ids]` and `[site names]`, `(1)`, dates (they go in the date field), resolutions and
  codecs (`1080p`, `4K`, `HEVC`), download-site names, and a performer's or studio's name when
  it's its own `-` part or starts the name. Turn on **Titles: keep performer and studio names**
  to keep names (`Jane Doe - Beach Day`); a name repeated as its own part is still only kept once.
- Underscores and dots become spaces, and `CamelCaseNames` and `name12` are split up. All-lowercase
  or ALL-CAPS names are capitalised like tags (using **Naming: special spellings (tags too)**).
- Names that are only a camera or app name (`IMG_…`, screen recordings, `FullSizeRender`), a random
  id (UUIDs, hashes, TikTok-style ids) or a performer's name get no title from it. A title you've
  already set is never changed.
- An **image** whose file name makes no title gets one from its **gallery** instead: the gallery's
  name and the image's place in it (in path order), e.g. `Beach Trip #12`; a zip's `.zip` / `.cbz`
  is left off. In several galleries, the zip or folder gallery is used first, else the smallest.
  Turn on **Titles: don't title images after their gallery** to leave such images without a title.
- **Titles: fill in titles from file names** (task), with **Preview titles from file names** to check first.
- **New items: fill in titles from file names** (setting): new items from a scan get a title.
- **Titles: redo titles made from file names** (task): after changing **Keep performer and studio names in
  titles**, makes the titles this plugin set again with the new setting. Titles you typed or scraped
  are left alone.
- **Auto tag this / Auto tag selected** (and the AI add-on) fill in empty titles too.

## Title ideas

When you edit a scene, image or gallery, a **Title ideas** row under the **Title** box suggests
titles. Click one to put it in the box, then edit it if you like and press **Save**.

- **From its details:** the title from its file name (with and without performer names), and
  titles put together from its performers, studio, date and most telling tags (the rarest ones,
  or the performers' top tags if it has none yet), e.g. `Jane Doe - Beach, Sunset & Picnic`.
- With the [AI add-on](../BetterTaggingAI), an **AI titles** row below it has an **Ask AI for titles**
  button.

## Tag hierarchy

Sort your tags into groups, such as Body → Hair → Blonde, with an AI chat like Gemini or ChatGPT
doing the sorting. Open **Settings → Tasks → Better Organizing Tools → Tag hierarchy** and press the
button for **Tag hierarchy: arrange tags from a list**. A window opens:

1. **Copy your tags**, or download them as a file. You get every tag with how often it's used and
   where it is now, after a prompt asking for an outline this window can read. Paste it all into
   the AI chat.
2. **Paste the sorted list** the chat gives back. Indented lists, Markdown headings and bullets,
   `Body > Hair > Blonde` paths and `Hair: Blonde, Brunette` lines all work.
3. **Check what would change.** You see:
   - the tags that would move, from where to where;
   - the new group tags it would make;
   - tags the list names that aren't in your Stash. AI chats sometimes rename or invent tags, so
     these are skipped unless you tick them;
   - how many tags the list leaves out.

   Then press **Apply**.

What it does and doesn't change:

- **Moved:** each tag in the list gets exactly the parents the list gives it.
- **Left alone:** tags the list leaves out keep their parents. Nothing is deleted, renamed or
  merged, and your scenes, images and galleries keep their tags.
- **New groups:** group tags it makes get **Ignore Auto Tag**, so a group like "Body" isn't added to
  files with that word in their name.
- **Matching:** tags are matched by name and alias, ignoring capitals.

**Tag hierarchy: undo the last arrangement** puts every tag back under its old parents. It also removes
the tags the arrangement made, if nothing uses them.

## Tag names

Keeps tag names capitalised the same way: `dating app` becomes `Dating App`, while small words
stay lowercase in the middle of a name (`behind the scenes` → `Behind the Scenes`).

- **Preview tag name capitalisation**: lists the renames in the log without changing anything. Run this first.
- **Naming: capitalise tag names**: renames every tag that needs it.
- Turn on **Tags: capitalise new tags automatically** to capitalise tags as soon as they're created (from the tag picker, a scraper, another plugin…).

| Before | After | Why |
| --- | --- | --- |
| `soft spoken` | `Soft Spoken` | Each word gets a capital. |
| `in the shower` | `In the Shower` | `a, an, and, as, at, but, by, for, from, in, into, nor, of, on, onto, or, per, the, to, via, vs, with` stay lowercase in the middle. |
| `T-shirt` | `T-shirt` | Hyphenated words count as one word. |
| `POV`, `McKenzie` | unchanged | Capitals already there are never lowered. |
| `3rd person` | `3rd Person` | Words starting with a number are left alone. |
| `cnn` | `CNN` | With `CNN` in **Naming: special spellings (tags too)**. |

Stash treats tag names that differ only in case as the same tag, so renaming never creates duplicates.

## Naming conventions

The same idea for everything else: choose a style for **performers**, **studios**, **galleries** and
**scene and image titles** in the settings (Naming section) - `Title Case`, `Capitalise Every Word`
or `Sentence case` - or leave it empty to leave those names alone (the default).

- **Preview naming conventions** lists every rename in the log; **Naming: apply to performers,
  studios, galleries and titles** does them. With **Naming: apply to new performers, studios and
  galleries** on, new ones get their style as soon as they're created.
- Titles the plugins set (from file names, and the AI add-on's AI titles) follow the titles' style.
- Capitals are never lowered (`BANGBROS`, `McKenzie`), except a small word in the middle of a Title
  Case title: `Relaxing By The Pool` → `Relaxing by the Pool`. Spaces are tidied.
- **Naming: special spellings (tags too)** win, along with ones it knows: POV, JOI, WIP, BF, GF, ASMR, VR, OnlyFans,
  ManyVids, TikTok, FansDB and so on (`great pov!` → `Great POV!`, `(onlyfans)` → `(OnlyFans)`).
- Performers keep particles as written (`lena de vries` → `Lena de Vries`) and get `Mary-Jane` and
  `O'Neil`. Account names are left alone: studios under OnlyFans, Fansly and the other platforms, and
  names like `lily_rose` or `x-art.com`. So are small words in romanised Japanese titles (`to wa`,
  `ni`) and text that was garbled before it reached Stash.

| Kind | Style | Before | After |
| --- | --- | --- | --- |
| Scene title | Title Case | `relaxing By The Pool with friends` | `Relaxing by the Pool with Friends` |
| Scene title | Title Case | `the girl next door: a pov story` | `The Girl Next Door: A POV Story` |
| Gallery | Title Case | `one piece` | `One Piece` |
| Performer | Capitalise Every Word | `lena de vries` | `Lena de Vries` |
| Studio | Title Case | `sunset lane` | `Sunset Lane` |
| Title | Sentence case | `relaxing by the pool` | `Relaxing by the pool` |

## Tasks

Under **Settings → Tasks → Plugin Tasks → Better Organizing Tools** the tasks are grouped into
sections you can open and close: **Top tags**, **Titles**, **Studios from accounts**, **Dates**, **Tag pictures**
and **Tidy up tags** (capitalisation, gallery-name tags, and a gallery's tags, performers and studio
on its images). Each section starts with its preview task, which only writes to the log.

## Settings

Under **Settings → Plugins → Better Organizing Tools**:

| Setting | What it does |
| --- | --- |
| Top tags: how many per performer, studio or gallery | How many tags to add to each. Default 10. |
| Top tags: minimum uses | A tag must be on at least this many of the performer's, studio's or gallery's items. Default 3. |
| Top tags: don't count images | Count only scenes and galleries for performers and studios. |
| Tags: never add or suggest these | Comma-separated tags neither plugin ever adds or suggests: not as top tags or while editing, and not by the AI add-on either (AI, look-alike and body tags, Review, marker and studio tags, titles), e.g. `Organized, To Review`. Doesn't affect Stash's Auto Tag. |
| Top tags: don't update performers' tags when you edit items | Editing a scene's, image's or gallery's tags normally updates its performers' top tags (and studios' and galleries', with those settings on). On: only when you run the tasks. |
| Top tags: refresh studios' on edit | Recount a studio when tags or the studio change on its scenes, images or galleries. |
| Top tags: refresh galleries' on edit | Recount a gallery when its photos' tags change or photos move into it. |
| New items: tag gallery images with the gallery's name | See above. |
| New items: parent tag for gallery-name tags | Optional; files the gallery-name tags under one tag, e.g. `Galleries`. |
| Tags: give tags a picture automatically | See above. |
| Tags: capitalise new tags automatically | See "Tag names" above. |
| New items: auto tag new performers, studios and tags | See "Auto tag" above. |
| Naming: account studios with their platform | Account studios as "name" under OnlyFans (off), or "name (OnlyFans)" (on). "Naming: rename account studios..." renames the ones you have. |
| Auto tag: performers named in descriptions | See "Auto tag" above. |
| Auto tag: tags named in descriptions too | See "Auto tag" above. |
| New items: fill in dates from file names | See "Dates from file names" above. |
| New items: fill in titles from file names | See "Titles from file names" above. |
| Titles: don't title images after their gallery | Leave images whose file name makes no title without one, instead of `Gallery name #12`. |
| Titles: keep performer and studio names | Leave names in titles made from file names. |
| Naming: special spellings (tags too) | Comma-separated words or tag names to always write exactly as given when capitalising, e.g. `CNN, POV, HD, iPhone`. |
| Tags: suggestions to show when editing | The most suggestions per row. Default 15. |

## Requirements and notes

- Python 3 (standard library only). Tested with Stash v0.31.
- ffmpeg, only for video frames when giving tags a picture. It uses the one Stash uses; the official
  Docker image includes it.
- The code is in `btt_core.py`, which the AI add-on ships too (the same file), so each plugin works
  on its own.
- Changes are listed in the [changelog](CHANGELOG.md).
- The plugin keeps a few small files in its own folder (which tags it added, a short work queue). Deleting them is safe; it just forgets which performer tags it added.
- Works with any theme.
