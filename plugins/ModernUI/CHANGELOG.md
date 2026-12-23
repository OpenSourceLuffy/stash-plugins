# Modern UI changelog

Newest first. Versions are what Stash shows under Settings → Plugins.

## 0.59.4 (2026-12-23)

- **More plugin pages on the phone tab bar:** pages that other plugins add as a button at the top right of Stash's
  bar (RedTok, for one) now show up under More → Edit tab bar, so they can go on the tab bar too. Before, only
  pages in Stash's main menu (like Binge) were offered. Stash's own buttons there (donate, statistics, help,
  log out) aren't added.

## 0.59.3 (2026-12-17)

- **Other plugins can follow Modern UI's colours:** Modern UI now also gives its colours as Bootstrap's standard
  variables (`--bs-body-bg`, `--bs-body-color`, `--bs-tertiary-bg`, `--bs-secondary-bg`, `--bs-border-color`,
  `--bs-secondary-color`), in dark and light. Plugins that read them - Stash Curator, for one - now match Modern UI
  instead of using their own palette (Curator was near-black in dark mode and stayed dark in light mode). Stash
  itself doesn't use these, so nothing of Stash's changes.

## 0.59.2 (2026-11-27)

- The update window (shown when one of your OpenSourceLuffy plugins has a new version) follows your
  theme or UI plugin: it's now Stash's own dialog, so the theme colours it.


## 0.59.1 (2026-11-24)

- **Update check**: when a newer version of any of these plugins is out, Stash shows what's new
  (from the changelogs) with **Yes, install** (for plugins installed through the plugin source; ones
  copied in by hand are told where to update), **Later** (a day) and **Don't show again**. It looks
  twice a day at most, reading the published plugin list and changelogs from GitHub - nothing is
  sent. Shared by Better Organizing Tools / AI, Modern UI, Privacy Blur and Stash Suggestions: one
  check covers all seven plugins.

## 0.59 (2026-11-24)

- New setting **Show the studio's logo on the "Studio:" line** (off by default): on scene, image and
  gallery pages, the "Studio:" line shows the studio's logo instead of its name again, since the studio
  moved out of the title box - bigger on wide screens, smaller on phones (the name shows on hover).
  Studios without a logo show their name as before. (GitHub
  issue #10.)

## 0.58 (2026-11-16)

- New setting **Hide the Donate button**: takes Stash's Donate (heart) button off the top bar and the phone's More menu.
- Fixed: with Privacy Blur's replace mode on, a gallery page's title was rewritten about 180 times a
  second (Modern UI put the real name back each time Privacy Blur swapped it), slowing the page and
  stopping other plugins' parts from appearing.
- New setting **Scenes start muted**: every scene's video starts muted and stays muted (even if the
  player brings back an earlier volume) until you unmute it; the next scene starts muted again.
- Under a scene's video, its markers' pictures in a row like a timeline (in time order): tap one to play
  from there; the marker playing is outlined and the row follows along. Swipe it on a phone (each swipe lands on a
  picture); on a computer the scroll wheel moves it sideways quickly, and ‹ › jump a screenful.
- Marker cards (the Markers page) look like scene cards: the picture filling the top, the length in a
  pill, just the title under it.
- A scene's Markers tab: the pictures are one row in time order, like a timeline (scroll sideways on a
  computer, swipe on a phone), each with just a small time label (no title or tags over it); the list
  above is one compact line per marker, without tag chips.

## 0.57 (2026-11-16)

