# Settings reference

Every setting of both plugins, in the groups you see under **Settings → Plugins**. Generated from the
plugins themselves, so it always matches the version it was made with. For what the settings mean
together, see [How tagging works](how-tagging-works.md) and the other guides.

## Better Organizing Tools

### Tools: Top tags

| Setting | Kind | What it does |
| --- | --- | --- |
| **Top tags: how many per performer, studio or gallery** | number | How many of their most used tags performers, studios and galleries get. Default 10. |
| **Top tags: minimum uses** | number | A tag must be on at least this many of their items to count. Default 3. |
| **Top tags: don't count images** | on / off | Count only scenes and galleries for performers and studios (when big image sets drown out the rest). |
| **Tags: never add or suggest these** | text | Comma-separated tags neither plugin ever adds or suggests: not as top tags, and not by the AI add-on either (AI tags, look-alike and body tags, Review, marker tags, studio tags, titles). E.g. Organized, To Review. |
| **Top tags: don't update performers' tags when you edit items** | on / off | When you change tags on scenes, images or galleries, their performers' top tags are updated (and studios' and galleries', if those two settings are on). On: they aren't - the Top tags tasks still work. |
| **Top tags: refresh studios' on edit** | on / off | Also refresh a studio's top tags when its items change. |
| **Top tags: refresh galleries' on edit** | on / off | Also refresh a gallery's top tags when its images change. |

### Tools: New items

| Setting | Kind | What it does |
| --- | --- | --- |
| **New items: fill in titles from file names** | on / off | Give new scenes, images and galleries a title from the file name as a scan adds them. |
| **New items: fill in dates from file names** | on / off | Give new scenes, images and galleries the date in their file name as a scan adds them. |
| **New items: auto tag new performers, studios and tags** | on / off | Run Stash's Auto Tag for each new performer, studio or tag, so files named after it get it straight away. |
| **New items: tag gallery images with the gallery's name** | on / off | Tag gallery images with a tag named after the gallery, for new and renamed galleries and new images. |
| **New items: parent tag for gallery-name tags** | text | Optional: put new gallery-name tags under this tag (e.g. Galleries). |

### Tools: Titles

