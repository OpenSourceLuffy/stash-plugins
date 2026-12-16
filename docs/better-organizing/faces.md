# Faces and performers

[← Docs home](README.md)

The AI add-on learns your performers' faces from their profile pictures and the items you've tagged them in, then
finds them in scenes and photos without performers - and spots new people who keep turning up.

```mermaid
flowchart LR
    A["Faces: scan scenes and images<br/>(every face, once)"] --> B["Faces: learn performers' faces<br/>(profile pictures, then<br/>photos where they're alone)"]
    B --> C["Find performers in items<br/>without any"]
    C -->|"confident"| D["Added by itself<br/>(if the setting is on)"]
    C -->|"likely"| E["Review → Faces → Suggested"]
    A --> F["Review → Faces → New<br/>(same unknown face in 3+ items)"]
```

## Getting it going

1. **Faces: scan scenes and images** - finds every face once (a scene: a few frames and its marker pictures).
   With the optional second look (SCRFD, set up with `setup.sh --faces-second-look`, on Windows `setup.ps1 -FacesSecondLook`), a picture where no face was
   found is looked at again - small, sideways, upside-down and half-hidden faces - and items scanned before it with
   no face are looked at once more on the next scan. On the author's library that found faces in a third of them.
   Faces learned from items on *Faces: skip items with these tags* (drawings) are forgotten too, accepted ones
   included. [Healthy tags](healthy-tags.md) lists performers suggested for faces that aren't them, and why.
   There, **Stop learning faces for them** keeps a performer to their profile picture (e.g. a drawn character), and
   **Stop learning this face** keeps one face from ever being learned for them again.
   A gallery covers its pictures for *skip items with these tags* with tags you gave it, and with ones Top tags gave it
   only when its pictures look drawn - so a mostly-real set isn't treated as drawings.
2. **Faces: learn performers' faces** - from profile pictures, then photos where a performer is alone.
3. **Faces: learn more from what you've tagged** - adds faces from items where a known performer is the only one.
   Each learned face remembers its item: take the performer off that item (a wrong match) and the next run forgets
   the face, so they stop being suggested for faces like it. Items on *Faces: skip items with these tags* (put
   Comics and Animated there) never teach faces.
4. **Faces: find performers in scenes / images without any** - suggests or adds them.
   **Faces: learn each performer's bar** (after it, nightly too) learns how alike a face must be for each performer,
   from items where you tagged one performer and your No answers in Review: adding them by itself then uses their own
   bar, and "magnets" - performers often suggested wrongly, a face like many people's - need more to be suggested.
   Tested on the author's library: wrong additions 5-7% -> 3-4%; a right match that misses its bar is still suggested.

   **Look-alike pictures** help too (tested on 5,500 items): where there's no face to match, or one too blurry or
   covered, Review → Faces suggests the performer most of its 20 closest look-alike pictures have (its own gallery left
   out; about half of no-face pictures, 97% right). When they agree with a face match it's added sooner (every one of
   1,700 right); when they point to someone else it's left for Review (those were right 72% of the time). Settings:
   *Faces: suggest performers from look-alike pictures…*, *…count as agreeing…*, *…add by itself from this likeness*,
   *…add by itself even when the look-alikes point to someone else*.

With **Faces: add confident matches automatically** on, confident matches are added by the tasks and for new items;
off, they're only suggested in Review.

## Where you see it

- **Review → Faces** - Suggested, Check, Similar and New (see [Review](review.md#faces)).
- **A performer's page** - a **Might also be in…** row: items where someone looks like them; tick and add them.
- **The edit page** - **Find performers by face** in the Performers box, with how alike each looks (✓ = confident).
- **Stash Suggestions** (1.1+) - its Similar Performers row counts faces too.
- **A performer's Edit page** - **Suggest profile pictures** (their best photos and frames, cut around their face)
  and **Ask AI for details** (hair and eye colour, tattoos, piercings).

## Narrowing it down

| Setting | Does |
| --- | --- |
| Faces: likeness needed to suggest (%) | default 36 |
| Faces: likeness needed to add automatically (%) | default 50 (images 5 more) |
| Faces: only favourite performers | only suggest / add favourites (faces are still compared with everyone) |
| Faces: only performers in at least this many scenes and images | skip performers with few items |
| Faces: skip items with these tags | e.g. CG, Drawn - left out of all face matching |

<details>
<summary><b>Technical details</b></summary>

- Faces are found with **YuNet** and turned into fingerprints with **SFace** (both OpenCV models, in the face
  helper). Two faces' likeness is their dot product.
- A performer's known faces live in `face_index.json`; every scanned item's faces in `better_organizing.db` (cached by
  file path, so a moved file is scanned again).
- A **suggestion** needs the best performer at 36%+ likeness and clearly ahead of the second-best; in a scene, the
  best match in 2+ frames (marker pictures count as frames). **Adding by itself** needs 50%+ (55% for images).
- **New performers:** unknown faces (45%+ away from everyone you have) are grouped when 60%+ alike; a group in 3+
  items becomes a card. Name ideas come from accounts in file names and links, shared studios and folders,
  name-like tags, and text the AI reads in the pictures. Drawn items (comics, hentai, 3D…) are left out.
- **Similar performers:** faces plus names and aliases (with and without a surname, account names), a shared
  StashDB / ThePornDB entry, or a link to the same account.
- **Hub pictures:** a profile picture that looks like many people makes everyone look like that performer - the
  author's tests found leaving those out raised correct matches from 41% to 53%; replace such pictures if one
  performer is suggested far too often.

</details>

---

[← Healthy tags](healthy-tags.md) · [Docs home](README.md) · Next: [Markers and positions →](markers.md)
