# Tasks reference

Every task of both plugins, in the groups you see under **Settings → Tasks → Plugin Tasks**. A task
with *preview* or *(no changes)* in its name only writes to Stash's log. Generated from the plugins
themselves. For when to run what, see [Automation](automation.md).

## Better Organizing Tools

### Tools: Tag hierarchy

*Sort your tags into groups from a list an AI chat (Gemini, ChatGPT...) makes*

| Task | What it does |
| --- | --- |
| **Tag hierarchy: arrange tags from a list** | Opens a window: copy your tags out (with a prompt) for an AI chat such as Gemini or ChatGPT to sort into groups, paste the outline it gives back, check what would change, then apply. Listed tags get exactly the parents the list gives them; tags it leaves out keep theirs. Nothing is deleted or renamed. |
| **Tag hierarchy: undo the last arrangement** | Puts every tag the last arrangement moved back under its old parents, and removes the group tags it made if nothing uses them. |

### Tools: Top tags

*Performers, studios and galleries get their most used tags; a studio's items get its tags*

| Task | What it does |
| --- | --- |
| **Top tags: tag performers with their top tags** | Adds each performer's most used tags (from their scenes, images and galleries). Tags this plugin added that dropped out are removed; yours never are. |
| **Top tags: tag studios with their top tags** | The same for studios. |
| **Top tags: tag galleries with their top tags** | The same for galleries, from their images. Gallery-name tags never count. |
| **Top tags: tag studios' items with the studio's tags** | Gives each studio's own scenes, images and galleries the studio's tags. Only adds. A studio page has a button for one studio too. |
| **Top tags: preview (no changes)** | Writes what the three top-tags tasks would add and remove to the log. Changes nothing. |
| **Top tags: preview studio tags on their items (no changes)** | Writes what "Top tags: tag studios' items with the studio's tags" would add to the log. Changes nothing. |

### Tools: Titles & dates

*Titles and dates from file names*

| Task | What it does |
| --- | --- |
| **Titles: fill in titles from file names** | Gives scenes, images and galleries without a title a cleaned-up one from the file name. Camera names (IMG_1234...) get none; existing titles are never changed. |
| **Titles: redo titles made from file names** | Makes file-name titles again with the current settings. Titles you typed or scraped are left alone. |
| **Dates: fill in dates from file names** | Gives items without a date the full date in their file or folder name ("2023-05-19", "6 Nov 2026"...). Dates you set are never changed. |
| **Titles: preview from file names (no changes)** | Writes the titles "Titles: fill in titles from file names" would give to the log. Changes nothing. |
| **Dates: preview from file names (no changes)** | Writes the dates "Dates: fill in dates from file names" would set to the log. Changes nothing. |

### Tools: Studios

*Studios for the OnlyFans / Fansly / Instagram... account in a scene's file name or links (no AI)*

| Task | What it does |
| --- | --- |
| **Studios: find scenes' studios from file names and links** | Gives scenes without a studio the account in their file name, title or links (e.g. onlyfans.com/name), and the matching performer. Fast, no AI. |

### Tools: Tag pictures

*Give tags a picture from your library*

| Task | What it does |
| --- | --- |
| **Tag pictures: give tags without one a picture from your library (by tags)** | Gives tags without a picture the photo most "about" that tag (else a scene, marker or gallery cover) - never one another tag has. |
| **Tag pictures: give tags that share a picture their own** | Tags that share a picture each get their own where possible; the rarest tag keeps it. |
| **Tag pictures: give every tag a new one (replaces earlier picks)** | Gives every tag a different picture, replacing earlier picks too - but not pictures you've set yourself since 2.6.0. Old pictures can't be brought back - back up first. |

### Tools: Naming & descriptions

*Naming conventions, account studio names, tag capitalisation and tag descriptions*