| Setting | Kind | What it does |
| --- | --- | --- |
| **Titles: keep performer and studio names** | on / off | Keep performer and studio names in titles from file names (they're left out by default). |
| **Titles: don't title images after their gallery** | on / off | Leave images whose file name makes no title without one, instead of naming them after their gallery (e.g. "Beach Trip #12"). |

### Tools: Tags

| Setting | Kind | What it does |
| --- | --- | --- |
| **Tags: give tags a picture automatically** | on / off | When a tag without a picture is used, give it one from your library. |
| **Tags: capitalise new tags automatically** | on / off | Capitalise new tags' names as they're created. |
| **Tags: suggestions to show when editing** | number | The most tag suggestions shown under a tag box while editing. Default 15. |

### Tools: Naming

| Setting | Kind | What it does |
| --- | --- | --- |
| **Naming: performers** | text | One of: Title Case, Capitalise Every Word, Sentence case - or empty for off. "Capitalise Every Word" keeps particles like de and van as written (Lena de Vries). |
| **Naming: studios** | text | One of: Title Case, Capitalise Every Word, Sentence case - or empty for off. Accounts (studios under OnlyFans, Fansly...) keep their handle. |
| **Naming: galleries** | text | One of: Title Case, Capitalise Every Word, Sentence case - or empty for off. |
| **Naming: scene and image titles** | text | One of: Title Case, Capitalise Every Word, Sentence case - or empty for off. Title Case also lowers small words in the middle (Relaxing By The Pool -> Relaxing by the Pool). Titles the plugins set follow it too. |
| **Naming: apply to new performers, studios and galleries** | on / off | Rename new ones to their style as soon as they're created. |
| **Naming: special spellings (tags too)** | text | Comma-separated words always written exactly like this when capitalising tags and in the naming styles, e.g. CNN, POV, iPhone. |

### Tools: other settings

Kept by the add-on's own pages (e.g. the nightly jobs page) - easier to change there.

| Setting | Kind | What it does |
| --- | --- | --- |
| **Auto tag: performers named in descriptions** | on / off | "Auto tag this" and "Auto tag selected" (and the AI add-on's file-name step) also add performers named in the item's description, matched the same way as in file names. Studios still come only from the file path. Stash's own Auto Tag task isn't changed. |
| **Auto tag: tags named in descriptions too** | on / off | With the setting above: tags named in the description as well. Descriptions are sentences, so everyday words that are also tag names ("Good", "Home", "Pink") get added too - use Tags' "Ignore Auto Tag" on those. |
| **Naming: account studios with their platform** | on / off | Off: an account's studio is its name, under the platform's studio (OnlyFans > name). On: the name with the platform after it (OnlyFans > name (OnlyFans)) - as FansDB names them. For studios made from now on (watermarks, links, downloads); "Naming: rename account studios..." renames the ones you have. Either way they're matched by both. |

*Better Organizing Tools 2.7.0*

## Better Organizing AI Add-on

### AI add-on: Setup

| Setting | Kind | What it does |
| --- | --- | --- |
| **Setup: AI endpoint address** | text | AI endpoint base URL, with or without `/v1`. For Ollama, empty finds it by itself (host.docker.internal:11434 with Stash in Docker, else 127.0.0.1:11434). |
| **Setup: AI model name** | text | Vision-capable model name. Ollama defaults to gemma3:4b; for an OpenAI-compatible endpoint, use the name reported by its `/v1/models` API. |
| **Setup: use an OpenAI-compatible endpoint (no Ollama)** | on / off | Off uses Ollama's `/api` routes. On uses OpenAI `/v1/models` and `/v1/chat/completions`, including `image_url` vision messages and JSON object responses. |
| **Setup: API key for the endpoint (if it needs one)** | text | Optional Bearer token for the OpenAI-compatible endpoint. Leave empty for a local endpoint that does not require authentication. |
| **Setup: face helper address** | text | Where the face helper runs. Empty: found by itself (host.docker.internal:11535 with Stash in Docker, else 127.0.0.1:11535). |
| **Setup: hide the welcome and tour** | on / off | Hide the welcome and tour. The tour is also on the setup page. |

### AI add-on: Top bar

| Setting | Kind | What it does |
| --- | --- | --- |
| **Top bar: hide Review** | on / off | Take the Review button out of Stash's top bar (and Modern UI's More panel). The page still works: open it at /review (the tour's 'Open it' links go there too). |
| **Top bar: hide Search** | on / off | Take the Search button (search by description) out of Stash's top bar (and Modern UI's More panel). The page still works at /ai-search. |

### AI add-on: New items

| Setting | Kind | What it does |
| --- | --- | --- |
| **New items: AI tags** | on / off | The AI model tags scenes and images as a scan adds them. The setting below does this too, plus titles and studios. |
| **New items: AI tags, titles and scene studios** | on / off | As a scan adds items, the AI tags them, gives them a title (which kinds: 'New items: AI titles for...') and finds a scene's studio from the accounts and watermarks it shows. Includes the setting above. |
| **New items: AI titles for scenes, images or both** | text | Which new items get an AI title: scenes, images, or both (empty). (The title tasks are already one for scenes and one for images.) |
| **New items: AI details for scenes** | on / off | As a scan adds scenes, the AI writes their details (a short description) - after their title, when they get one. With 'wait until night', at night. |
| **New items: read watermarks on new images (AI model)** | on / off | As a scan adds photos without a studio, the AI reads their watermark for the studio and performers. |
| **New items: wait until night for the AI model steps** | on / off | After a scan, do only the quick steps (about a second each) and save the AI model's steps for the night, so scans finish quickly. |

### AI add-on: Tags

| Setting | Kind | What it does |
| --- | --- | --- |
| **Tags: scenes, images or both (AI model)** | text | Scenes, images, or both (empty) - for the AI tagging tasks, new items and the nightly run. |
| **Tags: how many of your tags the AI model chooses from** | number | The AI picks from this many of your most used tags. Default 250. |
| **Tags: most tags the AI model adds to one item** | number | The most tags the AI adds to one item. Default 6. |
| **Tags: skip items with more tags than (AI model)** | number | Items with more tags than this skip the AI (body tags still run). Default 5; 0 never skips. |
| **Tags: include organized scenes and images** | on / off | Also add AI tags, look-alike tags and body tags to items marked as organized (skipped by default). Titles aren't affected: an organized item with no title still gets one. |
| **Tags: don't auto tag from file names first** | on / off | Don't first add the performers, studio and tags named in the file path. |
| **Tags: look-alike suggestions on the edit page from (%)** | number | On the edit page, show a look-alike tag when at least this share of the most alike items have it. Default 20. The tasks only add a tag at 50% or more - this doesn't change that. |
| **Tags: how often look-alike tags should be right (%)** | number | What "Tags: learn each tag's bar" aims at: each tag gets the lowest bar where its look-alike suggestions were right this often. Higher: fewer, surer tags. Default 60. |
| **Tags: skip items with these tags** | text | Tag names, separated by commas (e.g. Comics, Drawn). Scenes and images with one of these tags or a child tag, and the images in galleries that have one, are left out of look-alike tags: they aren't learned from, aren't given look-alike suggestions or Check flags, and don't count towards the most used tags the AI model chooses from. Their own tags stay as they are. |
| **Tags: child tags don't teach their parent tags** | on / off | Off (the default): a picture with a child tag (e.g. Standing Blowjob) also counts as an example of its parent tags (Blowjob), and a parent isn't suggested where a child tag already says it. On: each tag learns only from its own pictures. |
| **Tags: don't use performers, galleries and tags that go together** | on / off | Off (the default): a tag suggestion counts how many of the item's performer's other items have it, how many of its gallery's pictures do, and how often it goes with the item's other tags - not just the look (tested: 45% -> 75% of your tags found at the same accuracy). On: the look alone. |
| **Tags: how much the AI model's picks must be backed (%)** | number | An AI model pick is only added if the look-alikes, performer, gallery and tags that go together give it at least this much. Default 30 (tested: from 15 to 30 kept every right pick and dropped a quarter of the wrong ones). Lower: more of the AI's own ideas; higher: fewer, surer. |
| **Tags: weight of the look-alikes (%)** | number | How much the closest look-alikes count in a tag suggestion. 100 = as tested (the best mix on a real library); 0 leaves them out. After changing a weight, run "Tags: learn each tag's bar" (and "Tags: test the weights" to see the effect). |
| **Tags: weight of the performer's other items (%)** | number | How much it counts that the item's performer's other items have the tag. 100 = as tested; 0 leaves it out. |
| **Tags: weight of the gallery's other pictures (%)** | number | How much it counts that the item's gallery's other pictures have the tag. 100 = as tested; 0 leaves it out. |
| **Tags: weight of tags that go together (%)** | number | How much it counts that the tag usually goes with tags the item already has (Bondage -> BDSM). 100 = as tested; 0 leaves it out. |
| **Tags: weight of the studio's other items (%)** | number | How much it counts that the item's studio's other items have the tag. 0 by default: on a real library it added nothing once the performer and gallery were counted. Run "Tags: test the weights" to see it on yours. |
| **Tags: performer and together need this much from the look-alikes (%)** | number | The performer's other items and the tags that go together only count when the look-alikes give the tag at least this much - so a performer's usual tags aren't put on everything they're in. Empty: 10 (tested on 4,000 items: such picks went from 41% and 29% right to 96%, finding 1-3 points fewer of your tags). 0 turns it off. Run "Tags: learn each tag's bar" after changing it. |
| **Tags: don't suggest these themselves - their child tags say it** | text | Umbrella tags, separated by commas (e.g. BDSM, Oral Sex). They're never suggested or added by the add-on (look-alikes, the AI model, body tags, Review); their child tags still are. They stay on items, and Stash finds them with their child tags when you filter "with sub-tags". Healthy tags suggests ones that cast too wide a net. |
| **Tags: only suggest these when very sure (85%+)** | text | Tag names, separated by commas (e.g. Outdoor, Asian). Suggested and added only when the look-alikes are at least 85% sure, whatever the tag's own bar - for tags that cast too wide a net. |
| **Tags: only suggest these when the item's performer has it** | text | Tag names, separated by commas. Suggested or added only for items whose performer has the tag themselves - e.g. a tag about who someone is. (The setting "only suggest these when a performer, gallery or studio has it" does the same with a choice of whose tag counts for all its tags; this is per tag.) |
| **Tags: only suggest these when the item's gallery has it** | text | Tag names, separated by commas. Suggested or added only for pictures whose gallery has the tag - e.g. a tag for a whole set (a theme, a place) that shouldn't spread to look-alikes elsewhere. |
| **Tags: only suggest these when a performer, gallery or studio has it** | text | Tag names, separated by commas (e.g. Celeb). These are only suggested or added for items whose performer, gallery or studio has that tag itself (which of them count: the next setting) - put Celeb on your celebrity performers, and only their scenes and photos get it. |
| **Tags: for the setting above, count the tag on the item's** | text | performer, gallery, studio - any of them, separated by commas (e.g. performer, studio). Empty: all three. Leave galleries out when some galleries tagged Celeb are mixed collections: every picture in such a gallery would pass. |
| **Review: order of tag suggestions** | text | Which Review → Tags → Suggested shows first: best (the surest, mixed - the default), most (the tags suggested for the most items first), untagged (items with no or fewest tags first), or few (tags on the fewest items first). Also on the Suggested tab itself. |
| **Review: most pictures Batch view shows at once** | number | Batch view shows one tag's (or performer's) suggestions together; when there are more than this, it shows this many, then the next ones after you answer. Empty: 50 (5 to 400). |
| **Tags: synonyms** | text | Words that mean the same, for Review → Tags → Similar. Separate with ; - "Oral = Blowjob" (the same), "Blowjob < Oral" (under it). Common ones are built in. |

