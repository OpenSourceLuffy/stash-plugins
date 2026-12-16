# Better Organizing - documentation

Two Stash plugins that work together:

- **[Better Organizing Tools](../../plugins/BetterTaggingTools)** - no AI. Suggests tags and galleries while you
  edit, gives performers, studios and galleries their most used tags, fills in titles and dates from file names,
  keeps names tidy, picks tag pictures, and a lot of small helpers.
- **[Better Organizing AI Add-on](../../plugins/BetterTaggingAI)** - local AI. Tags scenes and images, writes
  titles and details, recognises your performers' faces, reads studios from watermarks, finds markers, searches by
  description or picture, and keeps your tags healthy. Everything runs on your own computer; no picture ever
  leaves it.

You can use Tools on its own. The AI add-on works on its own too, but is better next to Tools (it uses Tools'
"Tags: never add or suggest these", special spellings and gallery-name tags).

```mermaid
flowchart LR
    subgraph Stash
      T[Better Organizing Tools]
      A[Better Organizing AI Add-on]
    end
    A -- "pictures in, tag ideas out" --> O[(Ollama<br/>AI model)]
    A -- "pictures in, fingerprints out" --> F[(Face helper<br/>faces, looks, body)]
    T <-- "shared code (btt_core.py)" --> A
    O -. "all on your computer<br/>or your home network" .- F
```

## Where to start

| You want to… | Read |
| --- | --- |
| Install and set everything up | [Getting started](getting-started.md) |
| Know what each plugin does at a glance | [Feature map](#feature-map) below |
| Understand why a tag was (or wasn't) suggested | [How tagging works](how-tagging-works.md), [Healthy tags](healthy-tags.md) |
| Go through suggestions | [Review](review.md) |
| Run things by themselves every night | [Automation](automation.md) |
| Look up one setting or task | [Settings reference](settings-reference.md), [Tasks reference](tasks-reference.md) |
| Fix something that isn't working | [Troubleshooting](troubleshooting.md) |

## All pages

**AI add-on**
1. [Getting started](getting-started.md) - install Ollama and the face helper, first runs
2. [How tagging works](how-tagging-works.md) - every signal behind a tag suggestion, and the numbers behind the defaults
3. [Review](review.md) - the Review page, tab by tab
4. [Healthy tags](healthy-tags.md) - what skews your tags, and how to fix it
5. [Faces and performers](faces.md)
6. [Markers and positions](markers.md)
7. [Search](search.md) - by description, by picture, and "Find more pictures for a tag"
8. [Titles, details, studios and pictures](titles-studios-pictures.md)
9. [Automation](automation.md) - new items after a scan, nightly and after-scan jobs

**Tools**

10. [Suggestions while editing and top tags](tools-suggestions-and-top-tags.md)
11. [Titles, dates, auto tag and studios from accounts](tools-titles-dates-auto-tag.md)
12. [Tag pictures, names and hierarchy](tools-tag-pictures-and-names.md)
13. [Galleries and studios](tools-galleries-and-studios.md)

**Reference**

14. [Settings reference](settings-reference.md) - every setting of both plugins
15. [Tasks reference](tasks-reference.md) - every task of both plugins
16. [Models, hardware and other computers](models-and-hardware.md)
17. [Your data](your-data.md) - what's kept where, and what leaves your computer (nothing)
18. [Troubleshooting](troubleshooting.md)

Changes: [Tools changelog](../../plugins/BetterTaggingTools/CHANGELOG.md) ·
[AI add-on changelog](../../plugins/BetterTaggingAI/CHANGELOG.md)

## Feature map

| Area | Tools (no AI) | AI add-on |
| --- | --- | --- |
| **Tags** | Suggested tags while editing (goes with, performer's, studio's, gallery's), top tags for performers / studios / galleries, bulk tagging | Look-alike tags, AI model tags, body and clothing tags, poses, rare tags, [Review](review.md), [Healthy tags](healthy-tags.md), [Find more pictures for a tag](search.md#find-more-pictures-for-a-tag) |
| **Titles and text** | Titles and dates from file names, title ideas, naming styles, tag descriptions | AI titles, AI details (scene descriptions) |
| **People** | - | Face recognition, new performers, performers who may be the same person, hair and eye colour |
| **Studios** | Studios from account links in file names | Studios read from watermarks |
| **Galleries** | Gallery-name tags, a gallery's tags on its images, combine numbered series | Suggested galleries by look, gallery chapters, gallery review |
| **Pictures** | Tag pictures (never one picture for two tags) | Most typical tag pictures, better marker pictures, scene covers, profile picture ideas |
| **Video** | - | AI markers, positions in videos, search by picture (contact sheets) |
| **Running by itself** | New-item steps, auto tag in more places | Nightly and after-scan job lists, "Last night" review |

## Help from inside Stash

Every add-on page, Review tab, settings group and task group has a small **?** that opens the matching page here.
