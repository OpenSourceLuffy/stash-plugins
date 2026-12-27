# Review

[← Docs home](README.md)

**Review** (in Stash's top bar; on a phone with Modern UI: **More → Review**) shows the AI add-on's suggestions one
at a time, to accept with a swipe. Nothing it suggests is saved until you say yes, and every answer can be undone.

<table><tr>
<td><img src="images/review_suggested_phone.png" width="260" alt="A Tags → Suggested card on a phone"></td>
<td><img src="../screenshots/Review_Batch.png" width="260" alt="Batch view: tap the ones that don't fit"></td>
<td><img src="images/review_last_night_phone.png" width="260" alt="Tags → Last night: keep or take it off"></td>
</tr></table>

*A suggestion to swipe, Batch view, and Last night. (Pictures are stand-ins; names and tags are examples.)*

## The tabs

The top row is **what** you're reviewing, the second row **what to do**:

| | Suggested | Last night | Markers | Check | Similar | New |
| --- | --- | --- | --- | --- | --- | --- |
| **Faces** | strong face matches | | | performers whose face isn't in the item | two performers who may be one person | the same unknown face in 3+ items |
| **Tags** | tags likely missing | tags the nightly jobs added | tags for each marker | tags that may be wrong | tags to merge or nest | a new tag for look-alike pictures |
| **Tags (Semantics)** | tags likely missing based on image captions | assigned tags whose captions poorly fit their tag | tags with close caption prototypes | a new tag for a dense caption group |
| **Studios** | items to add to a studio | | | studios to merge or delete | | a studio read in a watermark |
| **Galleries** | photos for a gallery, series to combine | | | photos that don't belong | | a gallery for a loose folder |

At the top: the four kinds as tabs, then two menus. **What to review** (e.g. *Suggested 13,331 ▾*) lists the
second row of the table above, with how many are left. **the view menu** (an icon of the current view: a card for Swipe, rows for List, a grid with a tick for Batch) holds the view (Swipe, List, Batch), the sort
(Tags → Suggested) and the filters (favourite performers, or back to everything after opening one tag or
performer); its button shows what's chosen, e.g. *Swipe · Items with no tags first* (on a phone just the view, *Swipe*, to
keep it small). On a phone both menus open from the bottom of the screen. Tapping a kind goes back to what you reviewed last there.

## How every tab works

- **Swipe right / ✓** to accept, **left / ✕** to say no (never asked again for that item), **Skip** to leave it.
  On a computer: → yes, ← no, ↓ skip, Z undo.
- **↶ Undo** takes the last answer back - merges and deletes included. In Batch view it names the round it takes
  back (*↶ Undo [name] (35)*) and asks first, since a round can be dozens of answers.
- **Options → View - Swipe, List or Batch:** one at a time, a grid of all of them, or one tag's (or performer's) suggestions at a
  time with everything ticked, so you only tap the ones that don't fit. The view you pick is remembered. Batch view
  shows at most 50 pictures at once (*Review: most pictures Batch view shows at once*); a tag with more shows the next
  50 after you answer. In Batch view, **Options → Sort** picks which tag or performer comes next: **Most
  suggestions first** (default), **Fewest suggestions first** or **A to Z**.
  On a phone, swiping up through the pictures hides the menus and hints so the pictures get the room; back at the
  top of the pictures, swipe down to bring them back (a swipe up / down on "Tag them …?" does the same).

  ![List view](images/review_list.png)

- **Tap a picture** to see it full size with its tags, performers, studio and galleries; a scene plays from the
  matched moment. **✎ Edit this scene / photo** changes it by hand.
- **Tap a tag's or performer's picture or name** to open their page (also at the top of Batch view); ✕ (or Back) returns to the same card.
- At the end: **↻ Check for new suggestions**, or **Show the skipped ones again**.
- **When a list runs out** (or has nothing), Review moves on by itself to the next list in the same row - Faces:
  Suggested → Check → Similar → New; Tags: Suggested → Last night → Markers → …; Studios and Galleries likewise - and
  skips empty ones, up to the row's last. A note floats at the top for a few seconds saying which lists had
  nothing left. It stays put when you
  picked that list yourself from the menu, or are looking at one performer or tag. Tapping the kind again starts from
  the list you last chose.
- **Lots of No's?** After 20 or more No answers to tags (at least 40% of your answers), a short note points to
  [Healthy tags](healthy-tags.md), naming the tags you said No to most. It fades after a few seconds, shows at most
  once a day, and **Don't show again** turns it off for good (in this browser).

## Tags

### Suggested

Tags likely missing, from the combined score described in [How tagging works](how-tagging-works.md). Each card says
what backs it - "64% sure · 4 of its 20 closest look-alikes have it", "38% of its performer's other items have it",
"goes with Missionary (73%)", "seen in 23 of 33 video frames".