### AI add-on: Faces

| Setting | Kind | What it does |
| --- | --- | --- |
| **Faces: add confident matches automatically** | on / off | New items, and the 'Faces: find performers...' tasks, get the performers they're confident about. Off: they're only suggested (in Review, or in the log for the tasks). |
| **Faces: only favourite performers** | on / off | Review → Faces and the face tasks only suggest or add your favourite performers. Faces are still compared with everyone, so a look-alike isn't mistaken for a favourite. |
| **Faces: only performers in at least this many scenes and images** | number | Review → Faces and the face tasks only suggest or add performers with at least this many scenes and images together (e.g. 5). Empty or 0: everyone. |
| **Faces: skip items with these tags** | text | Tag names, separated by commas (e.g. CG, Drawn). Scenes and images with one of these tags or a child tag, and the images in galleries that have one, are left out of face matching, Might also be in and Review. Remove the tag to bring them back. |
| **Faces: likeness needed to add automatically (%)** | number | How alike a face must be to be added without asking. Default 50; higher is stricter. |
| **Faces: likeness needed to suggest (%)** | number | How alike a face must be to be suggested. Default 36. |
| **Faces: suggest performers from look-alike pictures when they agree at least (%)** | number | For pictures with no face, or one too blurry, small or covered to match: Review → Faces suggests the performer most of its closest look-alike pictures have (its own gallery left out). Default 70 (tested: about half of no-face pictures named, 97% right); higher is stricter, 0 turns it off. Only suggested, never added by itself. |
| **Faces: look-alike pictures count as agreeing (or pointing elsewhere) at (%)** | number | How strongly a picture's look-alikes must lean to one performer to back a face match or contradict it. Default 50; 0 stops using them for face matches. |
| **Faces: when the look-alikes agree, add by itself from this likeness (%)** | number | A face match its look-alike pictures agree with is added from this likeness (tested: every one of 1,700 right at 36). Default 36; 0 keeps the usual bar. |
| **Faces: add by itself even when the look-alikes point to someone else** | on / off | Off (default): a face match whose look-alike pictures are mostly someone else is left for Review instead (tested: those were right 72% of the time, and nearly all No answers were these). |

