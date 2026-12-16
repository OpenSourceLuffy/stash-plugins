# How tagging works

[← Docs home](README.md)

The AI add-on never invents tags: it only uses **your** tags, and learns from what **you** have tagged. This page
explains where each suggestion comes from, what decides whether it's added by itself or only suggested, and what
you can change.

## In short

For each scene or image, the add-on asks a few questions and combines the answers into one score per tag:

```mermaid
flowchart LR
    L["Look-alikes<br/>20 most similar pictures<br/>you've tagged"] --> C(("Combined<br/>score"))
    P["Performer<br/>their other items"] --> C
    G["Gallery<br/>its other pictures"] --> C
    T["Tags that go together<br/>with the item's tags"] --> C
    C --> B{"Above the tag's<br/>own bar?"}
    B -- yes --> ADD["Added by the tasks<br/>(and suggested in Review)"]
    B -- "no, but close" --> REV["Suggested in Review only"]
    AI["AI model's own picks"] -- "kept only if the score<br/>backs them (30%+)" --> ADD
```

- **Look-alikes:** every picture gets a "fingerprint" of how it looks. The 20 pictures you've tagged that look most
  like this one vote with their tags.
- **Performer:** how many of the item's performer's other items have the tag.
- **Gallery:** how many of its gallery's other pictures have it.
- **Tags that go together:** how often the tag goes with tags the item already has (Bondage → BDSM).
- The performer and together signals only count when the look-alikes back the tag a little (10%+), so a
  performer's usual tags aren't put on everything they're in.
- **The AI model** looks at the picture and picks from your most used tags, but its picks are only kept when the
  signals above back them a little - on its own it's right far less often.
- **Each tag has its own bar** - how sure the add-on must be before a task adds it - learned from your library so
  each tag is right about as often as you ask (60% by default).

Tested on 4,000 of the author's tagged items, hiding each tag and seeing whether it came back: the look-alikes
alone found 45% of the tags at 65% right; with performer, gallery and tags that go together, **75%**.

## What only adds, what only suggests

| Source | Adds by itself (tasks, new items) | Suggests (Review, edit page) |
| --- | --- | --- |
| Look-alikes + performer + gallery + together | at or above the tag's bar | from the bar down (Review); from 20% (edit page) |
| AI model | its picks the score backs by 30%+ | **Ask AI for tags** on the edit page |
| Body detector | body and clothing tags it's sure of | near-misses ("just under the body detector's bar") |
| Poses | never | from 3+ tagged examples per pose |
| Video positions | never | Review → Tags → Suggested |
| Rare tags (1-4 pictures) | never | a few per tag in Review |
| Items with no tags | at the bar | their best 3 ideas, even under the bar |

