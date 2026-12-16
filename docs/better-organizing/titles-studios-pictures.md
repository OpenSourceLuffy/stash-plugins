# Titles, details, studios and pictures

[← Docs home](README.md)

Everything else the AI add-on does: titles and descriptions, studios read from watermarks, better pictures for
tags, markers and scenes, gallery chapters, and a few clean-up tools.

## Titles and details

- **Titles: title scenes / images without one (file name, else AI)** - from the file name when it makes a good
  title, else the AI model's best idea. A title you set is never changed.
- **Ask AI for titles** (the Title box when editing) suggests a few, from the picture, performers, studio, tags and
  file name. Tools adds **Title ideas** from the item's details next to it.
- **Details: write details for scenes without any (AI model)** gives scenes with empty details a short description
  (2-4 sentences) from the title, performers, studio, tags, markers and a few frames. About 10 s a scene; details
  you or a scraper wrote are never changed.
- **Ask AI to write details** (the Details box) suggests a few; click one to put it in the box.
- **New items:** *New items: AI tags, titles and scene studios*, *New items: AI titles for scenes, images or both* and *New items: AI details for scenes* (settings) do the same for new items after a scan.

## Studios from watermarks

**Studios: find scenes' studios from accounts and watermarks** gives scenes without a studio one from an account in
their file name or links (OnlyFans, Fansly, Patreon, Instagram, TikTok), or one the AI reads in a watermark.

- A name read only in watermarks needs a second sighting; near misses of a studio or performer you have count as
  that one (1/l and 0/o look alike).
- New studios go under a platform studio (**OnlyFans**, **Fansly**…), and a performer whose name matches the account
  is added.
- The account's profile link goes in the item's URLs. **Links: add account and written links to scenes and images**
  does just that part, quickly, with no AI.
- **Studios: find images' studios from watermarks** does photos (not in galleries, or galleries too).
- **Review → Studios** checks what it made: names to merge, junk to delete, new names to confirm.

<details>
<summary><b>Why it copies text rather than reading names</b></summary>

Asked for an account name directly, small models make one up. So the model only copies out the text it sees, the
add-on picks the names out, and a name needs two frames to agree.

</details>

## Pictures

| Task / button | Does |
| --- | --- |
| **Tag pictures: pick the most typical for tags without one (by look-alikes)** | each tag's most typical scene or photo, never one picture for two tags |
| **Tag pictures: review the most typical (opens a page)** | a page (`/ai-tag-pictures`) with each tag's current and most typical picture side by side, to choose |
| **Tag pictures: replace blurry or dark ones (Mac)** | swaps low-scoring tag pictures for a clearly better one |
| **Marker pictures: replace blurry, dark or empty ones (Mac)** | the same for markers (a frame with nobody in it counts as empty) |
| **Scene covers: replace low-scoring ones (Mac)** | compares a low-scoring Stash cover with 9 frames; keeps the original in `cover-originals` |
| **Suggest covers** (a scene's Edit tab) | the best 9 of 24 frames, with Apple's score |
| **Suggest profile pictures** (a performer's Edit page) | their best photos and frames, cut around their face |
| **Image scores: add aesthetic scores and labels (Mac)** | Apple's 0-100 "how good it looks" and what it sees (beach, bedroom…), as custom fields you can filter on |
| **Screenshots: crop to the photo** | a phone screenshot of a post is cut down to the photo in it (originals kept) |

Covers from a studio, a scraper or that you picked are recognised and left alone unless you turn on *Scene covers:
also replace …*.

## Gallery chapters and series

- On a gallery's **Chapters** tab, **✨ Suggest chapters** finds where it changes: a new folder, file names that
  change or count again, a different look, new performers, much changed tags, a different day. Comics are read page
  by page for chapter headings (on a Mac).
- **Review → Galleries → Suggested** offers **Combine into one gallery, a chapter per part?** for galleries named
  alike with a part number - one new gallery, a chapter at each part.

## While editing

| Where | What |
| --- | --- |
| Tags box | **Tags from look-alikes** (e.g. `+ Beach 72% ✓`), **Ask AI for tags** (with ideas for tags you don't have yet) |
| Performers box | **Find performers by face** |
| Title box | **Ask AI for titles** |
| Details box | **Ask AI to write details** |
| Galleries box (images) | galleries its look-alikes are in |
| Bulk Edit (several selected) | an **AI** row with tags that suit at least a quarter of them; **Add common** |

Nothing is saved until you click a suggestion and save.

---

[← Search](search.md) · [Docs home](README.md) · Next: [Automation →](automation.md)
