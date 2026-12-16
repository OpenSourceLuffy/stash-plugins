# Better Organizing Tools

Tags each performer, studio and gallery with its most used tags, suggests tags and galleries while you edit, fills
in titles and dates from file names, runs Auto Tag in more places, keeps names tidy, gives tags pictures from your
library, and adds bulk tagging and a handful of gallery and studio helpers.

No AI is involved. For AI tags, titles, faces and more, add the [Better Organizing AI Add-on](../BetterTaggingAI):
its buttons and tasks sit next to these.

**📖 [Full documentation](../../docs/better-organizing/README.md)** - every feature, setting and task. Each
settings group and task group also has a **? Help** link to the right page.

![Suggested tags under the Tags box](../../docs/screenshots/Tag_Suggestions.png)

*Editing a photo: one click adds a suggested tag. (Example names and tags.)*

## What it does

| | |
| --- | --- |
| **Suggestions while editing** | tags that go with the ones you have, the performer's, studio's or gallery's usual tags, and galleries a photo may belong in - [Suggestions and top tags](../../docs/better-organizing/tools-suggestions-and-top-tags.md) |
| **Top tags** | performers, studios and galleries get their most used tags, kept up to date as you edit |
| **Bulk tagging** | tag everything a performer is in, or every photo in a gallery |
| **Titles and dates** | from file names, cleaned up; title ideas while editing - [Titles, dates and auto tag](../../docs/better-organizing/tools-titles-dates-auto-tag.md) |
| **Auto tag** | for new performers, studios and tags, and for the items you pick |
| **Studios from accounts** | OnlyFans, Fansly, Patreon, Instagram and TikTok links in file names |
| **Tag pictures** | a picture for every tag, never one picture for two tags - [Tag pictures, names and hierarchy](../../docs/better-organizing/tools-tag-pictures-and-names.md) |
| **Names** | tag capitalisation, naming styles, tag descriptions, tag hierarchy from an AI chat's list |
| **Galleries and studios** | gallery-name tags, a gallery's tags on its images, combine numbered series, a studio's tags on its items - [Galleries and studios](../../docs/better-organizing/tools-galleries-and-studios.md) |

All settings: [Settings reference](../../docs/better-organizing/settings-reference.md#better-organizing-tools) ·
all tasks: [Tasks reference](../../docs/better-organizing/tasks-reference.md#better-organizing-tools).

## Notes

- Python 3 (standard library only). Tested with Stash v0.31. ffmpeg only for video frames as tag pictures.
- The code is in `btt_core.py`, which the AI add-on ships too, so each plugin works on its own.
- It keeps a few small files in its own folder (which tags it added, a short work queue); deleting them is safe.
- Changes: [changelog](CHANGELOG.md).
