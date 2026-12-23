# Modern UI

A cleaner, app-like look for Stash, built to feel good on a phone as well as a computer.

![The top bar and list toolbar, dark theme](../../docs/screenshots/Toolbar.png)

*The top bar and the list toolbar on a computer, in the dark theme: everything sits on rounded, frosted panels with the filters, sort and view buttons grouped together.*

| Dark theme | Light theme |
| --- | --- |
| ![Home page, dark theme](../../docs/screenshots/Dark_Mode_Home.png) | ![Home page, light theme](../../docs/screenshots/Light_Mode_Home.png) |

*The home page on a computer in both themes. Rows run edge to edge with round scroll arrows. (Pictures are blurred with the [Privacy Blur](../PrivacyBlur) plugin.)*

### On a phone

<img src="../../docs/screenshots/Mobile_dark.jpeg" width="200" alt="Home page on a phone, dark theme"> <img src="../../docs/screenshots/Mobile_dark_nav.jpeg" width="200" alt="More sheet open, dark theme"> <img src="../../docs/screenshots/Mobile_light.jpeg" width="200" alt="Home page on a phone, light theme"> <img src="../../docs/screenshots/Mobile_light_nav.jpeg" width="200" alt="More sheet open, light theme">

*The tab bar at the bottom of the screen, and the **More** sheet with the rest of the pages. Tap **Edit tab bar** to choose which pages sit on the bar.*

## Features

**Look and feel**
- Cleaner scene, performer, image, gallery, studio, group and tag cards.
- Dark, light, or auto (follows your device) colour themes.
- Home page rows run edge to edge with round scroll arrows.

**Lists**
- Once you select a card (press and hold on a phone), every scene, image or gallery card in the list
  shows whether it's organized, how many tags it has, and its performers (over the picture on a computer, under the title on a phone).

  ![Selected scene cards with their strips](../../docs/screenshots/MUI_Selected_Info.png)

  *Two scenes selected: every card shows organized, tags and performers (pictures blurred, example names).*

- A labelled **Filters** button at the start of the list toolbar opens Stash's filter panel (instead
  of the half-hidden tab on the left edge).
- **Quick filters**: on scene, image, gallery, performer, studio, tag, group and marker lists that
  have saved filters, a row of buttons for them sits under the toolbar and scrolls sideways when
  there are many. Tap one to load it, exactly as if you'd picked it from Stash's saved-filter
  (bookmark) menu. The one in use is highlighted, also on later pages, until you change the filter,
  search or sort. Filters you save or delete show up straight away. Turn the row off with **Hide
  quick filters**.