### AI add-on: Markers & poses

| Setting | Kind | What it does |
| --- | --- | --- |
| **Markers: tag for AI markers** | text | The tag AI markers get. Default Scene Shift (made if you don't have it). |
| **Markers: no marker at the very start** | on / off | On: AI markers don't add one at 0:00 (it only marks where the video begins). Markers already added stay - the task "Markers: redo AI markers with the newest method" redoes them. |
| **Markers: don't add a marker's tags to its scene** | on / off | Off: a tag you give a marker that its scene doesn't have is added to the scene too. |
| **Poses: pose tags to suggest** | text | Pose tags to suggest, comma-separated - only ones you have, with 3 or more photos each. Default: Face Down Ass Up, All Fours, Frog Pose, Kneeling, Squatting, Spread Legs, Legs Up, Bent Over, Lying on Stomach. |

### AI add-on: Scene covers

| Setting | Kind | What it does |
| --- | --- | --- |
| **Scene covers: also replace scraped or uploaded covers** | on / off | Off: the covers task leaves covers from Identify, a scraper or an upload alone (scenes linked to StashDB / ThePornDB, or a cover that isn't a frame of the video). |
| **Scene covers: also replace covers you picked from the video** | on / off | Off: a cover you chose in Stash's player (a frame of the video other than Stash's own) is left alone. |
| **Scene covers: also replace organized scenes' covers** | on / off | Off: scenes marked organized keep their cover. |

### AI add-on: other settings

Kept by the add-on's own pages (e.g. the nightly jobs page) - easier to change there.

| Setting | Kind | What it does |
| --- | --- | --- |
| **Schedules: night time** | text | Set on the Nightly & after-scan jobs page (/ai-nightly). HH:MM, default 03:00. |
| **Schedules: time zone** | text | Set on the Nightly & after-scan jobs page (/ai-nightly). E.g. America/New_York. |
| **Schedules: nightly jobs (set on the jobs page)** | text | Set on the Nightly & after-scan jobs page (/ai-nightly). |
| **Schedules: after-scan jobs (set on the jobs page)** | text | Set on the Nightly & after-scan jobs page (/ai-nightly). |

*Better Organizing AI Add-on 1.13.0*

---

[← Tools: galleries and studios](tools-galleries-and-studios.md) · [Docs home](README.md) · Next: [Tasks reference →](tasks-reference.md)
