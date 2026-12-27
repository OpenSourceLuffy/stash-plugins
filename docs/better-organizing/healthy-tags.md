# Healthy tags

[← Docs home](README.md)

**Healthy tags** (the 🏷 link above the add-on's tasks in **Settings → Tasks**, the button on the setup page, or
`/ai-tag-health`) checks your library for what makes tag suggestions worse, and says what to do about each - with
a button for the setting, task or Review tab that helps. Its Text Semantics section also shows how your caption data
and feedback are shaping semantic tag suggestions. Nothing changes until you press one.

### The fix buttons

A long list shows its first 5 rows; **Show all** opens the rest. Reviews (**Review them**, **What teaches it?**, **What teaches them?**) open on a page of their own; **← Healthy tags** comes back. Each row shows the fix most people want as a button, with the other choices under **More ▾**. Doing one shows a
bar at the bottom with **Undo**; nothing asks first except merging tags, which Stash can't undo. When a finding has
3 or more rows with the same fix, tick boxes appear: **Tick all**, choose the fix, **Apply to N**, and one Undo takes
the whole batch back. The same tag with the same cause on several items is one row ("Original on image 1, image 2,
image 3").

| Where | Buttons |
| --- | --- |
| A tag learned mostly from one gallery | **Don't learn from this gallery** (tags it with your first *skip* tag, or a new *Skip learning* tag added to the setting), **Take it off this gallery** (the gallery and its pictures) |
| A tag that came back / is on an item you said No to | **Take it off** (that item), and per cause: **Take it off the gallery / studio / markers**, **Keep markers' tags on the markers**, **Auto Tag: ignore this tag**, **Identify: don't add tags** |
| What teaches it? | **Take it off** under each picture, **Don't learn from this gallery** |
| Tags that cast too wide a net | **Suggest its child tags instead** / **Only when very sure (85%+)** / **Only when its performer has it** / **Only when its gallery has it** / **Don't learn from it** (tick several and apply at once), **What teaches it?**, **Review its suggestions** |
| How strict tag suggestions are | **Make it stricter** / **Make it looser** / **Learn the bars again now** (each with Undo) |
| Drawn or animated tags | **Skip for faces**, **Skip for look-alike tags** (tick several and apply at once) |
| Tags that look like the same tag | **Merge into …** (the most used one; it asks first, and there's no Undo) |
| Nightly jobs | **Identify: don't add tags**, **Identify: don't mark organized**, and taking a job out of the nightly list or moving it (e.g. **Stop copying gallery tags onto pictures**) |

A tag you take off this way stays off: the add-on's jobs leave it alone. Press **↻ Check again** to see the list
updated.

![Healthy tags](images/healthy_tags.png)

## What it checks

| Check | Why it matters | What helps |
| --- | --- | --- |
| **Performers suggested for faces that aren't them** | many No answers in Review → Faces, faces learned from drawings or pictures they're no longer on, or a profile picture that looks like many people | **Forget N bad faces** (those from drawings or pictures they're no longer on), **What teaches them?** (every face they're matched by, with its picture and **Forget this face**), **Change their profile picture**, **Review their suggestions**, **Forget all their learned faces**, **Stop learning faces for them** (only their profile picture counts from then on: learned and accepted faces are forgotten and never learned again; **Learn faces for them again** undoes it). In "What teaches them?", each face has **Stop learning this face** (or **Forget for now**) |
| **Tags that cast too wide a net** (e.g. BDSM, Outdoor) | suggested for a lot of things that aren't them (wrong suggestions above their bar, No answers) | an umbrella tag (most of its items also have a child tag) → **Suggest its child tags instead**; any other → **Only when very sure (85%+)**; also **Only when its performer has it**, **Only when its gallery has it**, **Don't learn from it (ignore it)**, **What teaches it?** and **Review its suggestions** |
| **How strict tag suggestions are** | shows how often suggestions that clear their bar are right on your library, and the No answers not learned yet | **Too many wrong: make it stricter** / **Missing tags: make it looser** (10 points at a time; each relearns the bars), **Learn the bars again now** |
| **Tags with a rule on items that don't fit it** | a rule (*only when its performer / gallery has it*, *child tags instead*) decides what's added from now on; what was tagged before stays | **Review them**: who the rule depends on (the performers or galleries with the tag, each with **Take it off**, or under More **Take it off them and all their items**) and the items that break it - **Take it off** or **It's right** one at a time, **Take it off all that don't fit** (every one, not just those shown), or the ones shown at once |
| **Galleries that make real pictures count as drawings** | a gallery with a *skip* tag (Comics, Animated…) whose pictures mostly look like photos (judged from each picture's look) | **Take the tag off the gallery** (its pictures then count one by one), **Open the gallery**, **It's right - the whole set is drawn** |
| **Top tags is working against your tags** | skip tags Top tags gave galleries that look like photos; "who" tags (Celeb...) it gave performers | **Take them off the galleries**, **Take those tags off the performers** (both with Undo; Top tags won't add them again) |
| **Tags for drawn or animated items not skipped everywhere** (Comics, Animated, Manga…) | drawn faces get matched to real performers and teach their faces; drawings teach look-alike tags | **Skip for faces** / **Skip for look-alike tags** (adds the tag to *Faces: skip items with these tags* / *Tags: skip items with these tags*) |
| **Tags that learn mostly from one gallery** | the look-alikes learn that set's look (room, person, drawing style), not the tag | tag examples from elsewhere; skip sets like comics |
| **Tags you said No to that are on the item anyway** | something else added them | shown with the likely source and its fix |
| **Tags that came back** after you took them off | a job keeps putting them back | the job is named, with how to stop it |
| **Tags with fewer than 5 examples** | almost never suggested | **Find more** pictures for them |
| **Tags on most of the library** | suggested nearly everywhere | take them off where they don't fit, or ignore them |
| **Tags below the AI model's cut-off** | the AI model never picks them | let it choose from more tags |
| **Tags that look like the same tag** | they split the examples | merge them (Review → Tags → Similar) |
| **Tags you keep removing** | they've stopped being added | they come back once you use them more yourself |
| **Tags you often say No to** | some wrongly tagged pictures teach them | **What teaches it?** |
| **Tags that belong to performers or studios** | e.g. Celeb - only right for certain people | add them to *only suggest these when a performer, gallery or studio has it* |
| **Organized items with the add-on's tags** | organized means "checked", so its guesses teach | Review → Tags → Check |
| **The bars were learned with other weights** | after changing a weight | learn the bars again |
| **Items with no tags / no fingerprint** | they teach nothing / get nothing | the tagging and scan tasks |

### Text Semantics: tune caption tagging

The Text Semantics section shows the selected matching method and how well it ranks held-out examples from your
library. A tag learns from the eligible captions on images carrying it. Explicit **No** answers lower its score for
similar captions; the penalty is cautious when there are only a few No examples. The current holdout comparison
appears when enough tags have both assigned examples and explicit No answers. It measures ranking for those tags,
not the share of every suggestion that is correct.

To improve semantic tags:

- Use **Review caption tag suggestions** to keep correct matches with **Yes** and reject incorrect ones with **No**.
  Unassigned tags are unknown; they are not treated as mistakes.
- Add the right tags to more images and make sure their captions have been extracted. The summary shows how many
  captions pass the current minimum length and how many tag profiles have six or more positive examples.
- Use **Choose eligible tags** to include or exclude tags from semantic suggestions.
- Use **Adjust matching settings** to lower the Medium threshold for more suggestions or raise it for fewer. A lower
  minimum caption length can use shorter text, though short captions may give weaker matches.
- For captions in several languages, you can enable translation when your Ollama model is set up. Choose whether
  examples tagged with a child tag should also teach its parent tag.
- After changing captions, tags, eligibility or settings, run **Refresh suggestions**. **Extract image text**
  extracts captions first when needed.

The **Technical report** is folded away; it contains per-tag holdout results, possible extra tags to inspect, and the
full diagnostic data. Possible extra tags are review ideas only. They do not count as false positives until you answer
**No**.

## Tags that come back

The add-on notices tags you take off - when you open this page, and at the start and end of the nightly jobs - and
none of its jobs (or Tools') puts them back on that item. If something else does, it shows here with the nightly job
that ran just before it came back, or the likely source:

| Source | Fix |
| --- | --- |
| The item's **gallery** has the tag ("Gallery images: add the gallery's tags…") | take it off the gallery, or leave it - that job won't put it back now |
| Its **studio** has it ("Top tags: tag studios' items…") | the same |
| One of its **markers** has it | take it off the marker, or turn on *Markers: don't add a marker's tags to its scene* |
| Its **file name or folder** has the tag's name (Auto Tag) | tick **Ignore Auto Tag** on the tag, or rename the file |
| It's linked to a **stash-box** (Identify) | set Identify's Tags option to Ignore |

## Jobs that keep performers healthy

The face and performer jobs, each with **Run**: find faces in new items, learn new or changed performers (after you
change a profile picture), learn more faces from what you've tagged (and forget faces from items you took them off or
drawings), find performers in images / scenes without any, find performers who may be the same person, Better
Organizing Tools' **Top tags: tag performers with their top tags** (when Tools is installed), and a 10-item preview.
Below them, the same for tags. The job sections (these two and the nightly jobs) are drop-downs: tap one to open it.

## Nightly jobs that add tags

Your nightly list is checked for jobs that put tags on items: whether each leaves alone tags you took off, and
combinations that copy, spread or teach wrong tags:

- **Identify** with Tags set to merge puts scraped tags back every night.
- **Identify's "Set organized"** marks scenes organized - so the add-on's guesses on them are learned as checked.
- **Auto Tag** puts back any tag whose name is in the file's path.
- **Top tags for studios + a studio's tags on its items** spread a tag from some of a studio's items to all.
- **Look-alike tagging before the look-alike scan** skips new items until the next night.
- **Two AI-model tagging jobs** do the same work twice.

![Nightly jobs that add tags](images/healthy_tags_jobs.png)

## Why isn't a tag suggested?

Type a tag's name and it lists every reason: ignored, a gallery-name tag, a body or pose tag (they come from their
own tasks), too few of your own examples, most of its pictures skipped or from one gallery, stopped because you kept
removing it, or outside the AI model's list - each with a fix.

![Why isn't a tag suggested](images/healthy_tags_why.png)

**What teaches it?** (for a tag you keep saying No to) looks at the items you said No to and shows the tagged
pictures that were most often among their closest look-alikes - the ones that made it suggest the tag. If one of
them doesn't really show the tag, take it off; if they're all one kind (drawn, one set), skip that kind.
**✨ Find more pictures** opens [Find more](search.md#find-more-pictures-for-a-tag) for the tag.

<details>
<summary><b>Technical details</b></summary>

- **One gallery:** a tag on 30+ taught items where one gallery holds 50%+ of them.
- **Few examples:** fewer than 5 taught items (your own tags, organized items' add-on tags, not skipped).
- **Broad:** on 35%+ of taught items.
- **Same tag:** names equal ignoring case, spaces, punctuation and a plural "s" (gallery-name tags left out).
- **Belong to performers or studios:** on 20+ items, 3+ performers/studios carry it, and 90%+ of its items have one
  of them.
- **Tag watch:** `tag_watch.json` keeps a snapshot of every item's tags. A tag missing since the last snapshot taken
  while nothing ran counts as taken off by you; the nightly runner compares snapshots after each job, so a tag that
  reappears is pinned on that job. Off on libraries over 300,000 tagged items.
- **What teaches it:** the items you said No to and the taught items are compared in the face helper; teachers are
  the taught items with the tag among each No item's 20 closest, counted.

</details>

---

[← Review](review.md) · [Docs home](README.md) · Next: [Faces and performers →](faces.md)
