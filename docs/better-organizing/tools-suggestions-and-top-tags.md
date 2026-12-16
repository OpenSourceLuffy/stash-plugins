# Tools: suggestions while editing and top tags

[← Docs home](README.md)

Better Organizing Tools (no AI) suggests tags and galleries while you edit, gives performers, studios and galleries
their most used tags, and adds bulk tagging.

## Suggested tags

Under the **Tags** box when you edit a scene, image or gallery. The first row comes from the first of these the item
has:

| The item has… | You see |
| --- | --- |
| Tags | **Goes with [tag]** - tags most often found with the ones it has |
| A gallery | **Common in [gallery]** - the tags used most on that gallery's photos |
| Performers | **Common on [Name]'s scenes** (or images, galleries) |
| A studio | **Common on [Studio]'s scenes** |
| None of these | **Most used scene tags** (or image tags…) |

With performers picked, **[Name]'s top tags** shows as well. Click a tag to add it, or **Add all** (then **Save**).
Hover for why ("with Missionary 73% of the time").

![Suggested tags under the Tags box](../screenshots/Tag_Suggestions.png)

- **Goes with** looks at each chosen tag (the 12 added last) on its own: which tags usually come with it on items of
  the same kind. A tag shows if it's with one of them 15%+ of the time; tags that go with several come first.
- Rows update as you change the form. Tags on the item, and **Tags: never add or suggest these**, aren't suggested.
- With the AI add-on, body tags are left out (its body detector adds those), and an **AI** row adds look-alike tags.

## Suggested galleries

Under the **Galleries** box when you edit an image: up to 6 galleries it might belong in (only galleries made in
Stash - a photo can't go in a zip or folder gallery). Points for: the share of photos in the **same folder** in it
(up to 3), photos **around** that folder (1.5), the **same performers'** photos (2), a tag with **the gallery's
name** (2). Hover to see why.

![Suggested galleries](../screenshots/Gallery_Suggestions.png)

## Top tags

**Top tags: tag performers with their top tags** adds each performer's most used tags from their scenes, images and
galleries (10 by default). **… studios with their top tags** and **… galleries with their top tags** do the same.

- Kept up to date as you edit (performers by default; studios and galleries with *Top tags: refresh studios' / galleries' on edit*).
- Performers only get tags that fit their gender (only for performers marked Female or Male).
- Tags the plugin added come off again when they drop out of the top list. **Tags you added are never removed.**
- **A top tag you take off isn't put back**, even while their items still have it.
- **Tags with a rule in the AI add-on are never added as top tags** - *skip items with these tags*, *only suggest
  these when a performer / gallery / studio has it* (and the per-performer / per-gallery ones), *don't suggest these
  themselves*, *only when very sure*: where those go is yours to decide (and a "who" tag like Celeb on a performer
  would give their pictures the tag, round in a circle). Ones it added before stay; Healthy tags lists them to take off.
- **Galleries never get a "skip items with these tags" tag** (Comics, Animated…) as a top tag: some drawn pictures
  don't make the whole set drawn. One it added before stays (right on a drawn set); on a gallery that looks like
  photos it no longer counts, and Healthy tags offers to take it off.
- **Top tags: preview (no changes)** writes what would change to the log.

| Setting | Default |
| --- | --- |
| Top tags: how many per performer, studio or gallery | 10 |
| Top tags: minimum uses | 3 |
| Top tags: don't count images | off |

## Tags to ignore

**Tags: never add or suggest these** - tags neither plugin ever adds or suggests (`Organized, To Review`…). The
plugin suggests ones that look like housekeeping rather than content; with the AI add-on, "its items don't look
alike" backs a suggestion up. Tap to add one to the list.

## Bulk tagging

- **Performer pages:** **Bulk tag scenes, images & galleries…** adds (or removes) tags on everything they're in.
- **Gallery pages:** the tags button in the image toolbar tags every photo, the selected ones, and/or the gallery.
- Runs as a background job (Settings → Tasks).

<img src="../screenshots/Bulk_Tag.png" width="420" alt="The bulk tag window">

---

[← Automation](automation.md) · [Docs home](README.md) · Next: [Tools: titles, dates and auto tag →](tools-titles-dates-auto-tag.md)
