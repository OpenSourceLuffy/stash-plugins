# Getting started

[← Docs home](README.md)

This gets both plugins installed and the AI add-on working. Tools needs nothing extra; the AI add-on needs two
small programs on your computer (or one Stash can reach). Each part is optional: anything that needs a missing
part says so and does nothing.

## 1. Install the plugins

In Stash: **Settings → Plugins → Available Plugins → Add Source**, with the source URL from the
[main README](../../README.md). Install **Better Organizing Tools** and **Better Organizing AI Add-on**. If you
install only the AI add-on, its welcome offers an **Install it** button for Tools.

## 2. What the AI add-on needs

```mermaid
flowchart LR
    S[Stash<br/>with the AI add-on] -- "port 11434" --> O[Ollama<br/>+ gemma3:4b]
    S -- "port 11535" --> F[Face helper<br/>faces · looks · body · text]
    style O fill:#2b4a6b,color:#fff
    style F fill:#2b4a6b,color:#fff
```

| Part | Needed for | Size |
| --- | --- | --- |
| **Ollama** with the model **gemma3:4b** | Anything marked "(AI model)": AI tags, titles, details, reading watermarks, Ask AI | 3.3 GB |
| **The face helper** | Faces, look-alike tags, body tags, search, markers' pictures, Healthy tags | about 650 MB |

### Ollama and the model

1. Install [Ollama](https://ollama.com): on a Mac `brew install ollama` then `brew services start ollama`; on
   Linux `curl -fsSL https://ollama.com/install.sh | sh`; on Windows, the installer from ollama.com.
2. Download the model: `ollama pull gemma3:4b`. Check it with `curl http://localhost:11434/api/tags`.
3. Set **Setup: AI server address** if needed:

   | Stash runs… | Address |
   | --- | --- |
   | in Docker Desktop (Mac / Windows), same computer | `http://host.docker.internal:11434` (the default) |
   | installed directly | `http://localhost:11434` (found by itself from 1.7.1) |
   | in Docker on Linux | run the container with `network_mode: host`, then `http://127.0.0.1:11434` |
   | on another computer | see [Models, hardware and other computers](models-and-hardware.md#ollama-or-the-face-helper-on-another-computer) |

#### Or LM Studio (any OpenAI-compatible server)

Instead of Ollama you can use [LM Studio](https://lmstudio.ai), or another server with an OpenAI-compatible API
(llama.cpp's `llama-server`, vLLM):

1. In LM Studio, download a **vision** model (one marked as seeing pictures, e.g. Gemma 3 or Gemma 4) and load it.
2. Start the server: Developer tab → *Start server* (or `lms server start`). If Stash runs in Docker or on another
   computer, turn on **Serve on Local Network** in the server's settings and let its port through the firewall.
3. Set **Setup: AI server address** to it, e.g. `http://192.168.1.20:1234`. On port 1234, or with an address ending in
   `/v1`, it's recognised by itself; on any other port also set **Setup: AI server type** to `openai`.
4. Leave **Setup: AI model** empty to use the vision model LM Studio has loaded, or set it to the model's id as
   `lms ls` / the Developer tab shows it. With *Require API key* on, put the key in **Setup: AI server API key**.

The setup page's checks, *List the installed models* and *Find Ollama* work for LM Studio too.

### The face helper

A tiny program that turns pictures into "fingerprints" (lists of numbers). From the AI add-on's folder
(`plugins/BetterTaggingAI`):

```sh
sh face-helper/setup.sh                 # install and start it (Mac, Linux)
sh face-helper/setup.sh --listen-all    # the same, answering other computers too
sh face-helper/setup.sh --no-service    # Mac: no login service - start it yourself when needed
```

On Windows: `powershell -ExecutionPolicy Bypass -File .\setup.ps1` in the `face-helper` folder - see
[Models, hardware and other computers](models-and-hardware.md#windows).

With `--no-service` it doesn't start at login: run `sh ~/Library/Application\ Support/face-helper/start.sh` in a Terminal
when you want it (Ctrl-C stops it). Options combine, e.g. `--listen-all --no-service`.

Check it with `curl http://127.0.0.1:11535/health` - it answers `{"ok": true, ...}`. It listens only on your
computer and sends nothing anywhere. Run the script again after updating the plugin.

## 3. Check everything

Open **AI setup & troubleshooting** (the 🩺 link above the add-on's tasks in **Settings → Tasks**, or `/ai-setup`).
It checks Ollama, the model, the face helper and each of its models, whether Stash can reach your files, ffmpeg,
disk space and how much has been scanned - each problem with how to fix it.

![The setup page](images/setup_page.png)

*AI setup & troubleshooting: everything working.*

The first time the add-on runs, a **welcome** offers a tour, or a **setup guide** with only the steps you still
need. Both are on the setup page any time.

## 4. First runs, in this order

```mermaid
flowchart TD
    A["Tags: scan scenes and images for look-alikes<br/>(well under a second an item)"] --> B["Faces: scan scenes and images"]
    B --> C["Faces: learn performers' faces"]
    C --> D["Tags: learn each tag's bar"]
    D --> E["Review → Tags / Faces<br/>answer some suggestions"]
    E --> F["Pick your nightly jobs<br/>(/ai-nightly)"]
```

1. **Tags: scan scenes and images for look-alikes (do this first)** - fingerprints every item once. Cancel and run
   again any time to carry on.
2. **Faces: scan scenes and images**, then **Faces: learn performers' faces**.
3. **Tags: learn each tag's bar (for look-alike tags)** - a few seconds to a minute.
4. Open **Review** and answer a few suggestions: every answer teaches it.
5. Choose what runs every night on the [Nightly & after-scan jobs page](automation.md).

Each task group in **Settings → Tasks** starts with a *preview* task that only writes what it would do to Stash's
log - a safe way to see what a task does first.

## Hide what you don't use

Review and Search add links to Stash's top bar; **Top bar: hide Review / Search** (settings) take them off.
Features that need something not installed yet stay hidden until it is.

---

[← Docs home](README.md) · Next: [How tagging works →](how-tagging-works.md)
