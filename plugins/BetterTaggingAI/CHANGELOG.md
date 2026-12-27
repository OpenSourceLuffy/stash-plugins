# Better Organizing AI Add-on changelog

Newest first. Versions are what Stash shows under Settings → Plugins. The add-on shares its code
(`btt_core.py`) with [Better Organizing Tools](../BetterTaggingTools), so some versions only bring
that plugin's changes.

## 1.13.5 (2026-12-27)

- Caption matching previews no longer write embeddings, database state, cache files, settings cache, or Stash metadata; previews only report results to task logs.
- Added a caption translation preview that requires 10 captions with a detected language different from the target.
- Standardized translation targets and prompts on two-letter ISO 639-1 codes.
- Shared core changes synchronized with Better Organizing Tools 2.7.3.

## 1.13.4 (2026-12-27)

- **Healthy tags:** Text Semantics now follows the look-alike findings and comes before the nightly jobs section.
  Recommendations now come from measured caption coverage, held-out tag ranking, and sampled possible co-tags;
  tag and image links take you to the examples to review.

## 1.13.3 (2026-12-27)

- **Text Semantics' scoring choice is settled:** assigned tags teach positive examples, and only explicit
  Review No decisions teach negative examples. The explicit-No penalty stays gradually weighted until a tag
  has enough examples. Unassigned tags remain unlabeled and are shown as possible additions.
- Shared core cleanup and synchronization with Better Organizing Tools 2.7.2. Caption matching and its
  existing embedding cache keep their current behavior; the text input layer now records source identity so
  a later transcript feature can reuse the matching engine without adding transcription or scene controls now.

## 1.13.2 (2026-12-23)

- **Fixed:** moving the scan records into the add-on's database stopped with "UnicodeEncodeError ... surrogates
  not allowed" when a file name had a character Stash couldn't read properly (often a ü, ä or é in a file name
  from an old Windows encoding). Those characters are now saved as "�", and the items still count as scanned,
  so nothing is scanned again. Run the task "Data: move the scan records into the database now" once after
  updating (or just use the add-on: it tries again by itself).

## 1.13.1 (2026-12-17)

- **Healthy tags → "what they're matched by" / "what teaches it":** on a phone, each picture's buttons ran across
  the pictures next to it and "More" showed as a dark label in the corner. They're now stacked under the picture,
  as wide as it, the words wrapping.
- **"More" menus stay on the screen:** one opened under a picture in the left column hung half off the left edge;
  every Review / Healthy tags menu that opens under its button now moves itself fully onto the screen.
- **Healthy tags' blue buttons and links are easier to read:** the theme's blue on its own was 3.7:1 against
  Modern UI's light background and about 3:1 on dark - under the 4.5:1 that text needs. Their text now leans a
  little toward the page's text colour (darker on light themes, lighter on dark ones).

## 1.13.0 (2026-12-16)

Built for big libraries, step 1: the scan records move into a database.

- **Picture fingerprints and found faces are kept in `better_organizing.db`** (SQLite, part of Python - nothing to
  install) instead of `look_items.json` and `face_items.json`. Those two files were read whole by nearly every page
  and task, and rewritten whole on every save. Now a lookup reads one item and a save writes only what changed:
  on a made-up library of a million items, 49 MB of memory instead of about 4 GB, and saving 50 new fingerprints is
  instant instead of rewriting a gigabyte. Every Review tab and Healthy tags give the same results as before
  (checked side by side on the same data).
- **Moving in happens by itself**, once: in a few seconds for up to roughly 300,000 items, in the background for
  more (pages say how far along it is meanwhile). It checks for disk space and write access first, reads the old
  files a piece at a time (a million items moved with 53 MB of memory), and is all-or-nothing: if it stops, nothing
  is lost and it says why. The old files are kept as `.before-db`.
- **New tasks (Setup & schedules):** **Data: check the database** (opens, saves, intact, disk space, how the move
  went - with what to do), **Data: move the scan records into the database now** (with a progress bar), and **Data:
  write the records back as JSON files (before going back to 1.12)**. Updating again later brings in whatever the
  older version scanned meanwhile.
- The setup page (`/ai-setup`) has a **Database** section. Troubleshooting in the docs covers every message.
- **Review moves on by itself when a list runs out:** Suggested → Check → Similar → New (and the same along the
  Tags, Studios and Galleries rows), skipping empty lists, with a note saying which had nothing left. Not when you
  picked the list yourself, or are looking at one performer or tag.
- **Check no longer counts suspects that are gone:** a performer (or gallery) taken off an item since Check last
  looked - or a deleted item - still counted in its Batch group, which then showed "Showing 0 of 1" and got stuck.
  Batch view also skips any group that turns out empty.
- **Windows: `setup.ps1 -FacesSecondLook`** sets up the face helper's optional second look for faces, like
  `setup.sh --faces-second-look` on a Mac or Linux (until now only those could).
- Saved with SQLite's rollback journal, never WAL: WAL corrupted test databases on the folder Docker Desktop shares
  with a Mac.

## 1.12.0 (2026-12-15)