Mixed in:
- **Positions seen in the video** (with the [video model](markers.md#positions-in-videos)), every fifth card.
- **A scene's markers:** when one of its markers looks like the tag, the card is that marker's ("Tag this
  marker …?") - Yes tags the marker and the scene.
- **Near-misses** from the body detector, for items with 3 tags or fewer.
- **Poses**, learned from 3+ photos you tagged with each.
- **Rare tags** - tags on only 1-4 of your pictures get a few cards each ("only 2 of your pictures have this tag -
  this one looks like them").
- **Items with no tags** get their best few ideas even below the bar ("it has no tags yet - its best guess").

**Options → Sort** chooses the order: **Surest first** (default), **Tags with the most items first**, **Items with
no tags first**, or **Tags with few items first**. The same choice is the setting *Review: order of tag suggestions*.
Text Semantics has its own sorting choices for Suggested, Check and Similar.
Semantic Check can sort by how far a caption is from its tag prototype, by tag frequency or A to Z. Semantic
Similar can sort by prototype similarity, example count or A to Z. Batch Check uses the shared Most/Fewest
suggestions and A to Z tag ordering.

### Last night

Every tag the nightly jobs added - the add-on's, Stash's Auto Tag and Identify, and new items' tags from a scan -
with the job that added it. **✓ Keep** makes it count as yours (the look-alikes learn from it); **✕ Take it off**
removes it and remembers the No, so nothing puts it back. In Batch view everything starts kept: tap the ones to
take off (they turn grey with ✕, as a No does on every tab).

![Last night in Batch view](images/review_last_night_batch_phone.png)

### Markers

Tags for each marker on its own: its 20 closest look-alikes (never its own scene), and positions the video model
sees in most of its frames. Tags about the people (hair, body type, age…) are left to the scene. **Yes** tags the
marker, and the scene too unless *Markers: don't add a marker's tags to its scene* is on.

### Check

For look-alikes, "Does [tag] fit?" appears when under 5% of the item's look-alikes have it - only for tags the
look-alikes judge well. **✓ It fits** never asks again; **✕ Remove** takes it off and it stays off.

Under **Tags (Semantics)**, Check compares an image's caption with the caption prototype for each tag already
assigned to it. It shows low-scoring outliers when the rest of that tag's captions form a coherent group. The
image is left out of its own prototype while scoring. **Remove** also teaches the semantic profile that this
caption is a negative example for the tag; Undo restores the tag and removes that feedback.

### Similar

**Merge these two tags?** for the same name written differently (*Toy* / *Toys*) or two tags nearly always together,
and **Make [tag] a sub-tag of [tag]?** when one is a kind of the other (*Big Tits* under *Tits*, *Blowjob* under
*Oral*). Synonyms count, and you can add your own with *Tags: synonyms* (`Oral = Blowjob`, `Blowjob < Oral`).

Under **Tags (Semantics)**, Similar compares caption prototypes built from each tag's tagged images. It surfaces
close pairs for review; a close match is a prompt to inspect the tags, not an automatic merge.

### New

**New tag for these?** for a group of pictures that look alike and no tag covers - type a name, or add them to a
tag you have.

## Faces

- **Suggested:** "Is this …?" when a face is very alike, clearly ahead of everyone else, and (in a scene) the best
  match in 2+ frames. Yes also learns that face.
  Pictures with no face to match can be suggested from their look-alike pictures instead; they show the
  look-alikes' share (e.g. *look 84%*) rather than a face likeness.
- **Check:** "Is [performer] in this?" when faces were found and none look like them.
- **Similar:** two performers who may be one person (faces, names, aliases, a shared StashDB link). **✓ Merge** asks
  first - Stash can't undo a merge.
- **New:** the same face in 3+ items with no performer: **Is this [them]?** or **New performer?** with name ideas.

More in [Faces and performers](faces.md).

## Studios and galleries

- **Studios → Suggested:** items to add to a studio (their folder or gallery mostly has it, or a watermark name
  is close). **Check:** studios to merge or delete. **New:** an account name read in one watermark, to confirm.
- **Galleries → Suggested:** photos that look like a gallery's, its performers / studio, and numbered series to
  combine into one gallery with chapters. **Check:** photos that don't belong. **New:** a gallery for a folder of
  5+ loose photos.

<table><tr><td><img src="../screenshots/Review_Studio_New.png" width="260" alt="Studios → New"></td><td><img src="../screenshots/Review_Galleries_Check.png" width="260" alt="Galleries → Check"></td></tr></table>

<details>
<summary><b>Technical details</b></summary>

- Tag suggestions are worked out for the whole library at once by the face helper (`/knn`), kept for 15 minutes in
  `tag_review_cache.json`, and refreshed by **↻ Check for new suggestions**. On a library over 120,000 fingerprints
  that's done in the background, with the progress on the page.
- Which tags are shown: score at or above each tag's own bar (with the performer / gallery / together signals on),
  minus tags the item has, has a child of (a parent the child already says), was told No, or had taken off.
- Card order (Surest first): cards backed by both look-alikes and the video, then 4 look-alike cards, 2 marker
  cards, 1 video, 1 near-miss, 1 pose and 1 rare-tag card in turn. Other orders sort the whole list.
- Answers: No → `tag_review_not.json` (item → tag); Check's "it fits" → `check_keep.json`; Last night →
  `night_review_done.json`. Keeping a Last night tag removes it from `machine_tags.json` (the add-on's own tags), so
  it teaches.
- Faces: a match needs 36%+ likeness to be suggested (50% to add by itself), clearly ahead of the second-best
  performer. See [Faces](faces.md).

</details>

---

[← How tagging works](how-tagging-works.md) · [Docs home](README.md) · Next: [Healthy tags →](healthy-tags.md)