| Task | What it does |
| --- | --- |
| **Naming: apply to performers, studios, galleries and titles** | Renames performers, studios and galleries and capitalises scene and image titles in the styles chosen in the settings (Naming: ...). Kinds left empty are skipped; account names are left alone. |
| **Naming: capitalise tag names** | Capitalises every tag name the same way ("dating app" becomes "Dating App"; small words stay lowercase). Capitals are never lowered. |
| **Naming: rename account studios to the chosen style** | Renames the studios under OnlyFans, Fansly, TikTok, Instagram and Patreon to the "Naming: account studios" setting: "name" or "name (OnlyFans)". One whose new name another studio has is left as it is. |
| **Tag descriptions: fill in empty ones** | Gives tags without a description one from StashDB, the E-Hentai wiki or Danbooru. Descriptions you wrote are never changed. |
| **Naming: preview (no changes)** | Writes what "Naming: apply..." would rename to the log. Changes nothing. |
| **Naming: preview tag capitalisation (no changes)** | Writes what "Naming: capitalise tag names" would rename to the log. Changes nothing. |
| **Naming: preview renaming account studios (no changes)** | Writes what "Naming: rename account studios..." would rename to the log. Changes nothing. |
| **Tag descriptions: preview on 30 tags (no changes)** | Writes the descriptions 30 random tags would get, and where from, to the log. Changes nothing. |

### Tools: Galleries

*Gallery images get the gallery's name, tags, performers and studio; numbered series become one gallery*

| Task | What it does |
| --- | --- |
| **Gallery images: tag them with the gallery's name** | Tags every gallery image with a tag named after its gallery. Run once to catch up; the setting keeps new ones tagged. |
| **Gallery images: add the gallery's tags, performers and studio** | Gives gallery images the gallery's tags and performers, and its studio if they have none. Only adds. |
| **Gallery images: preview the gallery's tags, performers and studio (no changes)** | Writes what that task would add to the log. Changes nothing. |
| **Galleries: combine numbered series** | Opens a window listing galleries that are parts of one series ("Family Values 1", "Family Values 2"...). Combining one makes a new gallery with all their pages and a chapter for each part, and tags the parts "Combined into a series" (they stay as they are). Each can be undone in the window. |

*Better Organizing Tools 2.7.0*

## Better Organizing AI Add-on

### AI add-on: Setup & schedules

*The setup check, your nightly and after-scan jobs run now, and the database your scan records are kept in*

| Task | What it does |
| --- | --- |
| **Setup: check everything and write a report** | Checks Ollama, the face helper, the scans and the settings, and writes what works and how to fix the rest to the log. The setup page (/ai-setup) shows the same with more help. |
| **Schedules: run the nightly jobs now** | Runs your Every night list now instead of at the night time. Choose its jobs on the Nightly & after-scan jobs page (/ai-nightly). |
| **Schedules: run the after-scan jobs now** | Runs your After a scan list now. It also runs by itself when a scan you start finishes (choose its jobs on /ai-nightly). |
| **Schedules: run tonight's waiting steps for new items now** | With "wait until night for new items" on: does the AI steps saved for tonight (AI tags, watermarks, titles) now. |
| **Data: check the database** | Checks the database your scan records are kept in (since 1.13): that it opens, saves and is intact, the disk space, and how the move from the old files went. What to do about anything wrong is in the log and under Troubleshooting in the docs. |
| **Data: move the scan records into the database now** | Happens by itself after updating to 1.13 (in the background for a big library). Run it to do it now and watch its progress, or to try again after fixing what stopped it. |
| **Data: write the records back as JSON files (before going back to 1.12)** | Only needed to install an older version again: writes look_items.json and face_items.json as it expects them. Updating again later brings in what it scanned meanwhile. |

### AI add-on: Tags

*Tags from the AI model, look-alikes and the body detector, and poses (scan look-alikes first)*

