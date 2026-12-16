# Markers and positions

[← Docs home](README.md)

The AI add-on can split a scene into markers where it shifts, suggest tags for each marker, and spot positions in
videos. All of it uses the **video model** - download it once with **Markers: download the video model (needed
first)**. The Auto Seek plugin isn't needed.

## AI markers

On a scene's page, **Markers → ✨ AI markers** looks through the scene (a frame every 8 seconds; under a minute for
most scenes) and finds where it shifts: where the action starts, and each point where the positions change a lot or
the picture changes to something new (a new room, new people). Each suggestion shows a picture of what it shifted
to; tap it to watch from there, then **+ Add** (or **+ Add all**).

- Named by time and scene title (*7:52 - Scene Title*) and tagged **Scene Shift** (setting *Markers: tag for AI
  markers*). Each runs until the next one.
- Its picture is saved straight away - no need to run Generate.
- **Markers: no marker at the very start** (setting) skips the 0:00 one.
- The task **Markers: add AI markers to scenes without markers** does every scene that has none; **Markers: redo
  AI markers with the newest method** replaces AI markers you already have (other markers are kept).

```mermaid
flowchart LR
    V["Frames every 8 s"] --> P["Positions seen<br/>(video model)"]
    V --> L["How each frame looks<br/>(picture fingerprint)"]
    P --> S{"Big change?"}
    L --> S
    S -->|yes| M["Marker here"]
    S -->|"long stretch,<br/>nothing big"| X["Strongest change inside<br/>or regular times"]
```

## Creating a marker yourself

**Create Marker** opens a quicker panel: the start is where the video is (−5 s / +5 s / **Use the video's time**),
the end is one tap on a suggestion (the next marker, the next big change, +1 min, the end), and the name is filled
in. The marker it falls inside can end where the new one starts. **Undo** takes it all back; **Use Stash's form
instead** opens Stash's own.

## Marker tags

- **Review → Tags → Markers** suggests tags for each marker from its look-alikes and the positions in its frames.
- A tag you give a marker goes on its scene too, unless *Markers: don't add a marker's tags to its scene* is on.
  **Markers: add their tags to their scenes** does it for markers tagged before.
- After No on a marker, **"Not [tag] - what is it?"** lets you give it the right tag; it then gets no more
  suggestions.

## Positions in videos

**Markers: scan scenes for positions (for Review)** looks at 24 frames of every scene (about 4 s each) and suggests
the positions it's sure of in **Review → Tags → Suggested** - never added by itself. Four of its ten positions
were right 60-76% of the time on the author's tagged scenes; the other six were left out.

<details>
<summary><b>Technical details</b></summary>

- The video model is **Auto Seek's** CLIP model tuned on videos (MIT, about 90 MB), with Auto Seek's code (0.3.1,
  AGPL-3.0) shipped in `video-model`. It's kept in `plugin-data/BetterTaggingAI/auto-seek` in Stash's config folder,
  so updating the add-on keeps it.
- A shift is where the positions' scores over 3 frames before and after differ by 55%+ (and the picture changes at
  least a little), or where the frames after look like none just before (25%+ new). Each frame is compared with its
  closest match, so cutting between a close-up and a wide shot doesn't count. Shifts are 40+ seconds apart.
- The whole scene is also compared (intros and talking parts), a marker over 12 minutes gets a second look, and a
  scene with only 1-2 markers is also split at regular times (every 2-6 minutes by length).
- Checked by eye on 30 scenes, about 3 in 4 markers start at a real shift, within a few seconds.
- Frames are kept in `video_frames/<scene>.json`, so asking again is instant (and search by picture uses them).

</details>

---

[← Faces and performers](faces.md) · [Docs home](README.md) · Next: [Search →](search.md)
