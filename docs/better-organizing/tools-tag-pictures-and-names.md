# Tools: tag pictures, names and hierarchy

[← Docs home](README.md)

## Tag pictures

**Tag pictures: give tags without one a picture from your library (by tags)** gives every tag without a picture the
photo most "about" it (the one with the fewest other tags, then the highest rated); with no photo, a scene
screenshot, then a marker or gallery cover. *Tags: give tags a picture automatically* does it whenever a tag without
a picture gets used. Tags that have a picture are never changed.

- **Never one picture for two tags.** Related tags often share their best photo, so each candidate is compared with
  the pictures other tags have; the rarest tags pick first. With the AI add-on's face helper, near-identical
  pictures count as the same too.
- **Good-looking first** (with the face helper on a Mac): blurry, dark or screenshot-like ones are passed over.
- **Don't like one?** On the Tags page, select tags and **••• → Pick a new picture** - the next best each time.
- **From a scene:** **⋮ → Use a frame as a tag's picture…** picks any moment of the video.
- **Tag pictures: give tags that share a picture their own** and **… give every tag a new one** fix and refresh;
  pictures you set yourself stay.
- With the AI add-on: [most typical pictures](titles-studios-pictures.md#pictures) by look.

<img src="../screenshots/Frame_Tag_Picture.png" width="420" alt="Choosing a frame as a tag's picture">

## Tag names

Keeps tag names capitalised the same way: `dating app` → `Dating App`, small words lowercase in the middle
(`behind the scenes` → `Behind the Scenes`). Capitals already there are never lowered (`POV`, `McKenzie`).

- **Naming: preview tag capitalisation (no changes)**, then **Naming: capitalise tag names**.
- *Tags: capitalise new tags automatically* does new tags as they're made.
- *Naming: special spellings (tags too)* - words always written as given (`CNN, POV, iPhone`).

## Naming conventions

A style for **performers**, **studios**, **galleries** and **titles** - `Title Case`, `Capitalise Every Word` or
`Sentence case` (settings, Naming section). **Naming: preview (no changes)**, then **Naming: apply to performers, studios, galleries and titles**; *Naming: apply to
new performers, studios and galleries* keeps new ones in style. Account names (`lily_rose`, studios under OnlyFans…)
are left alone.

## Tag descriptions

**Tag descriptions: fill in empty ones** looks, in order, at the tag's stash-box, StashDB by name, the E-Hentai wiki
and Danbooru's wiki. Only empty descriptions are filled. Preview first on 30 tags.

## Tag hierarchy

Sort your tags into groups (Body → Hair → Blonde) with an AI chat such as Gemini or ChatGPT doing the sorting.
**Tag hierarchy: arrange tags from a list** opens a window:

```mermaid
flowchart LR
    A["Copy your tags<br/>(with a prompt)"] --> B["AI chat<br/>sorts them"] --> C["Paste the<br/>sorted list"] --> D["Check what<br/>would move"] --> E["Apply"]
```

Each tag in the list gets exactly the parents the list gives it; tags left out keep theirs; nothing is deleted,
renamed or merged. New group tags get **Ignore Auto Tag**. Tags the list names that you don't have are skipped
unless ticked. **Tag hierarchy: undo the last arrangement** puts everything back.

With the AI add-on, child tags [teach their parent tags](how-tagging-works.md), so a good hierarchy also helps
suggestions.

---

[← Tools: titles, dates and auto tag](tools-titles-dates-auto-tag.md) · [Docs home](README.md) · Next: [Tools: galleries and studios →](tools-galleries-and-studios.md)