| Task | What it does |
| --- | --- |
| **Tags: scan scenes and images for look-alikes (do this first)** | Makes a picture fingerprint of every scene and image, once (under a second each). Look-alike tags, Search and Review need it. Needs the face helper; stop and rerun to carry on. |
| **Tags: tag scenes and images with no tags (AI model)** | Gives scenes and images with no tags the performers, studio and tags named in their file path, body tags, then the AI model's picks from your most used tags. Only adds. |
| **Tags: tag scenes and images not done yet (AI model, skips well-tagged ones)** | The same for every scene and image the AI hasn't looked at - but the AI model skips items with more tags than 'Tags: skip items with more tags than' (default 5; body tags still run) and organized ones (see 'Tags: include organized...'). Hours on a big library; stop and rerun to carry on. |
| **Tags: tag scenes and images with no tags (look-alikes)** | Gives untagged scenes and images the tags their look-alikes are sure of. Quick, no AI model; only adds. |
| **Tags: add body tags to scenes and images not done yet** | Adds what's shown (Tits, Ass, Pussy, Cock) and sizes from the performers to items not done yet. Needs the face helper's body model; stop and rerun to carry on. |
| **Tags: add clothing tags from the look (quick)** | Clothing tags, and Ass for butts sticking out, for every photo from its look-alike fingerprint - minutes for the whole library. Near-misses go to Review. |
| **Tags: redo body tags on all scenes and images** | Checks every scene and image again, organized and done ones too - e.g. after making a body tag or adding performers' sizes. Only adds. |
| **Tags: scan images' body poses for pose suggestions (Mac)** | On a Mac: reads the body pose in each photo and marker picture, for pose suggestions in Review. Quick; done ones are skipped. |
| **Tags: preview on 10 (AI model, no changes)** | Writes the tags the AI would add to 10 random items to the log. Changes nothing - try this first. |
| **Tags: preview on 10 (look-alikes, no changes)** | Writes the tags look-alikes suggest for 10 untagged items to the log. Changes nothing. |
| **Tags: preview body tags on 10 (no changes)** | Writes the body tags 10 random items would get to the log. Changes nothing. |
| **Tags: preview clothing tags from the look (no changes)** | Writes the clothing tags the quick task would add to the log. Changes nothing. |
| **Tags: learn each tag's bar (for look-alike tags)** | Works out, for every tag, how sure the look-alikes must be before it's added - so each tag is right about as often as "Tags: how often look-alike tags should be right" asks (one bar for all was right 46% of the time, a bar each 59%). Run it after the look-alike scan; a few seconds to a minute. |
| **Tags: preview each tag's bar (no changes)** | Writes the bars the task above would set to the log. Changes nothing. |
| **Tags: test the weights on your library (no changes)** | Writes to the log how many of your tags the suggestions find at 55% / 65% / 75% right - with your "Tags: weight of ..." settings and with others - by hiding each of your tags and seeing whether it comes back. Changes nothing; under a minute. |

### AI add-on: Faces

*Who's in scenes and images, from your performers' faces*

| Task | What it does |
| --- | --- |
| **Faces: scan scenes and images** | Finds the faces in every scene and image once, for matching and "Might also be in". Stop it and run it again to carry on. |
| **Faces: learn performers' faces** | Learns each performer's face from their profile picture and solo photos. Quick after the first time. |
| **Faces: learn more from what you've tagged** | Learns more of each performer's faces (other angles and lighting) from scenes and photos where they're alone. |
| **Faces: learn each performer's bar** | How alike a face must be for each performer, learned from your library: items where you tagged one performer and your No answers in Review. Adding a performer by itself then uses their own bar (fewer wrong ones; a right match that misses it is still suggested in Review), and performers often suggested wrongly (a face like many people's) need more to be suggested. The rest keep the Faces settings' bars. Run it after "learn more"; the nightly run can do it. |
| **Faces: find performers in scenes without any** | Finds who's in scenes without performers: adds confident matches if "add confident matches automatically" is on, else lists them in the log. |
| **Faces: find performers in images without any** | The same for images. |
| **Faces: find performers who may be the same person** | Lists performers whose faces are most alike in the log (one person under two names, or just look-alikes). Changes nothing. |
| **Faces: preview on 10 (no changes)** | Writes who the people in 10 random items without performers look like to the log. Changes nothing. |
| **Faces: preview each performer's bar (no changes)** | Writes the bars "learn each performer's bar" would set to the log. Nothing is saved. |