- The filters in use (Stash's row of filter tags) are tucked away under a **Filters (n)** button
  below the quick filters. Tap it to see them on one line that scrolls sideways, with **Hide** and
  **Clear** (take them all off; your saved filters aren't touched) at the start of the row. With
  no filter in use it shows **Filters (0)** and opens the filter panel. Lists without saved
  filters show their filter tags as usual.

  <img src="../../docs/screenshots/MUI_Quick_Filters.png" width="300" alt="Quick filters under the toolbar, with the filters in use shown">

  *On a phone: quick filters under the toolbar, and the filters in use after tapping Filters (1).*

- In the saved-filter menu, the **Save** button says "Save" and only lights up once you've typed a
  name.
- On an image's page, click the picture to see it full screen. Zoom in with the mouse wheel, a
  trackpad or two-finger pinch, or a double-click / double-tap, and drag to move around. Click
  outside the picture, swipe down, press Esc or tap **Close** to go back. While zoomed out, swipe (or drag, or
  use the arrow keys) to the next or previous image without leaving full screen. On a computer, small
  **‹ ›** buttons at the sides do the same (they're hidden on phones, where you swipe). The image's page
  itself has them too, at the sides of the picture.
- Vertical videos whose cover is several frames side by side (e.g. from
  [Vertical Stitcher](../VerticalStitcher)) show just the middle frame in the tall phone player
  before you press play, instead of a thin strip.
- Saving an edited scene, image or gallery takes you back to its **Details** tab (if the save fails, you stay on
  **Edit**).

**Phones**
- App-style tab bar at the bottom of the screen. Pick and reorder its tabs from **More → Edit tab bar**. Pages added by other plugins can go on it too, whether they sit in the main menu (e.g. stash-tv, Binge) or as a button at the top right (e.g. RedTok).
- Press and hold a card to select it, then tap others to select several for bulk editing. Or keep
  your finger down after the hold and slide it over more cards to select them all in one go (sliding
  back unselects them again; near the top or bottom of the screen the page scrolls along). Starting
  on a card that's already selected unselects the cards you slide over instead.
- Swipe left and right between images on an image's page, and swipe down on the picture (at the
  top of the page) to go back to where you opened it from, at the same scroll position. Swiping past
  the last (or first) one in the list goes back there too.
- The same on scene, gallery, performer, tag, studio and group pages: swipe left/right on the top
  part (a scene's video or title box, a gallery's title box, the header of the others) for the
  next/previous one in the list you opened it from, or down to go back to that list. (On scenes, only
  while the video isn't playing.)
- In full screen (playing or paused), swipe up on the video for the next scene in the queue, or
  down for the previous one; it starts playing straight away and stays full screen. (On iPhones, full screen fills the page rather than using
  the phone's own video player, which would keep the swipe from reaching Stash.) To use the
  iPhone's own player instead, double-tap the video, or tap **Native Player** (top right) while
  in full screen; tap Done there to come back. **✕ Exit** (top left) leaves full screen.
- A round **✕** in the top right of gallery, performer, image, tag and studio pages (the same spot on each) does the same as swiping down: back to wherever you opened the page from, e.g. the Images list rather than the image's gallery. It's hidden on phones, where you swipe down instead (unless swiping is turned off).
- In the edit dialog for several selected items, **Remove** lists every tag, performer, gallery or
  group the selected items have now (most common first, with how many have it): tap the ones to
  remove, or **All**.

**Scenes**
- **Show timeline / Hide timeline** in a scene's ⋮ menu: the strip of thumbnails and markers under the video. Remembered separately for phones and bigger screens, and off at first on both; on a computer there's also a small **Show timeline / Hide timeline** button above the video. On a phone, drag the strip with a finger and tap a thumbnail to jump there. Needs the scene's sprites (Tasks → Generate → Sprites).
- On wide screens, details sit under the video instead of in a side panel, with the studio logo beside the title.
- The **Markers** tab: the markers' pictures are one row in time order, like a timeline (scroll sideways on a computer, swipe on a phone), each with just a small time label; the list above is one compact line per marker.
- Under the video, the scene's markers as a row of pictures, like a timeline (in time order): tap one to play from there; the one playing is outlined and the row follows along as the video plays. Swipe the row on a phone (each swipe lands on a picture); on a computer the scroll wheel moves it sideways quickly and ‹ › jump a screenful.
- Marker cards on the **Markers** page look like scene cards: the picture, the length, and the title.

**Images and galleries**
- Image details (title, rating, tabs) sit under the picture on wide screens, like scenes. You can change this in the settings.
- Gallery pages look like a performer's page on a computer: the cover on the left, and the name, rating, details, tags and performers beside it, above the pictures (instead of Stash's side panel). **Gallery details beside the pictures** brings back the side panel.
- **Show only** on a gallery's pictures: a row of the performers (with their picture) and tags on the gallery's pictures, most used first, each with how many pictures have it. Tap one to see only those pictures, tap more to narrow it down (the counts follow what's left), tap again or **✕ Show all** to undo. It's Stash's own filter, so Back, paging and sorting work as usual. Scrolls sideways on a phone. Turn it off with **Hide the gallery "Show only" row**.
- Scene, image and gallery pages show the studio as a **Studio:** line just above the performers, keeping the title area to the title, date and buttons, on the page's own background. Turn on **Show the studio's logo on the "Studio:" line** to have its logo there too.
- In the edit dialog for several items, the chosen **Overwrite / Add / Remove** button is highlighted. Switching away from Remove empties the box, so what you picked to remove isn't added instead.

**Suggested and Similar rows**
- The "Suggested", "Similar photos", "More with…" and "Similar Performers" rows now live in their own plugin, [Stash Suggestions](../StashSuggestions), which also works without Modern UI. Install it alongside Modern UI to keep them; they pick up Modern UI's look, and swiping between photos follows the row you picked from.

**Home page**
- **Customize** has a **⠿ Move** handle on each row: hold it and drag the row up or down (works with a finger on phones, where Stash's own drag and drop doesn't). The page scrolls along near the top and bottom of the screen.

**Sorting**
- A **Count** option in the Sort menu on the Tags, Performers and Studios pages: scenes + images + galleries added together, highest first (flip the arrow for lowest first). Paging, filters and search work as usual. Stash can't sort by a total itself, so Modern UI works out the order in your browser.

**Tags**
- Tag cards look like gallery cards: the tag's picture fills the card, with the name underneath. Tags without a picture show a small tag icon instead. (The [Better Organizing Tools](../BetterTaggingTools) plugin can give your tags pictures from your library.)

![Tag cards](../../docs/screenshots/Tag_Cards.png)

*Tag cards in the light theme (pictures blurred, example tag names).*

- A–Z index view: a new button next to the grid/list buttons on the Tags page. It only lists tags that are used on at least one scene or image.

![A–Z tag index](../../docs/screenshots/New_Tag_Wall.png)

*The A–Z view (shown with example tags): tap a letter in the bar to jump to it, or type in the search box to narrow the list.*

## Settings

Under **Settings → Plugins → Modern UI**:

| Setting | What it does |
| --- | --- |
| Colour theme | `dark` (default), `light` or `auto`. |
| Show card details | Bring back dates, descriptions, file paths, performer age/country and image titles on cards. |
| Show count buttons | Bring back the tag/performer/scene/marker/O-count buttons on cards. |
| Show rating banner | Bring back the rating ribbon on card pictures. |
| Hide titles | Pictures only, no titles, on every card. |
| Hide the Donate button | Take Stash's Donate (heart) button off the top bar and the phone's More menu. |
| Show the studio's logo on the "Studio:" line | Scene, image and gallery pages: the studio's logo instead of its name when it has one (bigger on wide screens); its name when it doesn't. Off: always the name. |
| Show whole pictures | Fit the whole picture inside image, gallery and tag cards instead of cropping. |
| Image and gallery card shape | `portrait` (default), `square`, `landscape` or `wide`. |
| Cards per row on phones | `1` or `2` (default). Image grids show one extra. |
| Scene details beside the video | Keep Stash's side panel on scene pages on wide screens. |
| Image details beside the picture | Keep Stash's side panel on image pages on wide screens. |
| Gallery details beside the pictures | Keep Stash's side panel on gallery pages (wide screens) instead of the cover and details above the pictures. |
| Open gallery details panel by default | With the side panel kept, start with it open. |
| Hide the gallery "Show only" row | Turn off the performer / tag row above a gallery's pictures. |
| Hide quick filters | Turn off the Quick filters row under the search box. |
| Disable mobile tweaks | Turn off the phone layout. |
| Hide details on selected cards | Don't show the organized / tags / performers strip on cards while selecting. |
| Stay on Edit after saving | Don't go back to the Details tab after saving a scene, image or gallery. |
| Disable swiping between images and other items | Turn off swiping (left/right and down to go back) on image, scene, gallery, performer, tag, studio and group pages, and the arrow keys on image pages. The back buttons then stay on phones. |
| Disable bottom tab bar on phones | Turn off the tab bar. |
| Bottom tab bar pages / More panel order | Set from the phone via **More → Edit tab bar**. |
| Scenes start muted | Every scene's video starts muted and stays muted until you unmute it (speaker button, volume slider or M); the next scene starts muted again. |

## Optional: login page

Stash's login page doesn't load plugins, so its styling can't come from this plugin.
To give it a matching look, copy
[`extras/login.css`](https://github.com/OpenSourceLuffy/stash-plugins/blob/main/extras/login.css)
into **Settings → Interface → Custom CSS** and tick **Custom CSS enabled**.

<img src="../../docs/screenshots/login.png" width="600" alt="The restyled login page"> <img src="../../docs/screenshots/login_mobile.png" width="180" alt="The login page on a phone">

On phones the sign-in box sits near the top of the screen, so it stays in view when the keyboard opens.

## Notes

- Tested with Stash v0.31. Other themes or CSS plugins may clash with it, so turn those off if something looks wrong.
- Upgrading from 0.48 or earlier: the Suggested / Similar rows moved to [Stash Suggestions](../StashSuggestions). Install it to keep them.
- Changes are listed in the [changelog](CHANGELOG.md).
