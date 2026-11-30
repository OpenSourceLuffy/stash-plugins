# Stash Plugins

Plugins that make [Stash](https://stashapp.cc) easier to organise and nicer to browse:

- tagging help, with or without AI;
- suggestions for what to watch next;
- submitting scenes to FansDB and StashDB;
- tidying up;
- a privacy switch;
- a fresh look.

Each plugin works on its own, so install only the ones you want. They also work with Stash's own
look, other themes and UI plugins, and on phones.

<table><tr>
<td><img src="docs/screenshots/Review_Swipe.png" width="190" alt="Review: one suggested tag at a time, Yes / Skip / No"></td>
<td><img src="docs/screenshots/Stash_Suggestions_Scene.png" width="420" alt="Suggested and More with rows under a scene"><br>
<img src="docs/screenshots/Tag_Suggestions.png" width="420" alt="Suggested tags under the Tags box while editing"></td>
<td><img src="docs/screenshots/SBS_Check_Window.png" width="190" alt="Stash-Box Submit's check window"></td>
</tr></table>

*From left: reviewing AI tag suggestions on a phone, suggestion rows under a scene, tag suggestions while
editing, and checking a scene before submitting it to FansDB. The screenshots use made-up names and
blurred or stand-in pictures.*

## The plugins

### Organising your library

| Plugin | What it does | Changes |
| --- | --- | --- |
| [Better Organizing Tools](plugins/BetterTaggingTools) | Suggests tags and titles while you edit, and tags performers, studios and galleries with their most used tags. It also arranges your whole tag hierarchy from an outline (sorted by an AI chat if you like), bulk tags, auto tags, gives tags pictures from your own library, and fills in dates, titles and studios from file names. No AI needed. | [Changelog](plugins/BetterTaggingTools/CHANGELOG.md) |
| [Better Organizing AI Add-on (local AI)](plugins/BetterTaggingAI) | Local AI, so nothing leaves your computer. It suggests tags from your own tag list, titles and body tags, finds studios from the accounts in watermarks, recognises performers by face, and tidies studios and galleries. A **Review** page lets you accept or undo each suggestion with a swipe; the slow steps can wait until night. It runs on an ordinary computer or a Mac, with no NVIDIA graphics card needed, and needs some [setup](plugins/BetterTaggingAI#setup). | [Changelog](plugins/BetterTaggingAI/CHANGELOG.md) |
| [Stash-Box Submit](plugins/StashBoxSubmit) | **Submit to FansDB / StashDB…** in a scene's ⋮ menu. It checks the scene against that site's own guidelines and links its performers, studio and tags to the site's entries first. A page lists scenes ready to submit, the performers and studios they still need, and what's waiting for votes. | [Changelog](plugins/StashBoxSubmit/CHANGELOG.md) |
| [Library Cleanup](plugins/LibraryCleanup) | Finds tags, performers and studios that nothing uses any more, and deletes them after you've seen the list. | [Changelog](plugins/LibraryCleanup/CHANGELOG.md) |

### Browsing

| Plugin | What it does | Changes |
| --- | --- | --- |
| [Stash Suggestions](plugins/StashSuggestions) | **Suggested**, **Similar photos**, **More with…** and **Similar Performers** rows under scenes, images and performers. With the AI add-on, it also uses how alike performers' faces are. | [Changelog](plugins/StashSuggestions/CHANGELOG.md) |
| [Vertical Cover Stitcher](plugins/VerticalStitcher) | Turns the covers of portrait (vertical) videos into proper 16:9 covers by putting several frames side by side. | [Changelog](plugins/VerticalStitcher/CHANGELOG.md) |
| [Privacy Blur](plugins/PrivacyBlur) | One switch, or Shift+Alt+B, blurs every picture and video, and can also hide names and titles. Or it swaps pictures for drawn landscapes. Good for screenshots, or browsing with people around. | [Changelog](plugins/PrivacyBlur/CHANGELOG.md) |

### The look

| Plugin | What it does | Changes |
| --- | --- | --- |
| [Modern UI](plugins/ModernUI) | An optional new look for Stash. It has an app-like phone layout, light and dark modes, picture-first cards (tags included), quick filters for your saved filters, and an A–Z tag index. | [Changelog](plugins/ModernUI/CHANGELOG.md) |

## Works with your look

None of the plugins need Modern UI. They follow whichever look you use:

- **Stash's own look, light or dark.** The plugins build their buttons, cards, tabs and windows
  from Stash's own parts. A theme or UI plugin that restyles Stash restyles them too, and their colours
  are taken from the theme's own text, green and red.
- **Other themes and UI plugins.** They're tested with the community themes from
  [stashapp/CommunityScripts](https://github.com/stashapp/CommunityScripts) (Plex, Night, Neon Dark,
  Pulsar and others) and with the **Refract** theme. Where a theme lays pages out its own way, the
  plugins adapt. For example, under Refract's side-by-side scene page, Stash Suggestions moves into a
  **Suggested** tab instead of squeezing the video.
- **Phones.** Pages and windows are made to fit a phone screen, buttons are labelled rather than
  icon-only, and swiping and scrolling use the phone's own scrolling.
- **Modern UI** is one more choice. The plugins pick up its light and dark modes, but nothing depends
  on it.

## Made to be easy to use

The plugins share a few principles:

- **Nothing changes without you.**
  - Suggestions wait for a Yes.
  - Bigger jobs have a **preview (no changes)** version first.
  - Anything that changes many things at once asks first, and the big ones can be undone: Review's
    answers, tag arrangements and cover changes.
- **Private by default.** The AI add-on runs entirely on your own computer. Stash-Box Submit only
  talks to the sites you've set up in Stash, and only sends something when you press the button.
- **Clear messages.** When something can't run yet, it says what to do first ("run the look-alike
  scan first", "add some markers first") rather than an error code. The AI add-on has a setup page
  that checks everything and offers fixes.
- **Built for big libraries.** Long jobs run in the background with a progress bar, and lookups go in
  batches. Saved answers are reused, so pages open quickly and slow sites aren't asked too often.
- **Runs where Stash runs:** Docker, a Mac, Windows or Linux. Most plugins need only Python's
  standard library.
- **Better together, fine alone.** Each plugin works by itself. Some pick up extras from each other,
  such as Stash Suggestions using the AI add-on's faces, or the AI add-on building on Better
  Organizing Tools.

## Installing

1. In Stash, go to **Settings → Plugins → Available Plugins** and click **Add Source**.
2. Enter:
   - **Name:** anything you like, e.g. `My Plugins`
   - **Source URL:** `https://OpenSourceLuffy.github.io/stash-plugins/main/index.yml`
3. Open the new source, tick the plugins you want and click **Install**.
4. Reload the page (or click **Reload plugins** under Settings → Plugins).

Installed this way, the plugins tell you when there's an update. Stash shows what's new, with **Yes,
install**, **Later** and **Don't show again**. Updates also show under **Settings → Plugins**, and
each plugin's changelog (linked above) lists what changed.

The **Better Organizing AI Add-on** also needs a local AI model and a small helper program installed
on your computer. Its README walks through the [setup](plugins/BetterTaggingAI#setup) and explains
[which models it uses and why](plugins/BetterTaggingAI#which-models-and-why).

## For maintainers

Plugins live in [`plugins/`](plugins), one folder per plugin. The plugin's ID is the name of its `.yml` file.

Every push to `main` that changes something under `plugins/` runs the
[deploy workflow](.github/workflows/deploy.yml). The workflow:

1. checks every plugin's `.yml`;
2. runs [`build_site.sh`](build_site.sh) to zip each plugin and write `index.yml`;
3. checks that the built `index.yml` can be read;
4. publishes it to GitHub Pages.

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

To release an update:

1. Change the plugin's files.
2. Bump `version:` in its `.yml`. A published version never changes, so Stash only offers changes that
   come with a new version.
3. Add an entry at the top of its `CHANGELOG.md`.
4. Push.

Better Organizing Tools and the AI add-on ship the same `btt_core.py`. Keep the two copies identical,
and bump both plugins when it changes.

To check the build locally (on Linux; macOS lacks `sha256sum` and GNU `realpath`):

```sh
./build_site.sh _site/main
cat _site/main/index.yml
```

## License

The plugins are released under the [MIT License](LICENSE).
`build_site.sh` comes from Stash's
[plugin repository template](https://github.com/stashapp/plugins-repo-template)
and stays under its original AGPL-3.0 license.