### AI add-on: Markers & positions

*AI markers where scenes shift, marker tags, and positions in videos*

| Task | What it does |
| --- | --- |
| **Markers: download the video model (needed first)** | Downloads Auto Seek's video model (about 100 MB, checked against its SHA-256) into Stash's config folder, so AI markers and positions work without the Auto Seek plugin. Only needed once. |
| **Markers: add AI markers to scenes without markers** | Adds markers where each scene's action starts and shifts, with pictures. Scenes that have markers aren't touched. Needs the video model (the task above); up to a minute per scene. |
| **Markers: redo AI markers with the newest method** | Replaces existing AI markers with new ones; other markers are kept. Changes you made to AI markers by hand are lost. |
| **Markers: add their tags to their scenes** | Gives each scene the tags its markers have and it doesn't (not Scene Shift, excluded tags, or tags you took off the scene). New marker tags go on the scene as you add them; this is for markers tagged before. |
| **Markers: scan scenes for positions (for Review)** | Looks at every scene with the video model and suggests the positions it sees in Review (nothing is tagged). Stop and rerun to carry on. |
| **Markers: preview AI markers on 5 scenes (no changes)** | Writes the markers 5 random scenes would get to the log. Changes nothing. |
| **Markers: preview adding their tags to scenes (no changes)** | Writes the tags each scene would get from its markers to the log. Changes nothing. |

### AI add-on: Search

*Search → By picture: which video a contact sheet or a still is from*

| Task | What it does |
| --- | --- |
| **Search: fingerprint scenes' scrubber thumbnails (for search by picture)** | Search → By picture finds which video a contact sheet or still is from by comparing it with frames of your scenes. Scenes AI markers looked at have them; this adds them for the rest, from Stash's scrubber thumbnails (Generate → Scrubber sprites). About a second per scene; done scenes are skipped. |

### AI add-on: Titles

*Titles from the AI model for scenes and images without one*

| Task | What it does |
| --- | --- |
| **Titles: title scenes without one (file name, else AI)** | Gives scenes without a title one - from the file name if it makes a good one, else from the AI. Existing titles are never changed. |
| **Titles: title images without one (file name, else AI)** | The same for images. A few seconds each, so a big library takes hours. |
| **Titles: preview on 10 (AI model, no changes)** | Writes the titles 10 random items would get to the log. Changes nothing. |

### AI add-on: Details

*Short descriptions from the AI model for scenes without any*

| Task | What it does |
| --- | --- |
| **Details: write details for scenes without any (AI model)** | Gives scenes with empty details a short description (2-4 sentences) from what's known about them - title, performers, studio, tags, markers - and a few frames. Details you or a scraper wrote are never changed. About 10 s a scene; stop and rerun to carry on. |
| **Details: preview on 10 (AI model, no changes)** | Writes the details 10 random scenes without any would get to the log. Changes nothing. |

### AI add-on: Studios & links

*Studios, performers and links from accounts and watermarks*

| Task | What it does |
| --- | --- |
| **Studios: find scenes' studios from accounts and watermarks** | Gives scenes without a studio the account they come from (OnlyFans, Fansly, Instagram...) - from links, and the watermark the AI reads. Adds matching performers. 5-15 s per scene. |
| **Studios: find images' studios from watermarks (not in galleries)** | Gives photos without a studio, outside galleries, the studio whose watermark the AI reads, and matching performers. A few seconds per photo. |
| **Studios: find images' studios from watermarks (galleries too)** | The same, including photos in galleries (these rarely have a watermark, so it mostly adds time). |
| **Links: add account and written links to scenes and images** | Puts the account links in each item's file name, title, description or links (OnlyFans, Fansly, Patreon, Instagram, TikTok profiles) and web links written in its title or description in its URLs. No AI, quick. The studios tasks add the accounts they read in watermarks too. |
| **Studios: preview on 10 scenes (no changes)** | Writes the account and studio 10 random scenes without a studio would get to the log. Changes nothing. |
| **Studios: preview on 10 images (no changes)** | Writes the studio the AI reads in 10 random photos' watermarks to the log. Changes nothing. |
| **Links: preview (no changes)** | Writes the links each scene and photo would get to the log. Changes nothing. |