- A list on a tag's, performer's, studio's or group's page (e.g. a tag's Studios) starts with the filter sidebar closed; the Filters button opens it.
- Phones: when selecting cards, the organized / tags / performers details sit under the title instead of over the picture.
- Fixed: on a computer, home page rows of galleries and images (and studios' pictures) were squeezed into thin strips. They now take the card shape, like on a phone.
- Gallery pages on a computer scroll as one page (the pictures no longer scroll in a box of their own).
- Gallery details on a computer show at full height (no scroll box inside the page), never scroll sideways, and list performers as small cards.
- Gallery pages on a computer look like a performer's page: the cover on the left and the details
  beside it, above the pictures, instead of the side panel. **Gallery details beside the pictures**
  brings the side panel back.
- **Show only** above a gallery's pictures: tap a performer or tag on them to see just those pictures
  (tap more to narrow it down, **✕ Show all** to undo).
- One round **✕** in the same spot on gallery, performer, image, tag and studio pages, doing what
  swiping down does (back to where you opened the page from). It replaces the **← Galleries** and
  **← gallery** buttons; an image opened from the Images list now goes back to that list, not its gallery.
- Scene timeline: off at first on computers too, with a small **Show timeline** button above the video.
- An image's page on a computer has the same small **‹ ›** buttons at the sides of the picture.
- Full-screen pictures on a computer have small **‹ ›** buttons to go to the previous / next one, like
  swiping on a phone.

## 0.56 (2026-11-13)

- The dashed **Filters (n)** button under the quick filters no longer disappears when no filter is
  in use: it shows **Filters (0)** then, and tapping it opens the filter panel.
- The filter-panel button at the start of the list toolbar is checked every second, so it no longer
  sometimes goes missing (leaving Stash's own sidebar tab) on Safari.

## 0.55 (2026-11-12)

- Phones: swiping past the end (or start) of a list on an image, scene, gallery, performer, tag,
  studio or group page goes back to where you opened it from, like swiping down; in the image page's
  full-screen viewer it closes the viewer. (A slightly longer swipe than going to the next one.)
- Once you select a scene, image or gallery, every card in the list shows a strip along the bottom of the picture: whether
  it's organized (green) or not (amber), how many tags it has, and its performers (the first two,
  then "+n"). Handy before a bulk edit. Turn it off with **Hide details on selected cards**.

## 0.54 (2026-11-11)

- Phones: swipe down on a picture (at the top of the page) to go back to where you opened it from
  — a list, gallery, performer… — scrolled to the same spot, even after swiping through other
  images. Works for every image, not just ones in galleries. The **← gallery** button is now
  hidden on phones.
- Phones: the same swipes on scene, gallery, performer, tag, studio and group pages: left/right
  for the next/previous one in the list or row you opened it from, down to go back there. Swipe
  on the top part of the page (a scene's video or title box, a gallery's title box, the header
  of a performer, tag, studio or group). The **← Galleries** button is hidden on phones too.
- Home page **Customize**: a **⠿ Move** handle on each row to drag it up or down, which works on
  phones (Stash's own drag and drop only works with a mouse). The rows are also readable in the
  light theme now (they were dark grey with dark text).
- Full-screen picture viewer: **swipe down** to close it (when not zoomed in).
- Gallery pages: the cover is bigger and shows the whole picture (not cropped square), with the
  name under it, like a tag page.
- Tag, studio and group pages: no grey frame around the picture any more, just rounded corners
  and a soft shadow (the gallery cover has the same).
- Scene pages: **Show timeline / Hide timeline** in the ⋮ menu for the strip of thumbnails and
  markers under the video, remembered separately for phones and bigger screens. On phones (where
  Stash never shows it) you can now turn it on, drag it with a finger and tap a thumbnail to jump
  there.
- Saving a gallery's Edit tab takes you back to its Details tab, like scenes and images.
- Swiping on a scene's page is off while its video is playing; pause it to swipe again.
- Scenes: in full screen (playing or paused), **swipe up on it for the next scene in the
  queue** (down for the previous one), which starts playing straight away (no queue: the
  next / previous one in the list you came from).
  On iPhones, full screen now fills the page instead of opening the phone's own video player, so
  the swipe works there too. **Double-tap the video** (or tap **Native Player** in the top right in
  full screen) to switch to the iPhone's own player; Done there brings you back. **✕ Exit** in
  the top left leaves full screen.
- Fixed: swiping quickly between scenes could leave the previous scene's picture on the player
  (vertical videos).
- Fixed: on phones the scene player sat 15px off to the left; it's now edge to edge and centred.
- Edit dialog for several selected items: the chosen **Overwrite / Add / Remove** button is now
  highlighted (all three used to look the same).
- **Remove** now lists everything the selected items have (tags, performers, galleries, groups),
  most common first with how many have it; tap to pick what to remove, or **All**. Going from
  Remove to another mode empties the box, so those aren't added by mistake.
- Scene, image and gallery pages (phones and computers): the studio moved out of the title box to
  a **Studio:** line just above the performers. The title box no longer has a background
  of its own (it was grey so white studio logos would show up); the title, date and buttons line up with the tabs, which sit just
  under them on a thin line, with the details right below.

## 0.53 (2026-11-11)

- **Quick filters:** your saved filters as a row of buttons under the list toolbar, on scene,
  image, gallery, performer, studio, tag, group and marker lists. The one in use is highlighted.
  Setting: **Hide quick filters**.
- The filters in use are tucked away under a **Filters (n)** button, with **Hide** and **Clear**
  buttons once shown, and scroll sideways on one line.
- Fixed: tapping a second quick filter often didn't load it (or highlighted it without loading it).
- Fixed: on phones, the button next to the one you tapped could stay grey.

## 0.52 (2026-11-11)

- The **Save** button in the saved-filter menu says "Save", stays faded until you've typed a name,
  and lights up when it can be used.

## 0.51 (2026-11-11)

- Gallery pages: the gallery's cover next to its name, and a **← Galleries** button back to the
  list as you left it.
- Image pages: a **← gallery name** button back to the image's gallery.

## 0.50 (2026-11-10)

- Full-screen picture viewer on image pages: zoom with the wheel, a pinch or a double-tap, drag to
  move, and swipe (or arrow keys) to the next image.
- Phones: hold a card and slide over others to select them all at once (also once some are
  selected).
- Saving an edited scene or image goes back to its **Details** tab. Setting: **Stay on Edit after
  saving**.
- Vertical videos with a stitched cover show one frame in the tall phone player before playing.
- Login page (`extras/login.css`): the sign-in box stays near the top on phones, above the keyboard.

## 0.49 (2026-11-09)

- The Suggested / Similar rows moved to their own plugin,
  [Stash Suggestions](../StashSuggestions). Install it to keep them.
- **Count** sort on the Tags, Performers and Studios pages (scenes + images + galleries).
- Tag cards look like gallery cards, with the tag's picture filling the card.

## 0.48 (2026-11-05)

- Image details sit under the picture on wide screens. Setting: **Image details beside the
  picture**.
- Better Similar photos, More from [gallery or row] and More with [performer] rows on image pages.

## 0.33 (2026-11-05)

- The Suggested / Similar rows are hidden while an edit form is open.
- Screenshots in the README.

## 0.32 (2026-11-04)

- First release: cleaner cards, dark / light / auto themes, phone layout with a bottom tab bar,
  scene details under the video, A–Z tag index.