**Removed tags stay removed:** a tag you take off an item, or say No to in Review, is never put back on that item
by any of the add-on's (or Tools') jobs. See [Healthy tags](healthy-tags.md#tags-that-come-back) for jobs outside
the add-on (Stash's Auto Tag and Identify) that can.

## Body and clothing tags

A body-part detector adds which parts are shown, and what's worn when you have those
  tags: **Bra** and **Panties** (covered, with a bare belly, so a shirt or jeans don't count; **Bikini**
  instead when the picture looks like one), **Shoes**, bare **Feet**, **Topless** (bare breasts, covered below) and **Nude** (bare breasts and genitals or bottom, nothing seen covered; it
  wins over any underwear or swimwear the picture seemed to show). Photos also get clothing from
  their picture fingerprint (CLIP, compared with descriptions worked out once and kept in
  `clothing.json`): Lingerie, Panties, Thong, Bikini, Latex, Leather, Crop Top, Skirt, Socks, Sneakers,
  Schoolgirl Outfit and Animal Ears, the items that held up when checked by eye, at a high bar, and
  never on drawings or comics (CLIP reads the word "bra" in a speech bubble). On a Mac, the face
  helper also uses Apple's own picture tools: its picture classifier for **Woman's Heels**, **Boots**,
  **Sneakers**, **Socks**, **Shoes**, **Jeans**, **Glasses**, **Swimsuit** (or **Bikini**), **Mask**,
  **Gloves**, **Costume** and **Hat**, and its hand and body pose for **Hand Bra** (fingers over a breast,
  one person in the picture). Using your tags for them; sizes
  come from the performer (the size you usually tag them with, or their cup size and details). Items
  that already have a body tag are skipped.

## Settings that matter most

| Setting | Default | Change it when… |
| --- | --- | --- |
| **Tags: how often look-alike tags should be right (%)** | 60 | you want fewer, surer tags (raise) or more (lower). Run "Tags: learn each tag's bar" after. |
| **Tags: how much the AI model's picks must be backed (%)** | 30 | you want more of the AI's own ideas (lower) |
| **Tags: weight of …** (look-alikes, performer, gallery, together, studio) | 100, 100, 100, 100, 0 | you trust one signal more for your library - test first with "Tags: test the weights on your library" |
| **Tags: performer and together need this much from the look-alikes (%)** | 10 | you'd rather the performer's usual tags were suggested even when the picture doesn't show them (lower; 0 = off) |
| **Tags: don't suggest these themselves - their child tags say it** | empty | an umbrella tag (BDSM, Oral Sex) is suggested for too much: its child tags still are |
| **Tags: only suggest these when very sure (85%+)** | empty | a tag casts too wide a net (Outdoor) |
| **Tags: only suggest these when the item's performer has it** | empty | a tag is about who someone is - per tag |
| **Tags: only suggest these when the item's gallery has it** | empty | a tag belongs to a whole set and shouldn't spread to look-alikes elsewhere |
| **Tags: only suggest these when a performer, gallery or studio has it** | empty | a tag belongs to *who* it is (Celeb on celebrities): it's then only suggested for their items |
| **Tags: for the setting above, count the tag on the item's** | performer, gallery, studio | some galleries or studios with that tag are mixed collections: list only the ones you trust, e.g. *performer* |
| **Tags: skip items with these tags** | empty | some items teach wrong tags (comics, drawings): tag them and list that tag here |
| **Tags: child tags don't teach their parent tags** | off | you don't want a child tag's pictures to count for its parent |
| **Tags: how many of your tags the AI model chooses from** | 250 | the AI never picks a tag you use often enough (see Healthy tags) |
| **Review: order of tag suggestions** | surest first | you'd rather go tag by tag, or untagged items first |

All of them: [Settings reference → AI add-on: Tags](settings-reference.md#ai-add-on-tags).

## Things that make suggestions worse

- **One set teaches a tag** - if most of a tag's pictures come from one gallery, the look-alikes learn that set's
  look (the room, the person) rather than the tag.
- **Copied tags** - a gallery's tags copied onto every page put tags on pictures that don't show them, and those
  pages then teach them. Comics are the usual case: tag them and add the tag to *skip items with these tags*.
- **Two tags for one thing** (Toy / Toys) split the examples.
- **Marking items organized without checking** - organized means "these tags are right", so the add-on's guesses
  on them count as yours.
- **Tagging only sometimes** - the look-alikes learn your habits, not what's in the picture.

[Healthy tags](healthy-tags.md) finds all of these in your library.

<details>
<summary><b>Technical details: how a score is worked out</b></summary>

### Fingerprints

The face helper turns each picture into a CLIP ViT-B/32 fingerprint (512 numbers, stored as 8-bit integers in
`better_organizing.db`). A scene's fingerprint is the average of 4 frames (20/40/60/80% in). Comparing two fingerprints
is a dot product: 1 = the same picture.

### Look-alike score

For an item, the 20 most alike tagged items (`LOOK_K = 20`) vote. Each vote is weighted by how close it is,
`exp((likeness − best likeness) / 0.02)`, so the closest few count most. A tag's score is the share of the weighted
votes that carry it. Only "your" tags vote: tags the add-on added count only on items marked organized; items with a
*skip* tag don't vote; excluded and gallery-name tags never count. With *child tags teach their parents* on, an
item's tags include every parent above them.

### Context

`TagContext` works out, for every item, leaving the item itself out:

- **performer:** the share of each of its performers' other taught items that have the tag (the best performer),
  needing 3+ such items;
- **gallery:** the same for its galleries;
- **together:** for each tag the item has (on 5+ items), the share of items with it that also have the candidate;
  the best one;
- **studio:** the same for the studio (weight 0 by default - it added nothing in tests).

Shares under 10% are dropped. The performer and together shares count only when the look-alike score is at least
10% (`CONTEXT_LOOK_MIN`, setting *Tags: performer and together need this much from the look-alikes*): tested on
4,000 items, tags carried by them alone were right 41% (performer) and 29% (together) of the time, against 96% for
the gallery.

### Combining

The signals are combined as `1 − (1 − w₁·look)(1 − w₂·performer)(1 − w₃·gallery)(1 − w₄·together)(1 − w₅·studio)`
("noisy-or"): any one strong signal makes the tag likely, several weak ones add up, and the result stays between 0
and 1. Tested against a plain sum and averages, it ranked as well at loose bars and best at strict ones (70% vs 64%
of tags found at 75% right).

### Each tag's bar

"Tags: learn each tag's bar" scores every taught item as if it had no tags (its own gallery's pictures hidden, so
a set can't vouch for itself), plus every item you said No to in Review (counted as wrong). For each tag it sorts
the scores and picks the **lowest bar where everything above it was right at least as often as the aim** (60%),
needing 5+ suggestions to judge; bars are kept between 25% and 90%. A tag that's never right often enough gets 90%;
one with too little data keeps 50%. Bars are saved in `look_bars.json` with the weights they were learned with -
change a weight and they need learning again ([Healthy tags](healthy-tags.md) says so).

### The AI model

The model (gemma3:4b in Ollama) sees the picture (a scene: 4 frames in one picture, or 4 marker pictures) and the
list of your most used tags, and returns the ones that clearly apply. A pick is kept only if the combined score
gives it 30%+ (`aiPickSupport`). Tested on 60 items: at 15% backing its kept picks were 43% right, at 30% 57%, with
the same right picks kept. Items with more than 5 tags skip the model.

### Rare tags

A tag on 1-4 taught items is never 50% of an item's 20 look-alikes. For those, the average fingerprint of its
pictures is compared with everything (frames included) and the closest few (likeness 0.75+) become Review
suggestions, at most 3 per tag.

### Tests behind the defaults

| Test | Result |
| --- | --- |
| One bar for all vs a bar per tag (look-alikes only) | 46% → 59% right, same share found |
| Adding performer, gallery, together | 45% → 75% found at 65% right |
| Weights other than 100 / 100 / 100 / 100 | equal or worse |
| Studio as a fifth signal | no change |
| Performer / together only with look-alikes 10%+ | 1-3 points fewer of your tags found; picks resting on context alone 2,359 → 835, 53% → 96% right |
| Organized items' votes ×1.5-3, newer items' votes up to ×3 | no change |
| AI backing 15% → 30% | 43% → 57% right, no right pick lost |
| K = 40 instead of 20, "two groups must agree" | no better |

</details>

---

[← Getting started](getting-started.md) · [Docs home](README.md) · Next: [Review →](review.md)