### AI add-on: Pictures

*Tag and marker pictures, and images' aesthetic scores*

| Task | What it does |
| --- | --- |
| **Tag pictures: review the most typical (opens a page)** | Works out each tag's most typical picture without changing anything. Then choose tag by tag, or many at once, on the Tag pictures page - the link under this task, or the button on the Tags page. |
| **Tag pictures: pick the most typical for tags without one (by look-alikes)** | Gives tags without a picture the scene or photo that looks most like the rest of that tag - never one another tag has. |
| **Tag pictures: pick the most typical for every tag (replaces earlier picks)** | The same for every tag, replacing earlier picks too - but not pictures you've set yourself since 1.9.0. Old pictures can't be brought back - back up first, or use the review page to choose. |
| **Tag pictures: replace blurry or dark ones (Mac)** | On a Mac: swaps tag pictures Apple scores low (blurry, dark, screenshots) for clearly better ones. Pictures you've set yourself stay. |
| **Marker pictures: replace blurry, dark or empty ones (Mac)** | On a Mac: swaps marker pictures that are blurry, dark or show nobody for a better frame from the marker. |
| **Image scores: add aesthetic scores and labels (Mac)** | On a Mac: gives every photo a 0-100 aesthetic score and what's in it (beach, bedroom...) as custom fields you can filter by. New photos get them by themselves. |
| **Tag pictures: preview the most typical (no changes)** | Writes the picture each tag would get to the log. Changes nothing. |
| **Tag & marker pictures: preview replacing blurry ones (Mac, no changes)** | Writes which tag and marker pictures would be replaced, and how much better, to the log. Changes nothing. |

### AI add-on: Scene covers

*Better-looking scene covers (Apple's scores, on a Mac), and putting the old ones back*

| Task | What it does |
| --- | --- |
| **Scene covers: replace low-scoring ones (Mac)** | On a Mac: a cover Stash made that Apple scores low (blurry, dark, nobody in it) is swapped for the best of 9 frames from the video, if clearly better. Scraped, picked and organized covers are left alone (see the settings). Originals are kept. |
| **Scene covers: put back the originals** | Puts back every scene cover the task above replaced. |
| **Scene covers: preview on 10 (Mac, no changes)** | Writes each of 10 random scenes' cover score, and the better frame it would get, to the log. Changes nothing. |

### AI add-on: Screenshots

*Cut phone screenshots of posts down to the photo*

| Task | What it does |
| --- | --- |
| **Screenshots: crop to the photo** | Cuts phone screenshots of posts (Instagram, OnlyFans, Reddit...) down to the photo in them. Originals are kept in screenshot-originals. |
| **Screenshots: put back the originals** | Puts back every screenshot the crop task cut down. |
| **Screenshots: preview cropping (no changes)** | Lists the screenshots that would be cropped, and to what. Changes nothing. |

### AI add-on: Performer details

*Hair and eye colour from performers' pictures*

| Task | What it does |
| --- | --- |
| **Performer details: fill in empty hair and eye colour** | The AI fills in empty hair and eye colours from performers' pictures, where two looks at them agree. |
| **Performer details: preview on 10 (no changes)** | Writes what the AI sees for 10 performers to the log. Changes nothing. |

*Better Organizing AI Add-on 1.13.0*

---

[← Settings reference](settings-reference.md) · [Docs home](README.md) · Next: [Models, hardware and other computers →](models-and-hardware.md)
