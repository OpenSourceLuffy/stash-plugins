# Troubleshooting

[← Docs home](README.md)

**Start here:** open **AI setup & troubleshooting** (🩺 above the add-on's tasks in **Settings → Tasks**, or
`/ai-setup`). It checks everything the add-on needs and says how to fix each problem. Most **Common problems** on
that page have **Narrow it down** buttons that run what helps and show the result right there; **Copy report** gives
you something to paste when asking for help, and **Report a problem** opens a filled-in GitHub issue for you to read
and submit.

## Common problems

| Problem | Likely cause | Fix |
| --- | --- | --- |
| **"Can't reach Ollama"** | wrong address, or Ollama only listens on its own computer | setup page → **Find Ollama** tries every usual address and saves the one that answers |
| **Every task fails with "exit status 9009"** (Windows) | Stash runs the Microsoft Store's stand-in Python | set **Settings → System → Python executable path** |
| **"Can't reach the face helper"** | not running, or Stash is in Docker and the helper only listens locally | `curl http://127.0.0.1:11535/health`; run `setup.sh` again (with `--listen-all` for Docker on another machine) |
| **No look-alike tags / Review is empty** | the look-alike scan hasn't run | **Tags: scan scenes and images for look-alikes (do this first)** |
| **A tag is never suggested** | many possible reasons | [Healthy tags → Why isn't a tag suggested?](healthy-tags.md#why-isnt-a-tag-suggested) |
| **A tag keeps being suggested after No** | some tagged pictures teach it | [Healthy tags → What teaches it?](healthy-tags.md#why-isnt-a-tag-suggested) |
| **A tag I removed came back** | a job outside the add-on (Auto Tag, Identify) put it back | [Healthy tags → Tags that come back](healthy-tags.md#tags-that-come-back) |
| **Too many / too few tags added** | the accuracy aim | *Tags: how often look-alike tags should be right* (raise for fewer), then learn the bars again |
| **The AI is slow** | a big model, or no graphics card | stay on gemma3:4b; *New items: wait until night for the AI model steps* |
| **AI tags are wrong** | the AI model on its own is often wrong | *Tags: how much the AI model's picks must be backed* (raise it); use Review |
| **Downloads fail with CERTIFICATE_VERIFY_FAILED** (Mac) | python.org Python without certificates | run **Install Certificates.command** from your Python folder |
| **New items aren't done** | the night run hasn't happened yet, or the time zone is off | setup page → tonight's run; the [nightly page](automation.md) |
| **Faces suggest one performer far too often** | their profile picture looks like everyone | replace that picture ([Faces](faces.md)) |
| **Search by picture doesn't find a scene** | the scene has no kept frames | **Search: fingerprint scenes' scrubber thumbnails** |

## The database

Since 1.13 the scan records live in `better_organizing.db` ([Your data → The database](your-data.md#the-database)).
**Data: check the database** (in **Settings → Tasks**) checks everything below and writes what to do to the log; the
setup page's **Database** section shows the same.

| What you see | Why | What to do |
| --- | --- | --- |
| **"Moving your scan records into the add-on's database (45%…)"** on Review or in a task | the one-time move after updating, on a big library | nothing - it carries on by itself; **Data: move the scan records into the database now** shows its progress |
| **"Not enough disk space to move your scan records…"** | the move needs about the size of `look_items.json` + `face_items.json` free next to them | free that much space on that drive (nothing was changed), then use the add-on again |
| **"Moving your scan records … stopped: …"** | the move hit a problem it can't get past by itself - usually a damaged or cut-off JSON file (a full disk while an older version was saving it) | nothing was lost: the old files are untouched. Fix what the message names, then run **Data: move the scan records into the database now**. If a file is damaged beyond use, move it out of the folder: that scan starts over for those items |
| **"The add-on can't write to its folder"** | Stash can't write in `plugins/BetterTaggingAI` | give Stash write access to its plugins folder (in Docker: the mounted config folder) |
| **"database is locked"** in the log | a long task (a scan) was saving while another waited longer than two minutes | run it again when the scan is done; if it says so with nothing running, restart Stash |
| **"Safe saving: journal mode wal"** or `better_organizing.db-wal` next to it | something opened the database in WAL mode (not the add-on) | stop Stash, make sure no other program has the database open, start Stash again |
| **"Database is intact" fails** | the file is damaged (a crash or full disk at the wrong moment) | rename `better_organizing.db` (keep it, in case), rename the `.before-db` files back to `.json` if you still have them and let them move in again; otherwise run the scans again |
| **Gone back to 1.12 and its scans are empty** | the older version reads `look_items.json` / `face_items.json`, which were moved into the database | in 1.13 run **Data: write the records back as JSON files (before going back to 1.12)**, then install the older version |

## Where to look

- **Stash's log** (Settings → Logs): every task writes what it did; preview tasks write what they *would* do.
- **The setup page's recent errors** - the add-on's last errors from the log.
- **The task's own message** - tasks that need something missing say what and open the setup page.

## Still stuck?

Open an issue on [GitHub](https://github.com/OpenSourceLuffy/stash-plugins/issues) (the setup page's **Report a
problem** fills one in for you), or ask in the [Stash forum thread](https://discourse.stashapp.cc/t/better-organizing-ai-add-on-local-ai/21161).

---

[← Your data](your-data.md) · [Docs home](README.md)