- **Look-alike pictures for performers:** where there's no face to match (or one too blurry, small or covered), Review
  → Faces suggests the performer most of a picture's 20 closest look-alike pictures have, its own gallery left out
  (tested on 5,500 items: about half the no-face pictures named, 97% right). A face match its look-alikes agree with is
  added from a lower likeness (every one of 1,700 right); one they point away from is left for Review (right only 72%;
  they'd have held back 327 of 331 wrong face suggestions). Four settings: how strongly they must agree to suggest,
  to back or contradict, the likeness enough when they agree, and adding anyway.
  In Batch and List view those pictures show "look 84%" (the look-alikes' share) instead of a face likeness of 0%.
- **Batch view:** the performer's (or tag's) photo and name at the top open their page; ✕ or Back returns to Review.
- **Faster Review → Faces and Healthy tags, and ready for big libraries** (the same results, checked against the
  old code). Faces → Suggested: 7.1 s → 1.9 s; one performer's pictures (Batch view) 6.0 s → 0.9 s; Faces → New
  3.0 s → 0.5 s; Healthy tags 7.4 s → 4.7 s (on the author's library). How:
  - Faces lists only the items that have a performer, not every item, and looks up the cards' own items by id.
  - The look-alike votes for pictures nobody is on are kept for 30 minutes in face_look_votes.json (a look-alike
    search of every such picture used to run on each load); at most the newest 20,000 are asked about at once.
  - face_items.json is read once per load instead of three times; the account-studio check runs once instead of twice.
  - "New performer?" groups fetch only the items in them (it listed every item with all its details).
  - Each gallery's "does it look drawn?" answer is kept in gallery_drawn.json until its pictures or the look-alike
    scan change.
  - Batch view makes one request instead of three on Faces (3.0 s instead of 5.6-7.1 s to show the first
    performer): it no longer loads the one-at-a-time list as well, and uses the pictures from its first answer
    when they all came in it.
  - Tags -> Suggested lists every marker once per request instead of twice (one tag's suggestions: 2.2 s -> 1.5 s).
  - Healthy tags lists every tagged item once instead of three times.
  - Whole-library listings added in 1.12 (Healthy tags, the performer / gallery / studio signals, tag bars, skip
    tags, a performer's face sources) are paged by id like the rest since 1.11, not by page number (an hour against
    a few minutes on a 6-million-image library).
- **Batch view looks the same on every tab:** a grey picture with ✕ is a No (left out, or taken off), a normal one
  with ✓ a yes (added, or kept). On Last night and Check the kept pictures were grey until you tapped *Mark all to
  remove* - the other way round.
- **Undo in Batch view** names what it takes back (*↶ Undo Sahani Singh (35)*) and asks first when that's a whole round:
  one stray tap on it was taking a performer back off every picture of the round and forgetting its No's, so they
  were all asked again.
- **Each performer's own face bar:** the new task *Faces: learn each performer's bar* (in the nightly list after "learn
  more") learns how alike a face must be for each performer from items where you tagged one performer and your No
  answers in Review. Adding a performer by itself uses their bar; Review keeps one bar except for "magnets" (performers
  often suggested wrongly), which need more. Tested on 4,600 items, learned on half and checked on the other: wrong
  additions 5-7% -> 3-4%; a right match that misses its performer's bar is still suggested in Review. On the author's
  library: 143 performers got their own bar, 25 magnets.
- **Back on Healthy tags, the last check shows at once** (where you were on the page) while a new one runs in the
  background; "↻ Check again" starts a fresh one.
- **Healthy tags' reviews open on a page of their own** with **← Healthy tags** to go back: a ruled tag's items
  that don't fit (each picture with **Take it off** / **Keep**), "What teaches it?" for a tag and "What teaches
  them?" for a performer - instead of a panel inside the long Healthy tags page.
- **Healthy tags: tags with a rule on items that don't fit it** - for each tag with a rule (only when its performer /
  gallery / studio has it, child tags instead): **Review them** shows who the rule depends on (the performers or
  galleries with the tag, each with Take it off) and the items that break it, each with **Take it off** or **It's
  right** (not flagged again), or all of them at once - **Take it off all that don't fit** covers every one, not just
  those shown. A performer, gallery or studio can lose the tag on its own or **with all their items**. Undo for all.
- **Top tags leaves alone every tag with a rule in the AI add-on** (skip items with these tags, only suggest these when
  a performer / gallery / studio has it, don't suggest these themselves, only when very sure) - on performers, studios
  and galleries. Ones it added before stay; Healthy tags lists them with a button to take them off.
- **Healthy tags: galleries that make real pictures count as drawings** (a skip tag on a gallery whose pictures mostly
  look like photos) and **Top tags is working against your tags** (skip tags it gave photo galleries, "who" tags it
  gave performers), each with a fix and Undo.
- **A set isn't "drawn" because part of it is:** Top tags no longer gives a gallery a "skip items with these tags"
  tag (Comics, Animated...); one it gave before counts for the skip lists only when the gallery's pictures look
  drawn (each picture's look-alike fingerprint compared with "a drawing" / "a photograph"). On the author's library, the Celeb, SFW-ish and Outdoor galleries had Animated /
  Comics from Top tags, which kept 1,000+ real photos from teaching faces (Celeb items skipped: 1,243 -> 287).
- **Healthy tags: performers suggested for faces that aren't them** - ranked by your No answers in Review → Faces,
  with why: faces learned from drawings or from pictures they're no longer on, or a profile picture that looks like
  many people. Fixes: **Forget N bad faces** (the ones from drawings or pictures they're no longer on), **What teaches them?** (every face they're
  matched by, with the picture it came from and **Forget this face**), **Change their profile picture**, **Review their
  suggestions**, **Forget all their learned faces**. On the author's library, two drawn characters with half of all
  face No answers were matched only by faces from comic pages.
- **Performers you've stopped learning faces for leave the "suggested for faces that aren't them" list** (they stayed,
  ranked by their old No answers); they're listed under "Faces aren't learned for N performer(s)" with **Learn faces
  for them again**.
- **Stop learning faces for a performer** (Healthy tags, and in "What teaches them?"): only their profile picture counts
  from then on - learned and accepted faces are forgotten and none are learned again, also not by accepting a match
  in Review. **Learn faces for them again** undoes it. And per face: **Stop learning this face** (never learned for
  them again; accepting it in Review allows it) or **Forget for now**.
- **"Faces: learn more" also forgets faces from skipped items** (drawings), accepted ones included - before, a face
  from an item later put on the skip list was kept.
- **Healthy tags: long lists show 5 rows** and **Show all N**.
- **Healthy tags: jobs that keep performers healthy** - the face jobs and Tools' *Top tags: tag performers with their
  top tags*, each with **Run**.
- **Healthy tags: the job sections are drop-downs** (nightly jobs, performers, tags), closed until opened; the nightly one
  says how many jobs need a look.
- **Review: "That's a lot of No's"** - after 20+ No answers to tags (40%+ of your answers), a short note names the tags
  you said No to most and points to Healthy tags. It fades after 12 seconds, shows at most once a day, and **Don't show
  again** turns it off.
- **Faces the face helper missed:** an optional second look (InsightFace's SCRFD detector, as Immich uses; set up with
  `setup.sh --faces-second-look` - its weights are for non-commercial use only). When the small detector finds no face,
  SCRFD looks again, also turned sideways and upside down; pictures where faces were found stay as they were. Items
  scanned before with no face are looked at once more by "Faces: scan scenes and images". On the author's library:
  faces found in 497 of 1,545 such images (32%) and 114 of 246 scenes (46%); checked by eye on 60 of them, 19 of the
  23 real faces found and no faces "found" on bodies.
- **Healthy tags: tags that cast too wide a net** (e.g. BDSM, Outdoor): the tags with the most wrong suggestions and No
  answers, each with how much of it carries a child tag. Umbrella tags get **Suggest its child tags instead** (new
  setting *Tags: don't suggest these themselves - their child tags say it*: never suggested or added by the add-on,
  body tags included; its children still are); others **Only when very sure (85%+)** (new setting *Tags: only suggest
  these when very sure*); plus **Only when its performer has it** / **Only when its gallery has it** (new per-tag
  settings *Tags: only suggest these when the item's performer has it* / *… gallery has it*), **Don't learn from it
  (ignore it)**, **What teaches it?** and **Review its suggestions**.
- **Healthy tags: how strict tag suggestions are** - how often the suggestions that clear their bar are right on your
  library, how many No answers aren't learned yet, and one-tap steps: **make it stricter** (too many wrong
  suggestions), **make it looser** (tags you'd want missing) or **learn the bars again now**, each relearning every
  tag's bar, with Undo. (On the author's library, 60% → 80% cut wrong suggestions by about 60%, right ones by 18%.)
- **Top tags don't undo you:** a top tag you take off a performer, studio or gallery isn't put back, even while
  their items still have it; and tags that say who someone is (the AI add-on's "only suggest these when a
  performer, gallery or studio has it", e.g. Celeb) are never added as top tags - performers got Celeb from their
  images, which got it because the performer had it.
- **Wrong face matches don't keep coming back:** a face "Faces: learn more from what you've tagged" learned from an
  item is forgotten once you take the performer off that item (each learned face now remembers its item), and
  items on "Faces: skip items with these tags" never teach. A performer wrongly put on a set of comic pages kept
  being suggested for every drawn face like them; after the next run they aren't.
- **Healthy tags: drawn and animated tags not skipped everywhere** (Comics, Animated, Manga, Doujinshi…) with
  **Skip for faces** / **Skip for look-alike tags** buttons.
- **A performer's usual tags aren't put on everything they're in:** the performer and "tags that go together" signals
  now only count when the look-alikes back the tag at least 10% (setting *Tags: performer and together need this
  much from the look-alikes*). Tested on 4,000 items: tags carried by them alone were right 41% and 29% of the time;
  with the change, 556 fewer wrong picks for 319 fewer right ones. Relearn the bars after updating (the nightly
  run does it; Healthy tags says so).
- **Batch view shows 50 at a time:** a tag or performer with hundreds of suggestions shows the first 50 ("Showing 50 of
  1,095"), then the next 50 after you answer. The new setting *Review: most pictures Batch view shows at once* changes
  it (5 to 400).
- **Review's header:** "Suggested ▾" is sized to what it says, and the view menu sits right next to it as an icon of the
  current view (a card with arrows for Swipe, rows for List, a grid with a tick for Batch); the menu shows each view's
  icon beside its name.
- **On an iPhone, the swipe card's picture keeps its size while you scroll** (it followed Safari's address bar as it
  shrank and grew), and Batch view's pictures don't re-fit mid-scroll either.
- **A picture you leave out in Batch / List view stays visible while you scroll** (greyed with a grey layer over it;
  Safari drops a picture with a filter inside a scrolling box).
- **Batch view goes back to the top of the pictures after an answer** - for the next 50 of the same tag, or the next
  tag or performer.
- **Batch view can be sorted:** Options → Sort - most suggestions first, fewest first, or A to Z (which tag or
  performer comes next; remembered in this browser).
- **Batch view on a phone:** swiping up through the pictures hides the menus and hints, so the pictures get twice the
  room; back at the top, a swipe down brings them back - sliding smoothly, the buttons staying put. "Showing 50 of
  …" is readable again.
- **A picture you leave out in Batch and List view is greyed out** (black and white, a little washed out) instead of
  fading to almost nothing on a dark tile.
- **Healthy tags: a fix on every row** - the suggested one as a button, the others under More ▾, one Undo bar at the
  bottom (only a merge asks first), tick boxes and "Apply to N" when 3+ rows share a fix, and the same tag with the same
  cause on several items shown as one row. The fixes: take a tag off an item, a gallery and
  its pictures, a studio or a scene's markers; don't learn from a gallery (tags it with a skip tag); tick Ignore Auto
  Tag on a tag; set Identify's Tags option to Ignore or stop it marking scenes organized; merge tags that look like
  one; take a job out of the nightly list or move it. "What teaches it?" has Take it off under each picture.
- **Choose whose tag counts for "only suggest these when a performer, gallery or studio has it":** the new
  setting *Tags: for the setting above, count the tag on the item's* takes performer, gallery, studio or any mix
  (empty: all three). Galleries tagged Celeb that are mixed collections let Celeb through for every picture in them;
  with performers only, wrong Celeb picks went from 579 to 152 in a test on 4,000 items, keeping 95% of the right ones.
- **Review's header, redesigned:** Faces / Tags / Studios / Galleries stay as tabs; what to review (Suggested, Last
  night, Markers, Check…) is one menu showing how many are left; and one **Options** menu holds the view (Swipe, List,
  Batch), the sort and the filters, with the current choices shown on its button. On a phone both menus open from
  the bottom of the screen. It no longer grows a row for every new tab or option.
- **New documentation** for both plugins, in [docs/better-organizing](../../docs/better-organizing/README.md):
  getting started, how tagging works, Review, Healthy tags, faces, markers, search, automation, the Tools
  features, every setting and task, models and hardware, your data and troubleshooting - with pictures and
  diagrams. The README is now a short overview.
- **? Help** on every page of the add-on (Review - per tab -, Healthy tags, Search, Find more, Setup, Nightly jobs,
  Tag pictures) and on each settings group and task group: opens the matching part of the docs in a new tab.
- **The AI model's picks need more backing:** a pick is added when the look-alikes, performer, gallery and tags that
  go together give it at least 30% (was 15%) - tested on 60 items, that kept every right pick and dropped a quarter
  of the wrong ones (43% -> 57% right). New setting "Tags: how much the AI model's picks must be backed (%)".
- **New: Review → Tags → Last night.** Every tag the nightly jobs put on an item - the add-on's, Stash's Auto Tag and
  Identify's, and new items' from a scan - is noted with the job that added it, and shown here the morning after.
  Keep it (it then counts as yours, so look-alikes learn from it) or take it off (it's remembered as a No and never
  put back); Swipe, List and Batch (one tag at a time) work as on the other tabs, with Undo.
- **New settings "Tags: weight of the look-alikes / performer's other items / gallery's other pictures / tags that go
  together (%)"** (100 = as tested), "Tags: weight of the studio's other items (%)" (0 by default - it added nothing
  once the performer and gallery were counted), and a task **"Tags: test the weights on your library (no changes)"** that writes
  how many of your tags would be found at 55 / 65 / 75% right with your weights and with others. Healthy tags says
  when the tags' bars need learning again after a change.
- **Tag suggestions look at more than the picture.** Besides the closest look-alikes, a suggestion now counts how many
  of the item's performer's other items have the tag, how many of its gallery's pictures do, and how often the tag
  goes with the tags the item already has (Bondage -> BDSM). Tested on 4,000 tagged items with their own tags hidden:
  at the same accuracy (65% right), the share of your tags found went from 45% to 75%. Review's cards say what backed
  each one ("38% of its performer's other items have it · goes with Titjob"). The tags' bars are learned on the new
  scores. Setting "Tags: don't use performers, galleries and tags that go together" turns it off.
- **Items with no tags** get their best few ideas in Review even under the bar - from their look-alikes and, without
  a fingerprint, from their performer and gallery alone ("it has no tags yet - its best guess").
- **New setting "Tags: only suggest these when a performer, gallery or studio has it"** (e.g. Celeb): such a tag is
  only suggested or added for items whose performer, gallery or studio carries it - in Review, the tasks, the AI
  model's picks and Find more. Healthy tags lists tags that look like this (almost always on a performer's or
  studio's items) with a button to add them.
- **Each tag gets its own bar** (new task "Tags: learn each tag's bar (for look-alike tags)", in the nightly list after the
  look-alike scan). One bar (50%) for every tag was right for some tags and wrong for others; now each tag is added
  from the lowest bar where its suggestions were right as often as the new setting "Tags: how often look-alike tags
  should be right" asks (60%). It learns from your library with each picture's own gallery left out, and counts your
  No answers in Review as wrong. Tested earlier on the whole library: look-alike tags went from 46% to 59% right with
  as many found. Review shows a suggestion from the lower of its bar and 50%.
- **Child tags teach their parent tags:** a picture with a child tag (Standing Blowjob) is an example of its parents
  too (Blowjob), and a parent isn't suggested where a child tag already says it. Turn it off with "Tags: child tags
  don't teach their parent tags".
- **Rare tags in Review → Tags → Suggested:** tags on only 1-4 of your pictures, which look-alikes never reach, get
  a few suggestions each - the pictures most like theirs - mixed in with the rest ("only 2 of your pictures have this
  tag - this one looks like them").
- **New setting "Review: order of tag suggestions"**, also a menu on the Suggested tab: surest first (the default),
  the tags suggested for the most items first, items with no tags first, or tags with few items first.
- **New: "✨ Find more pictures for this tag"** on every tag's page (and from Healthy tags). It finds pictures
  that may be the tag from the tag's own pictures and its name, for tags on only a few items, which look-alike
  suggestions rarely reach. Tap the ones that are it and add the tag to them (or say No to the rest); each round
  learns from your answers, and Undo takes a round back. (Tested by hiding half of 11 small tags' pictures:
  60 of 169 came back in the first 30.)
- **New page: Healthy tags** (Settings → Tasks, or the Setup page → 🏷 Healthy tags). It checks your library for what
  skews tag suggestions, each with what to do - a setting to change, a task to run or a Review tab to open:
  tags that learn mostly from one gallery, tags that look like the same tag, tags with too few examples, tags on
  most of the library, tags below the AI model's cut-off, tags you keep removing or saying No to, organized items
  still carrying the add-on's tags, and items with no tags or fingerprint.
- **"Why isn't a tag suggested?"** on the same page: type a tag and it lists every reason - ignored, a gallery
  name, a body or pose tag, too few of your own examples, most of its pictures skipped or from one gallery,
  stopped because you removed it, or outside the AI model's list.
- Tips on the same page: how tagging works, common pitfalls, and why a tag might not show up.
- **Tags you take off stay off.** The add-on now notices tags you take off an item (when you open Healthy tags,
  and at the start and end of the nightly jobs), and none of its jobs puts them back on that item - including
  "Gallery images: add the gallery's tags…" and "Top tags: tag studios' items…", which used to copy them back.
  If something else puts one back, Healthy tags shows it with the nightly job that ran just before, or the
  likely source (the gallery, the studio, a marker, the file name for Auto Tag, Identify) and how to stop it.
- **Said No, but it's on there anyway:** tags you answered No to in Review that are on the item anyway, with
  what added them.
- **"What teaches it?"** for a tag you keep saying No to: the tagged pictures that were most often among the
  closest look-alikes of the items you said No to, and the gallery most of them come from.
- **Nightly jobs that add tags:** your nightly list checked for jobs that put back tags you took off (Identify,
  Auto Tag), Identify's "Set organized" (it makes the add-on's guesses count as checked), studio top tags spreading
  through the studio's items, look-alike tagging before the scan, and two AI-model tagging jobs doing the same work.

## 1.11.0 (2026-12-14)

- **New: Search → By picture - which video is this contact sheet from?** Choose, drop or paste a
  contact sheet (a grid of frames, with or without an info bar) or a single still. The grid is found by
  itself (with or without gaps between the frames) and can be set by hand; each frame is compared with
  the frames kept of your scenes, and the scene that has all of them comes first, opening where it
  matches best. Asked by wullens on the forum.
- **New task: "Search: fingerprint scenes' scrubber thumbnails (for search by picture)"** - frames for
  scenes AI markers never looked at, from Stash's scrubber thumbnails (about a second per scene).
- **Review → Tags → Markers: "what is it?" now settles a marker.** After No, when you pick the tag a marker
  really is, its other suggestions leave the queue at once and it gets no more suggestions (here or under
  Poses). Undo takes the tag off and brings its suggestions back. Thanks detox22 for the report.
- **New setting: "Markers: no marker at the very start".** On: AI markers (the scene page button and the tasks)
  don't add one at 0:00, which only marks where the video begins. Markers already added stay; "Markers: redo AI
  markers with the newest method" redoes them. Also asked by detox22.

## 1.10.0 (2026-12-14)

- **New setting: "Tags: skip items with these tags"** (e.g. Comics, Drawn). Scenes and images with one of these
  tags or a child tag, and the images in galleries that have one, are left out of look-alike tags: not learned
  from, given no look-alike suggestions or Check flags, and not counted for the most used tags the AI model
  chooses from. Their own tags stay as they are.
  - Why: comic pages carry their whole comic's tags (copied from the gallery) and look alike only to each other;
    on one library they were 40% of what the look-alikes learned from. Leaving them out, the look-alike tags on
    everything else were right 69% of the time instead of 62% (and found more): Bondage 54% -> 72%, Feet 59% ->
    69%, Big Tits 31% -> 55%, and comic tags like Glasses or Full Censorship stopped landing on photos.
  - Review's saved suggestions and Check are worked out again when the setting changes.

## 1.9.9 (2026-12-14)

- **The name in a Review card opens its page**, like the picture next to it: "Is this **Melissa M**?" opens the
  performer, "Tag it **Blowjob**?" the tag. A plain click opens it here (Back returns to the same card); cmd / ctrl
  / middle-click opens a new tab.

## 1.9.8 (2026-12-14)

- **Review → Faces → New only shows new people now.** Its "It's [performer]?" cards - items in a performer's own
  account studio with nobody on them, or a group of look-alike faces they're already on - suggested adding a
  performer you already have, which isn't new. They're on **Faces → Suggested** now, one card per photo or scene
  ("Is this Melissa M?"), first, with why: "in their studio "melimtx" with nobody on it · has the studio's account
  link", and the face likeness when there's a face to compare. Yes adds them and learns the face; "Not them" is
  remembered, and groups you'd turned down on New stay turned down.

## 1.9.7 (2026-12-13)

- **AI details for scenes.** The AI model writes a short description (2-4 sentences) from what's known about a
  scene - its title, performers, studio, tags and markers with real tags - and a few frames. It never makes up
  names, and the text is cleaned up (no "Here's a description", no talk about frames or how long it is).
  - **Edit page:** "Ask AI to write details" under a scene's Details box suggests a few to choose from.
  - **Task:** "Details: write details for scenes without any (AI model)" - only empty details are filled in
    (organized scenes too), never yours or a scraper's; the ones it wrote are noted (ai_details.json). With
    "Details: preview on 10 (AI model, no changes)" to try it first.
  - **Setting:** "New items: AI details for scenes" - new scenes get theirs as a scan adds them (after their
    title), or at night with "wait until night".

## 1.9.6 (2026-12-13)

Names that say what they do - nothing else changes, your settings keep their values, and nightly and after-scan
lists with the old task names keep working.

- **Tasks**
  - "Titles: title scenes / images without one (AI model)" -> **"(file name, else AI)"**: they use the file name
    first and ask the AI only when it makes no title.
  - "Tags: tag all scenes and images not done yet (AI model)" -> **"Tags: tag scenes and images not done yet (AI
    model, skips well-tagged ones)"**: the AI model skips items with more than 5 tags (the "skip items with more
    tags than" setting) and organized ones.
  - "Tag pictures: pick the most typical for every tag (replaces yours)" -> **"(replaces earlier picks)"**: pictures
    you set yourself are kept.
  - "Tag pictures: pick the most typical for tags without one" -> **"... (by look-alikes)"**, to tell it from
    Better Organizing Tools' "(by tags)" task.
  - "Tags: tag scenes and images with no tags (AI model)": the description now says it also adds the performers,
    studio and tags named in the file path, and body tags.
- **Settings**
  - "New items: add confident face matches" -> **"Faces: add confident matches automatically"** (under Faces): it
    also decides whether the Faces tasks add matches or only list them.
  - "New items: tag them (AI model)" -> **"New items: AI tags"**, and "New items: tag, title and find their studio
    (AI model)" -> **"New items: AI tags, titles and scene studios"** - which says it includes the first.
  - "Titles: scenes, images or both (AI model)" -> **"New items: AI titles for scenes, images or both"** (under New
    items): it only ever chose for new items.
  - "Tags: look-alike suggestions from (%)" -> **"... on the edit page from (%)"**: the tasks always need 50%.
  - The settings group "Tags & titles" is now "Tags", and "Faces: skip items with these tags" is shown under Faces
    (it was at the very end).
  - Better Organizing Tools' "Top tags: tags to ignore" is now **"Tags: never add or suggest these"** - the add-on
    has always used it for its AI, look-alike and body tags, Review, marker and studio tags and titles too.

## 1.9.5 (2026-12-13)

- **Organized items get AI titles.** "Titles: title scenes without one" (and images) skipped items marked as
  organized, because of the setting "Tags: include organized scenes and images" - which says nothing about
  titles. An empty title is only ever filled in, so organized items now get one too; the setting is about tags
  only, and its description now says which (AI, look-alike and body tags).
- **The AI model is asked again when it errors.** Ollama answers with an error now and then, mostly while it loads
  the model again after being idle - the first items of a run (and of the night) could fail: AI tags, titles,
  watermarks and performer details. Every request to it now tries up to 3 times, 5 and 15 seconds apart, giving
  the model time to load; before, AI tags weren't tried again at all and titles and watermarks after only 1 s.

## 1.9.4 (2026-12-10)

- **Deleted tags leave Review.** Review's tag suggestions (Suggested, Markers and Poses) are worked out ahead
  and kept - on a big library until the next look-alike scan - so a tag you'd deleted since could still be
  suggested. They're now checked against your tags each time the page loads. Thanks to sarcasticnamehere on
  the Stash forum for spotting it.

## 1.9.3 (2026-12-10)

- **Review links open in a new tab.** The pictures and names on Review's cards - a performer's, tag's,
  studio's or gallery's, and the chips in the big picture view - are real links now: cmd / ctrl-click, a
  middle click or "Open in new tab" opens the page in a new tab, and a plain click works as before (and
  Back returns to the same card). Thanks to wullens on the Stash forum for the idea.
- **Markers: say what it is instead.** In Review → Tags → Markers, after **No** a bar asks "Not X - what
  is it?": pick a tag and it's added to that marker (Undo takes it off again). The marker suggestions learn
  from the markers you've tagged, so this teaches them faster than No alone. Ignore the bar and nothing
  changes. Thanks to detox22 on the Stash forum for the idea.

## 1.9.2 (2026-12-07)

- **Fixed: `setup -Gpu` could leave onnxruntime broken, and the face helper didn't say so.** When an
  older setup had installed onnxruntime-gpu next to the plain onnxruntime, a newer setup removed the
  plain one - but the two share one folder, so that deleted files the GPU one needs, and pip then called
  it "already installed" without repairing it. onnxruntime then didn't load at all: no graphics card, and
  no picture fingerprints, AI search or body tags either, while /health still said they were fine. Setup
  now checks that onnxruntime really loads (with -Gpu: that it offers CUDA) and reinstalls it when it
  doesn't. Run `setup.ps1 -Gpu` (or `setup.sh --gpu`) again to repair it. Thanks to sarcasticnamehere on
  the Stash forum for sticking with it.
- **The face helper says what's wrong.** /health no longer reports the picture models as working when
  onnxruntime doesn't load (`onnxruntime_error` says why), and the new **/gpu** page
  (`http://127.0.0.1:11535/gpu`) shows everything needed to see why the graphics card is or isn't used:
  the onnxruntime packages, what onnxruntime offers, what the picture model runs on, the NVIDIA driver
  (`nvidia-smi`), the log's last lines and what to do. `setup -Gpu` prints it when the card isn't used,
  ready to paste into a forum post. The setup page shows a **Graphics card** line and an **onnxruntime
  loads** problem when there is one.

## 1.9.1 (2026-12-07)

- **Fixed: on Windows, `setup.ps1 -Gpu` could end with "it didn't answer on /health yet", and the
  command it then showed failed to paste ("Unexpected token").** Since 1.8.8 the face helper's
  /health loaded the picture model to see whether the graphics card works - with CUDA and cuDNN that
  can take a minute, longer than setup waited. The helper now checks the card in the background as soon
  as it starts, and /health always answers at once (`"gpu_checking": true` while it's still finding
  out); setup waits for that check with -Gpu and says so. If the helper still doesn't start, setup
  shows the end of its new log (`face-helper.log` next to it - on Windows it runs without a window, so
  its errors used to go nowhere) and a start command that works however it's pasted, with the same
  `-ListenAll` address and port. Run `setup.ps1` again to get it. Thanks to sarcasticnamehere on the
  Stash forum for the report.

## 1.9.0 (2026-12-07)

- **New: the Tag pictures page - choose each tag's most typical picture yourself.** Run **Tag
  pictures: review the most typical (opens a page)**: it works out every tag's most typical picture
  (the same rules as the tasks: never one another tag has) without changing anything. Then open the
  page from the link under the task, or **Review tag pictures** on the Tags page: each tag's **current
  picture** sits next to its **most typical** one. Tap the one you want (it gets a ✓) on as many cards
  as you like, then **Save choices** - or use **Use most typical** / **Keep current** for one at a
  time. A kept one isn't suggested again, and every change has Undo (the old picture is kept).
  **Sort** by most or fewest uses, name, no picture yet, best match or best-looking suggestion
  (remembered on each device). **Pick another…** on a card shows every photo and scene with that tag
  to choose its picture yourself (on a phone, swipe it down or use Back to close it). **Find again** runs the task in the background and shows how far along it is.
- **Pictures you set yourself are left alone.** The plugin now notes which tag pictures it picked, so a
  different picture on a tag - set on the tag's page, or with Use a frame - counts as yours: the page
  marks it **Set by you**, and "Tag pictures: pick the most typical for every tag" and "replace blurry
  or dark ones" skip it. It can only tell for pictures changed from now on.
- Thanks to the Stash forum user who asked for more control over which tags get updated.
- **One-click install of Better Organizing Tools.** When it isn't installed, the welcome (shown once)
  and the setup page's "Other plugins" offer an **Install it** button: Stash's own plugin installer
  fetches it from the same plugin source as the add-on. Nothing is installed without the click.

## 1.8.9 (2026-12-07)

- **AI markers are added about 8 times faster.** Each AI marker spent ~4 seconds in the add-on's own
  "Marker pictures" hook: Stash waits for that hook before it answers, the hook waited 3 seconds for
  the add-on's picture - which the add-on only saved once Stash had answered - then cut a picture
  from the video anyway, and the add-on's own picture was thrown away. The add-on now saves the
  picture before making the marker, and the hook no longer waits, so an AI marker takes a fraction of
  a second (0.15 s here, was ~4.9 s) - "Markers: add AI markers to scenes without markers" on a
  scene with 10 markers is ~40 s quicker. Markers you make in Stash's own form still get a picture
  from the hook, now without the 3-second wait. Thanks to RJBrown88 for the detailed report
  ([#28](https://github.com/OpenSourceLuffy/stash-plugins/issues/28)).

## 1.8.8 (2026-12-07)

- **Fixed: Review → Tags → Suggested never finished on very big libraries** (it stayed on "Looking
  for confident tags", with nothing in the log). Since 1.8.6 a library past 120,000 look-alike
  fingerprints was compared in pieces that each sent the fingerprints again, so the work grew with
  the square of the library - most of an hour for 400,000 pictures, while the page just waited.
  Now the fingerprints go to the face helper once and stay there, each is compared with the tagged
  ones only once (3 times faster at 150,000, and the gap grows with size), and on a big library it's
  done in the background: the page shows how far along it is ("40% done") and you can leave it. The
  result is kept until the next look-alike scan, not 15 minutes; after a scan you see the last
  suggestions while new ones are worked out. Needs the face helper from this version (run
  `face-helper/setup.sh` or `setup.ps1` again); an older one still works, slowly, as in 1.8.6.
  Thanks to signifi on the Stash forum for the report.
- **NVIDIA graphics cards: the face helper's `-Gpu` (Windows) and new `--gpu` (Linux) work on a
  helper that was first set up without it.** Setup used to add `onnxruntime-gpu` next to the
  processor-only `onnxruntime` already there, and the two clash, so the card was never used
  (`/health` said `"gpu": false`). It now removes the other one, installs CUDA and cuDNN through pip
  (no separate CUDA install - just a current NVIDIA driver), and an update without `-Gpu` keeps the
  card. `/health`'s `gpu` now says whether the models really run on the card, and `gpu_note` says
  why not when they don't. The card speeds up the look-alike scan, AI search and body tags; finding
  and matching faces runs on the processor either way. Thanks to sarcasticnamehere on the Stash
  forum for the question.

## 1.8.7 (2026-12-07)

- **New setting: "Faces: skip items with these tags"** - for CG art, drawings or anything else that
  keeps being matched to real performers. Scenes and images with one of these tags (or a child tag),
  and the images in galleries that have one, are left out of face matching: Might also be in…,
  Review → Faces, New performers, the Faces tasks, learning from tagged items and the edit page's
  face suggestions. The face scan skips them too. What was already found in them is kept, so removing
  the tag brings them back straight away, without scanning again. Thanks to the Stash forum user who
  asked for it.

## 1.8.6 (2026-12-03)

- **Fixed: AI search and Review → Tags → Suggested failed on very big libraries** with "the face
  helper couldn't search (no body, or too big)" / "couldn't compare pictures (413)". A library's
  picture fingerprints could come to more than the face helper takes in one go (300 MB). The
  comparing for Review → Tags is now done in pieces past that size, with exactly the same results -
  this works with any face helper. AI search's index is sent in pieces too, which needs the face
  helper from this version: run `face-helper/setup.sh` again (or copy `face-helper/face_helper.py`
  over the running one and restart it); an older helper now says so instead of failing. Thanks to
  signifi on the Stash forum for the report.
- **Fixed on a Mac: downloading the video model for markers did nothing** ("cannot import name
  'UTC' from 'datetime'"). The video model's script needed Python 3.10 or newer; it now also runs on
  the Python 3.9 that comes with macOS. Thanks to Blueocean15 on the Stash forum for the report.

## 1.8.5 (2026-11-30)

- **The video model is on disk once when the Auto Seek plugin is installed too.** The add-on's copy
  of Auto Seek's model and runtime is now made of hard links to Auto Seek's files (the same data
  under a second name), not a second ~100 MB copy; an older duplicate is turned into links the next
  time the model loads. It still keeps working if Auto Seek is removed, and never writes into Auto
  Seek's folder. Where the drive can't link, it copies as before.

- **Fixed on a Mac: the video model download (for AI markers) failed with `CERTIFICATE_VERIFY_FAILED`** with Python from python.org, which has no trusted certificates until
  its "Install Certificates.command" is run. When Python has none, the plugin now uses macOS's own
  (or certifi's, if installed) - certificates are still checked. If it still fails, the message says
  to run that command. Thanks to JoeBiden on the Stash forum for the report and workaround.

- **New: combine a numbered series of galleries** ("Family Values 1", "Family Values 2"...) into one
  gallery with a chapter for each part. In **Review → Galleries → Suggested** (and the Better Organizing Tools task).
  The parts stay as they are, tagged **Combined into a series**; undo deletes the combined gallery and
  untags them.

- **Tag descriptions follows StashDB's new API rules** (shared with Better Organizing Tools 2.5.1): it looks tags up on StashDB (and
  the other stash-boxes you've linked tags to) at most once a second, under their limit of 60
  requests a minute. On a library with many tags without a description, the task takes a little longer.
- Its lookups on the tag wikis name the plugin and where it comes from.

## 1.8.4 (2026-11-29)

- **Libraries with more than 32,766 markers work:** Review → Markers, poses, marker pictures, AI markers,
  AI search and "add a marker's tags to its scene" failed there with "findSceneMarkers … `scene_markers`.`id`
  IN (?, ?, …)" - Stash loads a marker search with one database query listing every marker, and the
  database takes at most 32,766 values in one. The add-on now asks for markers 5,000 at a time.

## 1.8.3 (2026-11-25)

- The file-name step before the AI also reads descriptions when Better Organizing Tools' new
  **Auto tag: performers named in descriptions** setting is on (shared code, `btt_core.py`).
- **Studios from watermarks reads small, faint ones better** (tasks "Studios: find scenes' studios
  from accounts and watermarks", and new items):
  - when a frame shows no text, the AI also looks at its bottom corners zoomed in (twice the size),
    where a small watermark like "fansly.com/name" is easy to miss in the whole frame;
  - one frame is enough when the account is exactly a studio you have, read with its platform
    (misreads don't hit a name exactly; a new account still needs two frames);
  - a name read cut short ("@lexip") is taken as the one studio whose name it's the start of -
    before near misses that could pick someone else ("Lexie");
  - the studio it gives a scene gets the account's link (fansly.com/name) when it didn't have it.
- **Review → Faces → New also suggests people from account studios** (OnlyFans, Fansly, TikTok,
  Instagram, Patreon): videos and photos in an account's studio with nobody on them - put there by a
  watermark or a TikTok link:
  - **New performer?** for an account nobody in your Stash is (one card per studio, when a face was
    seen in it): its pictures, named after the account (change it if you know their name), with the
    account's link; or add them to a performer you already have;
  - **It's [them]?** for a performer you have: the one with the studio's account link, else the one
    named like it, else the one in most of its other items;
  - a face group that's mostly the same items gets the account's name and link instead of a second
    card. Account studios are ones under a platform's studio, or with only account links (not a
    production company that also has an Instagram).
- Account studios made from watermarks follow Better Organizing Tools' new **Naming: account
  studios with their platform** setting ("name" or "name (OnlyFans)"); a watermark finds the studio
  named either way.
- **Review and Search in the top bar work with themes and other UI plugins:** they're now made
  from Stash's own pieces (its Nav item, Icon component and FontAwesome icons), the same markup as
  Stash's own menu items - so a theme's colours, light / dark mode and sizes apply to them too
  (before, a hand-made outline icon could turn invisible or the wrong size). The highlight follows
  the page you're on.
- Review → Faces, Markers and poses, and "Might also be in…", say what to do first ("no markers yet - add
  some with AI markers…") when there's nothing to show yet, instead of failing with "exit status 1".
- **"exit status 120" (seen on Review → Tags):** the plugin now writes to Stash as UTF-8 whatever the
  system's encoding (Windows' old code pages can't write an emoji or accent in a name), and sends its
  answer before Python closes - if it still can't, the log says why instead of just "exit status 120".
- **New settings: Top bar: hide Review / hide Search** (Settings → Plugins, under "Top bar") take
  those buttons out of Stash's top bar and Modern UI's More panel; the pages still work (/review,
  /ai-search). A change shows as soon as you leave Settings, no reload needed.
- The **Search** button now appears as soon as the add-on has checked it can work, instead of after
  you'd moved to another page (on a first visit it could stay missing).
- **The Review page follows themes and other UI plugins too:** its colours (cards, lines, faded
  text) come from the theme's own text colour, so they suit any light or dark theme; the Yes / No /
  Skip buttons, cards and the "Create a new performer?" style dialogs use Stash's own button, card and
  dialog styles, so a theme that restyles Stash's restyles these the same way. Checked with Modern UI
  light and dark and the community themes (Pulsar Light, Neon Dark, Plex, Night and others).
- **The add-on's pop-ups follow themes too:** the welcome, tour and setup guide, the check before a
  long task, the chapter picker (it was white with light text without Modern UI), the face preview
  under Faces and the update window are now Stash's own dialog (or card), so the theme colours them
  and a theme that shows dialogs full-screen on phones shows these the same way; the AI markers
  panel's "✓ Added" and error use the theme's green and red.
- Review → Faces → New: tapping the space around a new performer's pictures opened an empty viewer
  titled "undefined undefined"; it now opens the grid of all their pictures, like tapping one does.

## 1.8.2 (2026-11-24)

- Fixed **Markers: download the video model (needed first)** failing with "HTTP Error 404" everywhere
  except Stash in Docker: the model needs ONNX Runtime, which came from Microsoft's GitHub releases,
  and Microsoft's ONNX Runtime repository disappeared from GitHub in November 2026. The same version
  (1.31.1) now comes from this add-on's repository, taken from Microsoft's signed NuGet package, for
  Linux, macOS and Windows. A video model downloaded before keeps working; nothing to do.
- **Review keeps your place in every tab**: switching to another tab and back (within 30 minutes)
  shows the same cards straight away instead of loading again; **↻ Check for new suggestions**
  starts a tab over. Switching away while a tab is still loading no longer stops the next tab from
  loading (or mixes in the last tab's cards).
- **Faces → New** and **Tags → New** keep their groups until the scans they come from change (new
  scans, learned faces; a day at most), instead of working them all out again every 15 minutes -
  on a big library that took over a minute. The hourly tidy-up of deleted items no longer counts as
  a change when it found nothing to remove.

## 1.8.1 (2026-11-24)

- **Tried on a fresh Windows 11 PC** (Stash installed directly, Python from winget), with fixes:
  - Stash on Windows runs plugins with `python3` first, which on most PCs is the Microsoft Store's
    stand-in, so every task failed with "exit status 9009". The add-on's pages (and Better Organizing
    Tools and Stash Suggestions) now say what that means and how to fix it (Stash's **Python
    executable path** setting), `setup.ps1` prints the path to enter, and the README says so.
  - On a new Stash, the welcome (and the update prompt) opened on top of Stash's own **Release
    Notes** window; they now wait until it's closed.
  - The setup check showed "0 of 0 scanned" as problems on an empty library; it now says to add a
    library folder and scan.
  - The setup check and **Find Ollama** read the settings as they are now: for up to 30 seconds after
    changing the Ollama address, they still checked the old one.
  - On a new library the AI had no tags to choose from until some were on items ("No tags to choose
    from yet"); tags you've made but not used yet now count too, after the used ones.
  - "Look-alike tags not used yet: run the look-alike scan" showed after that scan too, when the
    real reason was too few tagged items; it now says which.
  - Tried with Ollama on another computer over Tailscale (the PC's Stash, a Mac's Ollama): 6s an
    item, against over a minute on the PC itself (no graphics card).
- Running the face helper's setup again is safe: it keeps the models it has (nothing is downloaded
  twice), updates the helper and restarts it - now on Linux too, where the old one kept running with
  the old code and a new one couldn't start. A download that's cut off is no longer kept as if it
  were whole (`setup.sh`).
- Fixed **Review → Tags → New** (and **Faces → New**) timing out on big libraries: the face helper
  grouped pictures one at a time against every group so far, which grows with the square of the
  library (hours for 100,000 pictures). It now groups them in batches with one matrix product each:
  seconds for 100,000 (0.2s instead of 3s for 15,000), with much the same groups. **Update the face
  helper** (run its setup again) to get it; with an older helper and over 20,000 pictures, Review says
  so straight away instead of waiting, and a helper that still takes over 30 minutes gets a short note,
  not a traceback.
- **Review → Faces → Similar**: performers who may be one person under two names (an account name and
  a stage name, a name with and without a surname), from their faces, their names and aliases, and
  what they share (the same StashDB / ThePornDB entry, a link to the same account). Each card says
  why, with both pictures; pick which to keep and its name. **Merge** asks first (Stash can't undo
  it), then moves everything to the one you keep and adds the other's names to its aliases; **Not
  the same** isn't suggested again. A short alias many people use ("Bella") only counts alongside a
  face match.
- **Ollama or the face helper on another computer, without an SSH tunnel**: the README and the setup
  page's Common problems say how to make each listen on the network (`OLLAMA_HOST=0.0.0.0` on
  Windows, Mac and Linux; the face helper's `--listen-all` / `-ListenAll`) and which ports to let
  through. When the address set is another computer and doesn't answer, the setup check and **Find
  Ollama** say that instead of "start Ollama". `setup.sh --listen-all` is new (the Mac / Linux
  match for `setup.ps1 -ListenAll`).
- **Setup & troubleshooting on Windows**: the setup page, the setup check and its fixes now give the
  Windows commands when Stash (or, with Stash in Docker Desktop, the computer it runs on) is Windows -
  setup.ps1, Invoke-RestMethod, starting Ollama from the Start menu - instead of Mac / Linux ones.
  Library folders show as Windows writes them (D:\Videos, \\nas\share).
- Fixed on Windows: Python there has no list of time zones of its own, so every time zone looked
  wrong - the setup check warned, and the jobs page refused to save one. Now the night time follows
  the computer's clock until `py -m pip install tzdata` adds the list (the setup check says so), and
  an empty time zone means the computer's clock.
- **Face helper setup on Windows**: `face-helper\setup.ps1` does what `setup.sh` does on a Mac or Linux -
  finds a Python, makes the environment, checks and downloads the models, starts the helper without
  a window and at sign-in, and checks it. `-ListenAll` for Stash in Docker Desktop or on another
  computer, `-Gpu` for NVIDIA cards, `-From` for a backup of the models.
- The face helper takes `--host` / `--port` (or `FACE_HELPER_HOST` / `FACE_HELPER_PORT`): `--host
  0.0.0.0` when Stash runs in Docker on Windows or on another computer.
- **Update check**: when a newer version of any of these plugins is out, Stash shows what's new
  (from the changelogs) with **Yes, install** (for plugins installed through the plugin source; ones
  copied in by hand are told where to update), **Later** (a day) and **Don't show again**. It looks
  twice a day at most, reading the published plugin list and changelogs from GitHub - nothing is
  sent. Shared by Better Organizing Tools / AI, Modern UI, Privacy Blur and Stash Suggestions: one
  check covers all seven plugins.

## 1.8 (2026-11-24)

- **Markers help scenes**: a scene's markers now count towards its own tags, faces and AI pictures.
  - *Tags*: what a scene's markers look like (each marker picture compared with your tagged scenes,
    photos and markers) is added to the scene's look-alike tags. A tag seen in 2 or more of a scene's
    markers counts fully; one marker alone can suggest it in Review but never adds it on its own.
    Review's cards show the marker's picture, when it's seen, and why ("seen in 3 of its markers").
  - *Faces*: "Faces: scan" also looks at marker pictures, so a performer is found in more pictures of
    a scene (the face card shows the marker picture when that's the clearest).
  - *AI tagging*: a scene with markers sends the AI 4 of its marker pictures (the most different
    ones, skipping an intro marker) instead of 4 fixed frames - faster, and real moments.
- **A scene's tags help its markers**: in Review → Tags → Markers, a tag the scene already has needs
  less look-alike support to be suggested for one of its markers, and ranks higher ("its scene has
  this tag"). The scene's tags alone are never enough - the marker has to look like it too.
- **A marker's tags go on its scene**: a tag you give a marker (in Stash's marker form, or Yes in
  Review → Tags → Markers) that its scene doesn't have is added to the scene too - not Scene Shift,
  excluded tags, or tags you took off that scene. New task "Markers: add their tags to their scenes"
  (with a preview) does it for markers tagged before; turn it off with "Markers: don't add a marker's
  tags to its scene".
- **Review → Faces shows the face**: a scene's card showed its cover, which may not show that
  performer at all - you had to open the video to see the moment. It now shows the frame where the face
  was seen best, cut around that face (made as the card comes up, a moment ahead, and kept); photos
  where the face is small are cut around it too. Also in List and in the zoomed view.
- Fixed: Review could count suggestions for scenes and images deleted from Stash - e.g. a Faces Batch
  group of 374 that loaded nothing - and loading them made Stash log one "not found" error per deleted
  item while the add-on asked again and again (minutes, thousands of errors). Deleted items are now
  dropped from the add-on's face and look-alike records (at most hourly from Review, and at every
  scan), never counted, and lookups ask Stash which items still exist once instead of retrying.
  Review → Faces → Suggested could say "374 left" over an empty page this way; it now only counts
  what it can show, and if a batch ever comes back empty it says why instead.
- **Choose which performers faces are suggested and added for** (Faces settings): **Faces: only
  favourite performers**, and/or **Faces: only performers in at least this many scenes and images**.
  Review → Faces and the face tasks then only suggest or add those (Review says so at the top), so a
  library with thousands of performers isn't months of review. Faces are still compared with every
  performer you have, so a look-alike who isn't chosen isn't mistaken for one who is.
- **Review → Faces: Favourites only** (☆ at the top): only suggestions for your favourite performers.
  Faces are still compared with everyone, so the "next closest" check stays the same.
- **Big libraries no longer stop Stash**: asking Stash for every scene or image at once (Review's
  Tags, Studios, Galleries and New, and many tasks) could take more memory than it has on a library
  of tens of thousands of items. Such requests are now split into pages of 500, and long lists of
  ids into batches - the results are the same. Thanks to scruffware, who found it and sent a fix.
- **Face helper on NVIDIA graphics cards**: with `onnxruntime-gpu` installed, the picture
  fingerprints, search and body models run on CUDA, else on the CPU as before; `/health` says
  `"gpu": true` when it can. Thanks to scruffware for adding this in their fork.
- **Tasks renamed consistently**: each name starts with its group (Setup, Schedules, Tags, Faces,
  Markers, Titles, Studios, Links, Tag pictures, Marker pictures, Image scores, Scene covers,
  Screenshots, Performer details), then what it does; "scenes and images" throughout; the method in
  brackets only where there are two ways to the same result ("(AI model)" / "(look-alikes)"); Mac-only
  tasks say "(Mac)"; every preview ends "(no changes)" and comes last in its group. "AI" is no longer
  used as a label (every task uses AI of some kind); "AI markers" stays as the markers' name.
  Settings follow the same rule: each starts with its section (Setup, New items, Tags, Titles,
  Faces, Markers, Poses, Scene covers, Schedules) and the sections are Setup, New items, Tags & titles,
  Faces, Markers & poses and Scene covers - e.g. "AI: wait until night for new items" is now
  "New items: wait until night for the AI model steps". Only the names changed: your settings keep
  their values.
  AI tagging, look-alike tags, body tags and poses are one **Tags** group, and Scene covers a group of
  its own. Nightly and after-scan lists saved with the old names, and "Don't show this again"
  choices, carry over by themselves.
- **Nightly and after-scan jobs run one at a time**: each job starts once the one before it has
  finished and what it set off has run too (a scan's new items get their titles, dates and tags
  before Identify, Generate and the rest), instead of all being queued at once - a long Generate no
  longer holds up the new items. Other jobs in Stash's queue are waited for up to 45 minutes. The
  jobs page shows the ones still to come as "Waiting".
- Titles from file names leave out hashtags (`#amateur #solo`, from X / TikTok downloads); `#12`
  numbering stays.
- AI titles follow Better Organizing Tools' naming style for titles (2.4), when it's installed and set.
- **Windows fixes** (both plugins, from a check of everything for Windows):
  - Names with accents or in other alphabets, and the log's "→" / "✓", were garbled or shown as
    `\u2192` escapes - Python used the console's code page for Stash's pipes and the night runner's
    log. They're UTF-8 now, and text sent from the page (titles, names) arrives intact.
  - ffmpeg and the other tools get no console window of their own (no windows flashing up when Stash
    runs without a console).
  - Every record file is saved with a retry: on Windows replacing a file fails while another task
    is reading it for a moment (23 places didn't retry).
  - The night runner check gives Windows its exact types (64-bit handles).
- Fixed: the nightly and after-scan job lists could go back to an older version. Settings → Plugins
  saves all of a plugin's settings as the page loaded them, so changing any setting on a page opened
  before the list was changed put the old list back. The lists are now also kept in the add-on's own
  file (`job_lists.json`), which wins.
- The jobs page shows what's saved now whenever you come back to it (another app, tab or device may
  have changed the lists), and a page that loaded a list before it was saved elsewhere can't save its
  older copy over it - it says so and shows the newer list.
- **A check before a task starts** (Settings → Tasks): pressing one of the add-on's tasks first checks
  that what it needs is set up (the AI model in Ollama, the face helper, Apple's scores on a Mac, the
  video model, the look-alike scan) - if not, it says what's missing and opens the setup page. A task
  that would take 10 minutes or more shows roughly how long (from what's still to do) with **Run
  now**, **Add to the nightly run**, **Don't show this again** (for that task, in this browser) and
  **Close**. Quick, ready tasks start straight away as before.
- **Suggest profile pictures** (performer edit): their photos (best-scoring first) and frames of their
  scenes, cut to a 2:3 portrait around their face - only pictures where the face is theirs (their
  known faces; without those, pictures with one face). With Apple's score (a Mac) the best 9 first,
  else the closest faces; **Look at more pictures** keeps the best. **Use this picture** puts it in the
  form like Set image, so Save keeps it and Cancel doesn't.
- **Links in URLs**: the studios-from-accounts tasks (and new scenes and photos after a scan) also put
  the accounts' profile links in the item's URLs - from its file name, title, description or links,
  or from a watermark when it's a studio or performer you have or was read in another item too - and
  web links written in its title or description (not a bare home page like "metadata provided by
  https://…"). New task "Links: add account and written links to scenes and photos" does the quick,
  no-AI part for every scene and photo.
- **No frames from end cards**: phone clips often end on TikTok's or Instagram's end card (a dark
  screen with their logo), a creator's logo card, or Control Center. Frames for covers, Suggest
  covers, the AI's pictures, faces, look-alikes, body tags and positions now come from before that,
  and never from the last 2 seconds (227 of 571 vertical clips here had an end card). AI markers
  don't start on one. Each video's end is worked out once and kept (`video_ends.json`).
- **More varied cover suggestions**: Suggest covers no longer shows several near copies of the same
  shot. Each suggestion has to look different from the better ones before it (among covers scoring
  close to the best); near copies only fill places left when a video is mostly one shot. The same
  goes when Compare more frames merges rounds, and for stitched covers (which no longer reuse the same
  moments). Each Compare more frames round now shows 9 more (18, 27… up to 36), the best so far.
- **Stitched cover suggestions**: with [Vertical Stitcher](../VerticalStitcher) (1.4 or later)
  installed and turned on, Suggest covers on a vertical scene also shows covers stitched its way -
  from the best-scoring frames (on a Mac) and evenly spaced - each scored, above the single frames.
  A chosen one is saved as Vertical Stitcher's, so the covers tasks leave it alone; Undo works as usual.
- **Vertical Stitcher's covers are recognised**: the covers tasks call them "made by Vertical
  Stitcher" and always leave them alone; Vertical Stitcher picks its frames with this add-on's
  scores when both are installed.
- **Markers first in Review**: in Review → Tags → Suggested, when one of a scene's markers is
  suggested the same tag, the card is that marker's ("Tag this marker …?", playing from the marker) -
  a clearer view of what's going on, and Yes tags the scene too. Undo takes it off both. Scenes
  without such a marker keep their scene card.
- Fixed: tapping **+ Add all** on AI markers (or Suggested chapters on a gallery) several times
  quickly added the markers several times. The buttons now lock at once and show "Adding…" until
  it's done, and markers a scene already has at that time are never added again.
- Fixed: the plugins' file locks didn't work with Stash in Docker Desktop on a Mac (the plugins
  folder is shared into the container, where locks aren't kept), so records updated at the same
  moment - auto tags, queues, picture records - could overwrite each other. Locks are now kept in
  the computer's own temporary folder.
- **After-scan jobs**: the jobs page (now "Nightly & after-scan jobs", `/ai-nightly`) has a second
  list, **After a scan** - Stash's own tasks (all but Scan) and any plugin's tasks, in your order, run
  when a scan you start finishes. Scans the nightly run starts don't count, several scans close
  together start it once, and a cancelled scan doesn't. New task: "After-scan jobs: run now".
- The page has a tab for each list, each with its own Save, Run them now and Last run.
- **Any order**: each list is now one list you can put in any order - Stash's tasks too (e.g. Scan,
  Identify, AI markers, AI tagging, AI titles, or Auto Tag after the AI tagging), with ↑ Up / ↓ Down.
  Stash's tasks are added from the same picker as plugin tasks, or with Quick add. Lists saved before
  keep their order.
- **Tidier settings and tasks**: the settings are in sections (Connections, New items after a scan,
  AI tagging, Faces, Markers & poses, Schedules) instead of Stash's alphabetical order, and the night
  time and job lists are a link to the jobs page. Every task is in a group (11 groups, setup and
  schedules first), with the main task first and previews after. Descriptions are a sentence or two
  (about half as long). The old "AI: body tags every night" setting is gone (it's a nightly job now).
- **Better scene covers** (on a Mac): "Scene covers: replace low-scoring ones" gives a scene whose
  cover Apple scores low (blurry, dark, mid-move, nobody in it) the best of 9 frames from across the
  video, when it's clearly better and decent on its own. Only covers Stash generated are changed - a
  studio's or scraper's cover, or one you set, is recognised and left alone (vertical videos: see
  below). The originals are kept in `cover-originals` in Stash's config
  folder; "Scene covers: put back the originals" restores them. Each cover is checked once, so it
  suits the after-scan and nightly job lists (it's one of the suggestions).
- **Suggest covers** on a scene's Edit tab (under Cover Image): 24 frames from across the video are
  compared with Apple's score out of 100 and the best 9 shown, with the current cover's score and
  where it most likely came from; **Compare more frames** looks at 24 more in between and keeps the
  best 9 so far (newcomers marked New). Choosing one saves it, folds the suggestions away (Show the
  suggestions again opens them) and shows the new cover in the form at once - it stays when the
  form redraws. **Use this cover** saves it straight away (full
  size) and **Undo** puts back the cover from just before; the very first one stays kept for "Scene
  covers: put back the originals". Without the face helper on a Mac (e.g. Stash on Windows) the
  frames show without scores, in video order.
- **Vertical videos' covers**: the covers task and Suggest covers handle vertical scenes too, cutting
  each frame to a wide cover around the people like AI marker pictures (on a Mac; elsewhere a third
  of the way down), so they don't need Vertical Cover Stitcher. A stitched cover isn't one frame of
  the video, so it's left alone like a scraped one.
- **Cover options**: covers Stash made are told apart from scraped or uploaded ones and ones you picked
  in Stash's player, and three settings (off by default) decide whether those - and organized scenes'
  covers - may be replaced too. Stash doesn't record where a cover came from: its own are recognised
  for certain (its frame 20% into the video); scraped (the scene is linked to StashDB / ThePornDB, or
  the cover isn't a frame of the video) and picked (a frame of the video on an unlinked scene) are a
  best guess.
- **No Auto Seek needed**: Auto Seek's code (0.3.1, AGPL-3.0, unchanged) now ships with the add-on in
  `video-model`, and its model and Alpine runtimes are kept in this repository (`extras/video-model`).
  The new task "Video model: download it (for AI markers and positions)" downloads them from there
  (falling back to the original addresses), each checked against its SHA-256. The copy now lives in Stash's config
  folder (`plugin-data/BetterTaggingAI/auto-seek`; an existing `auto-seek-copy` is moved there), so
  updating or reinstalling the add-on keeps it. Marker pictures, Create Marker's picture and scene
  covers only use ffmpeg now - before, Create Marker's picture silently failed without Auto Seek.

## 1.7.1 (2026-11-23)

- Fixed: 1.7 didn't load ("yaml: line 248: mapping values are not allowed in this context"): two
  setting descriptions with a colon in them weren't quoted. Every plugin's YAML is now checked before
  the repository is published, so a file Stash can't read can't go out again. Thanks to the user who
  reported it with the fix.

## 1.7 (2026-11-21)

- **Nightly jobs** page (`/ai-nightly`, 🌙 on the AI setup page): choose what runs every night - Stash's own
  tasks (backup, scan, clean, identify, auto tag, generate, clean generated files, optimise) and any
  plugin's tasks in your order - with Run them now and how last night's jobs went. Scan, Identify,
  Auto Tag and Generate use the options chosen on Stash's Tasks page; Clean is skipped if a library
  folder is missing or empty. New task: "Nightly jobs: run now".
- "AI: body tags every night" is now one of the nightly jobs (it's carried over until the page is saved).
- The night timer replaces itself when the add-on is updated, so new night code is used straight away.
- With Stash running natively (not in Docker, e.g. on Windows), the Ollama and face helper addresses
  default to this computer (`127.0.0.1`) instead of `host.docker.internal`. Set addresses are kept.
- README: setting up the face helper on Windows (PowerShell steps, tested by a user on Windows 11).

## 1.6.1 (2026-11-20)

- Fixed: on Windows (Stash running natively) every task and button stopped with
  `ModuleNotFoundError: No module named 'fcntl'`. File locks now use `msvcrt` on Windows and `fcntl`
  elsewhere, as before. Thanks to the user who reported it with a fix.
- Fixed: checking whether the night timer runs no longer uses `os.kill(pid, 0)`, which on Windows ends
  the process instead of checking it, and works without `/proc` (Stash running natively on a Mac).
- Messages that ask you to do something first (e.g. "run Look-alike tags: scan scenes and images
  first") are logged as a short info line instead of an error with a traceback.

## 1.6 (2026-11-16)

- A welcome on first run, with an optional tour of the features (screenshots in `tour/`), remind-me-later
  and don't-show-again.
- When something isn't set up, the welcome offers a step-by-step setup guide (screenshots, commands to
  copy, the matching common problems, Check again) instead of the tour.
- Features hide until what they need is installed (checked with the new capabilities request).
- Fixed: the gallery Chapters button (and other page parts) could fail to appear on pages another
  plugin kept changing; they now check at least every 150-200 ms.
- **Search by description** (Search in Stash's menu): find photos, scenes and AI markers by describing
  them, with CLIP's text model in the face helper (run `face-helper/setup.sh` again).
  Better results: several wordings averaged, near-identical pictures once, at most two per scene, kind
  filters that fill the page, deleted markers skipped, a note when nothing matches well, and a message
  that names what's wrong when the face helper can't be reached.
- **Pictures: aesthetic score and labels**: Apple's aesthetic score and picture labels for every photo,
  saved as the custom fields `aesthetic` and `seen` (filterable in Stash); Review shows better-looking
  photos first.
- Fixed: a tag you removed from an item (or said No to in Review) could be added back to it by a later
  task. Removals in Review → Check, No answers, and tags the add-on added that you took off anywhere are
  now remembered per item and respected by every task and suggestion.
- **Ass** also for clothed butts sticking out (from the photo's look), in body tags and the new quick
  task **Body tags: clothing from the look (quick)**.
- Review → Tags → Suggested also shows body tags the detector was nearly sure of, for items with 3 tags
  or fewer (kept by the body tags task), so untagged photos get something to approve.
- **Screenshots: crop to the photo** (with a preview and an undo): phone screenshots of posts are cut
  down to the photo in them; the originals are kept in `screenshot-originals` in Stash's config folder.
- Tag pictures and AI marker pictures are checked with Apple's aesthetics score on a Mac (face
  helper): a blurry, dark or screenshot-like one is passed over for the next candidate (for a marker,
  a frame 3 or 6 seconds on, or 2 or 4 seconds before it), and the best is used if none scores well.
  New tasks **Pictures: replace blurry or dark tag pictures** and **Pictures: replace blurry, dark or
  empty marker pictures** (with a preview) do the same for pictures tags and markers already have. A
  marker picture with nobody in it (title card, logo, black frame) counts as a bad one.
- Marker pictures from vertical scenes are cut to a wide picture around the people in them (faces kept
  in) instead of being cropped in the middle by cards and the marker row.
- Tag pictures: a decent photo is always used before a scene screenshot, marker or video frame, and
  "Most typical picture" tries a tag's photos first.
- Pose suggestions (in **Review → Tags → Suggested** for photos and **→ Markers** for markers) (Face Down Ass Up, All Fours, Frog Pose, Kneeling…, set
  with **Poses: tags**) for photos and markers, learnt from at least 3 you've tagged with each: by body
  shape (Apple's body pose, new task **Poses: read body poses**) and by look. No answers count against a
  pose.
- The face helper's Apple request reads phone photos the right way up (their rotation) and can give
  each person's body joints.
- On a Mac, body tags use Apple's Vision through the face helper (run `face-helper/setup.sh` again):
  its picture classifier adds Woman's Heels, Boots, Sneakers, Socks, Shoes, Jeans, Glasses, Swimsuit /
  Bikini, Mask, Gloves, Costume and Hat, and its hand and body pose add **Hand Bra** (fingers over a
  breast, one person in the picture).
- Body tags add clothing to photos: Lingerie, Panties, Thong, Bikini, Latex, Leather, Crop Top, Skirt,
  Socks, Sneakers, Schoolgirl Outfit and Animal Ears (from the picture fingerprint, at a high bar; not on
  drawings or comics), **Shoes** from covered feet, **Bikini** instead of Bra / Panties for a bikini, , **Topless** (bare breasts, covered
  below) and **Nude** (bare breasts and below with nothing covered). Hands over the breasts no longer
  count as a bra. (Hand Bra isn't added automatically: neither model can tell it from a nude photo.)
- Body tags also add **Bra**, **Panties** and **Feet** (when you have those tags): covered breasts or
  covered genitals with a bare belly (so a shirt or jeans don't count), and bare feet. A single photo
  needs less to go on (0.05 over the bar, was 0.1), so a clearly shown part isn't missed. A body tag
  run with nothing to do says why.
- **Suggest chapters** on a gallery's Chapters tab: chapters where the gallery changes (folder, file
  names, look, performers, studio, tags, date), with titles to edit before adding.
  Comics (zip / cbz) get chapters from the chapter headings printed on their pages, or split after
  each translator's credits page; this uses a new text reader in the face helper (Apple's, on a Mac:
  run `face-helper/setup.sh` again).
  Tap a suggested chapter's picture to choose its images (it grows or shrinks, and the chapters next to it
  follow); added chapters are put away.
- **Review → Tags → Markers**: tag suggestions for each marker, from its own look-alikes (never its own
  scene) and the positions seen in it; markers you tag are learned from. Markers no longer get a copy of
  their scene's tags.
- **Review → Tags → Suggested** also suggests positions seen in a scene's video that it isn't tagged
  with, with the moments they were seen (one card when look-alikes agree). Uses the Auto Seek plugin's model (it must be installed); run
  **Positions in videos: look at scenes** first. Only the four positions it got right most often in
  a test on tagged scenes are suggested, and nothing is tagged without you.
- **AI markers** on a scene's page (**Markers → ✨ AI markers**): where the scene shifts, each with a
  picture, as markers named by their time and the scene's title (tagged *Scene Shift*, or the tag in the new setting **Markers: tag for AI markers**) that run until the next shift; the
  picture becomes the marker's picture, so it shows without running Generate.
- Keeps a copy of Auto Seek's model, runtime and frame code in its own folder (`auto-seek-copy`), so
  positions and AI markers keep working if Auto Seek is removed.
- AI markers find shifts with picture fingerprints too (CLIP, from the face helper), comparing each
  frame with its closest match so camera cuts don't count: they now catch changes in scenes the 10
  positions don't cover, which the positions alone missed. Frames are kept per scene in `video_frames/`. The pictures are compared over the whole scene too (intros, interviews),
  the scene's start gets a marker when the action starts later, and a marker over 12 minutes gets a second
  look, so long scenes in one room no longer end up with a single marker.
- **Create Marker** on a scene's page opens a quick panel: start from where the video is, suggested end
  times (next marker, the next big changes, +1 min, end of scene), the name filled in, and the marker it
  falls inside shortened to end there; with Undo. Stash's own form is a tap away.
- Changing a marker's times (shortening the one a new marker falls inside, Undo, redoing markers) keeps
  its picture: Stash deletes it whenever a marker's times change, so it's put back. Markers made or
  moved in Stash's own form get their picture straight away too (no Generate needed).
- A scene with only one or two AI markers is also split at regular times (every 2-6 minutes,
  depending on its length), each moved to the biggest change near it. Redoing markers keeps the tags
  you've given them.
- Task **AI markers: redo with the newest method**: replaces existing AI markers (other markers are kept). A scene
  that can't be looked at (the video or face helper busy) is tried again at the end, and any still left
  are named in the log instead of quietly keeping their old markers.
- Task **AI markers: scenes without markers** (and a preview): the same for every scene that has no
  markers yet.

## 1.5 (2026-11-11)

- Sub-tag cards have **⇅ Switch parent and sub-tag**, to put them the other way round (merging instead follows the switch too).
- Sub-tag cards have **…or merge into [tag] instead**. Batch view has **Select all** / **Deselect all** (on Check: **Mark all to remove** / **Keep all**). On phones the Review action row wraps instead of running off the screen.
- Review → Tags → Similar knows synonyms and broader terms: *Big Tits* / *Big Breasts* is a merge, *Big Tits* goes under *Tits*, *Blowjob* under *Oral*. Body tags are included now. Add your own with **Tags: synonyms**.
- Setup & troubleshooting shows where Stash runs (Docker Desktop, Docker on Linux, or installed directly), and **Find Ollama** tries every usual address from there and can save the one that works.
- Setup & troubleshooting: **Narrow it down** buttons under the common problems (check the connection, list the installed models, check library folders, run a preview task...), with the result shown in place.
- Setup & troubleshooting: buttons that run the task fixing a check, **Run a task** with progress and Stop, and **Report a problem** (a filled-in GitHub issue to review and submit).
- **AI setup & troubleshooting** page (`/ai-setup`, linked from Settings → Tasks and Settings → Plugins): checks Ollama, the model, the face helper and its models, picture and library access, scans and settings, with fixes; a timed AI test, recent errors, common problems and a copyable report. Also the task **Setup check: write a report to the log**.
- Review → Tags has **Similar** (tags to merge, or to nest as sub-tags) and **New** (groups of look-alike pictures no tag covers, to make into a tag or add to one). The bulk Edit window has look-alike tag suggestions for the selected items. The face helper can group picture fingerprints (run `setup.sh` again to update it).
- No suggestion rows in Stash's scrape dialog: on a computer the face row covered the scraped performers' box.
- Renamed **Better Organizing AI Add-on (local AI)** (it was Better Tagging AI Add-on): it does a lot more than tagging now. Its ID and folder are unchanged, so settings and saved data carry over.
- Now called **Better Tagging AI Add-on (local AI)**, with a shorter README: features first, setup at the end, and how it differs from other Stash AI plugins.
- The face helper's small models (YuNet, SFace, NudeNet) now come with the plugin, with their
  licences, so setup doesn't depend on those downloads; NudeNet (body tags) is always set up.
  `setup.sh --from DIR` restores every model from a backup folder. `setup.sh` picks a Python that
  ONNX Runtime supports (3.10-3.14) instead of failing on a newer default `python3`.
- Review has a **Studios** tab with studios to merge (the same name written differently, or
  misread), to delete (junk, empty, or read in just 1 item) and to add. Adding covers items in a
  gallery or folder whose others mostly have a studio, and account names read in a watermark only
  once. Undo takes any of them back, merges and deletes included.
- Review's tabs are now **Faces**, **Tags** and **Studios**, each with **Suggested**, **Check** and
  **New** under it (Tags has no New). Check is split into performers (under Faces) and tags (under
  Tags); old links to the Check tab open Tags → Check.
- Review has a **Galleries** tab:
  - **Suggested**: photos in no gallery that belong in one (they look like its photos, or they're
    in its folder), and performers / studio most of a gallery's photos have.
  - **Check**: photos that look like none of the rest of their gallery.
  - **New**: folders of photos in no gallery, to make into one.
- Review's big view (tap any picture) has **✎ Edit this scene / photo**: change its title, tags,
  performers, studio, galleries and Organized by hand, whatever the suggestion was.
- Studios → New: **…or add to a studio you already have**, like on New performers: search your
  studios (the closest names listed first); the one you pick gets the items and the watermark's
  name as an alias.
- Review on a phone: the tabs get a line of their own under the title.
- Review's edit form: the **Organized** label is readable again (it was dark on the dark big view with
  Modern UI's light theme).
- Studios → New / Suggested: the **See all** view's button is **✓ Create** / **✓ Add N** and does it
  straight away (with only the ticked items), instead of **Done**.
- Review's Batch view on a phone: the pictures scroll in their own area above the buttons, so the
  buttons no longer cover the bottom row.
- Studios from watermarks makes far fewer bad studios: a name read off a picture that's about the
  same as a studio you have, or as another name waiting for a second sighting, counts as that one
  (misreads like KUSUJOINN for KUSUJINN); a new studio takes the spelling of a tag or gallery you
  already have by about that name; email / web addresses, leak and repost sites, and names under 4
  letters aren't taken as accounts.
- Settings **AI tagging: which items** and **AI titles: which items** (scenes, images or both): only
  those get the AI model - in the AI tagging tasks, for new items after a scan and in the nightly run.
- Long tasks no longer stop working after about an hour: the login a task is given runs out, and
  Stash then sent its login page instead of pictures (the photo watermark task skipped everything
  after that and said "Done"). Both plugins now use Stash's API key from its settings when there is
  one.
- Studios from watermarks no longer adds performers just because a one-word name or alias of theirs
  ("Christian", "Summer", "Chanel") turned up in a photo's text (a magazine page, a caption): only
  names of two or more words count, and on photos only an account name does (a scene's name still
  needs two frames).
- Studios from watermarks: a bare **@name** watermark (no platform next to it) counts too - many photo
  watermarks are just that. A new one still needs to be read in a second photo or scene; it then
  becomes a studio of its own (under no platform). The photo task writes its progress to the log every
  50 photos.
- Review's full-size view: swiping past the first or last picture closes it, like swiping down.
- Review (and new items after a scan) no longer fail when a scan remembered a scene or photo that has
  since been deleted: it's left out instead of the whole group not loading.
- **Review** page (in Stash's menu; on a phone under More), swiping through suggestions one at a time -
  right / **Yes** adds it, left / **No** never shows it again, **Skip**, **Undo** - in two tabs:
  **Faces** (strong face matches across the library; a performer's "Might also be in" row has
  **Review one by one** for just them) and **Tags** (confident look-alike tags, 50%+, without body
  tags and tags to ignore). **Swipe | List | Batch** switches between one at a time, a grid of
  all of them with their own buttons, and one performer's / tag's suggestions at a time to untick and
  add in one go. A **Check** tab goes the other way: tags on items that their look-alikes say
  don't fit, and performers whose face isn't found in the item - remove them or keep them (Swipe, List
  or Batch, where everything starts kept and you pick what to remove). When you
  reach the end: **↻ Check for new suggestions** or **Show the skipped ones
  again**. A **New** tab suggests performers to create for faces seen in 3+ items
  that match no one (the AI reads their pictures' text for account names to suggest), only ever
  changing items without a performer (or "Is this [them]?" when a
  performer whose face isn't known yet is already on a quarter of them), with name
  ideas from accounts, studios, name-like tags and folders, and always a "Create a new performer?"
  check first that shows the card it will make (or add a performer you already have instead) and takes gender, tags and other details, and **See all** to look through every item and leave some out; the
  face helper gets a `/cluster` endpoint for it. Tap the performer's or tag's picture to see their page (a ✕ in the top
  right, swipe down or Back returns to the same card); tap the big picture to see it full screen with
  its tags, performers, studio and galleries; a scene plays from where the face was seen, with a ▶
  button for each time they're seen. The face helper gets `/match` and `/knn` endpoints for it (replace
  `face_helper.py` and restart it).
- **Patreon** accounts count for studios from accounts: `patreon.com/name`, `patreon.com/c/name` or
  `Patreon: name` in a file name, title, details, URL or watermark, and `patreon/name` in a
  watermark. A new account goes under a **Patreon** parent studio.
- **Studios from watermarks** for photos: tasks for photos without a studio (not in a gallery, or galleries too)
  and a preview on 10; plus the setting **AI: read watermarks on new photos** for new ones after a scan (at night
  with "wait until night"). Same rules as scenes: an existing studio or performer whose name is read
  is used straight away; a new account gets a studio once it's read in a second photo or scene.
- **Tags from look-alikes** leaves out body tags and their size tags: the body-part detector adds
  those from what's actually shown.
- **AI titles** (and AI tags) work on short clips such as phone Live Photos (2-3 seconds): before,
  clips of 2 seconds or less were skipped, and clips a little shorter than they say lost all their
  frames when one near the end couldn't be taken. Titles where the model ran on past the title
  (`...", 4 words, <start_of_image>`) are cleaned up or dropped.
- **Body tags** no longer finish quietly with nothing found when items can't be checked: a dropped
  connection to the face helper is retried (and stops the task with a message if it stays down),
  the first few items that fail are shown as warnings, and the summary says how many couldn't be
  checked.
- **AI** row under the Galleries box when editing an image: the galleries made in Stash that its
  20 closest look-alikes are in, with their share of the vote (from 20%). Tap to add.
- Tags that are just a gallery's name (a comic's title...) don't count towards **AI: skip items with
  more tags than**, and aren't learned by look-alikes (Better Tagging Tools 2.3).
- **Tags from look-alikes** (edit page) shows tags from 20% instead of 30% (setting: **AI: look-alike
  suggestions from (%)**), so tags that are close - often the ones you'd expect - appear. The tasks
  still only add tags at 50% or more.
- Tags the add-on added that are still on **organized** items count as yours and are learned from
  (before, its own tags were never learned from, even ones you'd kept).
- **Ask AI for tags** (edit page) also suggests tags you don't have yet, in the model's own words
  ("Not tags yet: + Black Corset (new) ..."); tapping one makes the tag and adds it. Ones you already
  have (by name or alias, ignoring hyphens: Close-up = Close Up) are left out, and they're never in
  **Add all**. The tasks never make new tags.
- **For Stash Suggestions 1.1:** its rows count how alike performers' faces look, and Similar photos /
  Suggested also include the photos and scenes that look most alike (from the look-alike
  fingerprints; a new item gets one on the spot).
- Settings → Tasks: every task is in a section again (new: Tonight's run, Look-alike tags, Tag
  pictures, Body tags).
- **AI: body tags every night** (setting): the body tags task runs at the night time for everything
  not checked yet, whether or not the AI tags new items.
- **Body tags skip items that already have one** (a body part, a size,
  natural / enhanced, a build), without looking at their frames. **Check everything again** still checks them.
- **AI tagging skips well-tagged items:** scenes and images with more than 5 tags (counting ones just
  added from the file name) don't go through the AI model; body tags still run. Setting: **AI: skip
  items with more tags than** (0 never skips).
- **Faster AI tagging and titles for scenes:** the model is shown one picture of 4 frames in a 2×2
  grid instead of 3 separate frames. Tagging a scene took about half as long on a test of your
  library (11 s → 6 s), making the nightly run about 40% faster.
- New items: reading watermarks (studios from accounts) is skipped for scenes that already have a
  studio and performers - nothing left for it to find.
- **Body tags: check everything again:** a task that goes over every scene and image once more,
  organized ones and ones done before included. Cancel and rerun to carry on.

- **Most typical tag pictures:** each tag can get the scene or photo that looks most like everything
  else with that tag (from the look-alike fingerprints, with the library's average look taken away).
  Three tasks (preview, tags without a picture, every tag) and **Most typical picture (AI)** in the
  Tags list's ••• menu for the selected tags. A picture is never used for two tags. Items with fewer
  other tags are preferred, as they're more likely to be about that tag. Pictures that look the same
  (variants of one page, near-identical shots) count as the same picture.
- Shared code from Better Tagging Tools 2.3 (a studio's tags on its items).

## 1.4.2 (2026-11-11)

- Shared code from Better Tagging Tools 2.2 (a gallery's tags, performers and studio on its
  images; gallery names without the studio).
- README: full setup guide for Ollama and the face helper, and why each model is used.

## 1.4.1 (2026-11-11)

- Shared code from Better Tagging Tools 2.1 (image titles from gallery names).

## 1.4 (2026-11-11)

- **AI: wait until night for new items:** after a scan, new items get only the quick steps (file
  names, links, look-alike tags, body tags, faces); the slow AI model steps run at **AI: night
  time** in **AI: time zone**. Task: **AI: run tonight's new items now**.

## 1.3 (2026-11-11)

- **Body tags:** Tits / Ass / Pussy / Cock when shown (NudeNet body-part detector, optional
  download), and sizes from the performer's usual tags or cup size.

## 1.2.2 (2026-11-11)

- Bigger performer picture on face suggestions: hover with a mouse, or tap on a phone (then
  **+ Add** or **✕ Close**).

## 1.2.1 (2026-11-11)

- Look-alike tags load by themselves when you open **Edit**.

## 1.2 (2026-11-11)

- **Look-alike tags:** learns from what you've tagged (CLIP picture fingerprints). AI tags are
  only kept when look-alikes back them up. Tags you keep removing aren't added any more.

## 1.1 (2026-11-11)

- **Studios from accounts:** a watermark read slightly wrong (`f1nnster` for *f1nn5ter*) is matched
  to the studio or performer you have, instead of making a new studio; a new name read only in
  watermarks needs a second scene before it gets a studio.

## 1.0 (2026-11-10)

- First release, split from Better Tagging Tools: AI tags, AI titles, studios and performers from
  accounts and watermarks, **Faces** (find performers by face, "Might also be in", face scan,
  learning from tagged items, possible duplicates), performer hair and eye colour.
- Huge images no longer stop the face tasks; the face helper is retried after brief network drops.
