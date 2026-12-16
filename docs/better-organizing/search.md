# Search

[← Docs home](README.md)

The AI add-on's **Search** page (in Stash's top bar) finds pictures by what's in them - no tag or title needed -
and **Find more pictures for a tag** finds pictures that may be a tag. Both need the face helper and the look-alike
scan.

## By description

Describe what you're looking for in plain English: *red dress at the beach*, *kneeling on a bed*, *black and white
photo*. Toggle Photos / Scenes / Markers, and filter photos by how good they look (on a Mac).

![Search by description](images/search_description.png)

- Name what's in the picture - people, clothes, place, colours. Poses are its weakest point.
- At most two results come from one scene, and near-identical pictures show once.
- When nothing looks much like the words, it says so.

## By picture

**Search → By picture** finds which of your videos a **contact sheet** (a grid of frames from one video, with or
without an info bar on top) or a single still comes from. Choose a picture, drop it on the page, or paste it.

![Search by picture](images/search_picture.png)

- The sheet is split into its frames on your device. The grid is found by itself and outlined; if it's wrong, set
  **Columns**, **Rows** and **Info bar on top** by hand.
- Each result says how many of the frames it was the best match for, and opens the video where it matches best.
- A sheet finds its video far more surely than one still.

**Make every scene findable:** scenes the AI markers looked at already have frames kept. Run **Search: fingerprint
scenes' scrubber thumbnails (for search by picture)** once for the rest (about a second a scene), and keep it in
your nightly jobs after AI markers.

```mermaid
flowchart LR
    S["Contact sheet"] --> G["Grid found<br/>(on your device)"] --> T["16 frames"]
    T --> C{"Compared with every<br/>kept frame of every scene"}
    C --> R["Scene that matches<br/>the most frames first"]
```

## Find more pictures for a tag

On every tag's page, **✨ Find more pictures for this tag** shows 30 pictures that may be that tag. Tap the ones that
are, then **Add** (or **Add, and No to the rest**). The next round leaves out what you answered and learns from it.

<table><tr><td><img src="images/tag_page_button.png" width="420" alt="The button on a tag's page"></td></tr></table>

![Find more pictures for a tag](images/find_more_desktop.png)

It's made for tags on only a few pictures, which look-alike suggestions rarely reach. It works from the tag's own
pictures, their average look and its name - so even a tag on nothing yet gets ideas. **Undo last round** takes a
round back; **Open ↗** on a picture checks it first.

<details>
<summary><b>Technical details</b></summary>

**By description:** your words become a CLIP text fingerprint (a few wordings averaged: "a photo of …", and "a photo
of a woman, …" when no person is named) and are compared in the face helper with every photo's, scene's and AI
marker's look-alike fingerprint.

**By picture:** the grid is found from the background colour showing between frames (or, with no gaps, from straight
cuts where the picture jumps). Each frame is fingerprinted and compared (`/knn_stored`) with everything kept:
AI-marker frames (`video_frames/`), scrubber-thumbnail frames (`sprite_frames/`, 81 per scene), marker pictures, and
every scene's and photo's own fingerprint. A scene's score is the average, over the sheet's frames, of its closest
frame's likeness. On test sheets made from the author's library, the right scene came first every time from a
16-frame sheet.

**Find more:** queries are the tag's pictures (up to 30), their average look minus the average of the ones you said
No to, and the tag's name as text. Each ranks the library; the rankings are combined by reciprocal rank (a picture
near the top of any one comes up). Tested by hiding half of 11 small tags' pictures: 60 of 169 came back in the first
30 - more than adding the scores (52).

</details>

---

[← Markers and positions](markers.md) · [Docs home](README.md) · Next: [Titles, details, studios and pictures →](titles-studios-pictures.md)
