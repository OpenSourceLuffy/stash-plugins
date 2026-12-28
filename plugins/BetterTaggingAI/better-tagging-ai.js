// Better Organizing AI - the page side: an "AI" row under the Tags box, a
// "Faces" row under the Performers box and an "AI titles" row under the
// Title box when editing a scene or image (titles also on galleries), and
// "Ask AI for details" when editing a performer, asking the local AI model (Ollama) through this
// plugin. Works with or without Better Organizing Tools; if that's installed,
// its suggestion rows and these sit one after another.
(function () {
  "use strict";

  const PLUGIN_ID = "BetterTaggingAI";
  // "? Help": the matching page of the docs (docs/better-organizing in the plugins' repository), in a new tab
  const DOCS_BASE = "https://github.com/OpenSourceLuffy/stash-plugins/blob/main/docs/better-organizing/";
  const docsUrl = (page, anchor) => DOCS_BASE + page + (anchor ? "#" + anchor : "");
  // (the same anchors GitHub makes from a heading)
  const docsAnchor = (text) => String(text).toLowerCase().replace(/[^\w\- ]/g, "").trim().replace(/ /g, "-");
  const REVIEW_HELP = { faces: "faces", faces_check: "faces", faces_similar: "faces", new: "faces", tags: "suggested",
    tags_night: "last-night", tags_markers: "markers", tags_check: "check", tags_similar: "similar", tags_new: "new",
    tags_semantics: "suggested", tags_semantics_check: "check", tags_semantics_similar: "similar", tags_semantics_new: "suggested" };
  const api = window.PluginApi;
  if (!api || !api.patch) return;
  const React = api.React;
  const h = React.createElement;

  async function gql(query, variables) {
    const res = await fetch("/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    const json = await res.json();
    if (json.errors) throw new Error(pythonWhy(json.errors[0].message));
    return json.data;
  }

  // Windows: Stash ran the Microsoft Store's stand-in for Python (error 9009)
  // instead of a real one - say how to point Stash at the real one
  function pythonWhy(m) {
    return /exit status (9009|9003)\b|Python was not found/i.test(m || "")
      ? "Stash couldn't start Python: on Windows it found the Microsoft Store's stand-in for it (error 9009). "
        + "In Stash, open Settings → System → Python executable path and enter your Python's full path "
        + "(run  py -c \"import sys; print(sys.executable)\"  in PowerShell to see it), then try again."
      : m;
  }

  function ask(args) {
    return gql("mutation($p: ID!, $a: Map) { runPluginOperation(plugin_id: $p, args: $a) }", {
      p: PLUGIN_ID,
      a: args,
    }).then((d) => d.runPluginOperation);
  }

  // ---- what's installed: a feature shows only when what it needs is there ----
  // (the face helper and its models, Apple's Vision, CLIP's text model, the AI
  // model in Ollama, Auto Seek's model, a look-alike scan). The last answer is
  // kept, so pages don't wait; before the very first answer nothing that needs
  // a model shows.
  const CAPS_KEY = "bta-caps";
  const caps = { data: null, listeners: new Set(), at: 0 };
  try { caps.data = JSON.parse(localStorage.getItem(CAPS_KEY) || "null"); } catch (e) { /* fine */ }
  function refreshCaps(force) {
    if (!force && Date.now() - caps.at < 5 * 60 * 1000) return;
    caps.at = Date.now();
    ask({ mode: "capabilities" }).then((d) => {
      caps.data = d || {};
      try { localStorage.setItem(CAPS_KEY, JSON.stringify(caps.data)); } catch (e) { /* fine */ }
      caps.listeners.forEach((fn) => fn());
    }).catch(() => {});
  }
  const capsNow = () => caps.data || {};
  function useCaps() {
    const [, bump] = React.useState(0);
    React.useEffect(() => {
      const fn = () => bump((n) => n + 1);
      caps.listeners.add(fn);
      refreshCaps();
      return () => caps.listeners.delete(fn);
    }, []);
    return capsNow();
  }
  // what each feature needs
  const NEEDS = {
    none: () => true,
    ollama: (c) => !!c.ollama,
    looks: (c) => !!(c.embed && c.looks),
    tags: (c) => !!(c.ollama || (c.embed && c.looks)),
    faces: (c) => !!c.faces,
    search: (c) => !!(c.text && c.embed && c.looks),
    markers: (c) => !!c.auto_seek,
    body: (c) => !!c.body,
    apple: (c) => !!c.apple,
    helper: (c) => !!c.helper,
  };
  const can = (need, c) => (NEEDS[need] || NEEDS.none)(c || capsNow());
  // a page part that shows only when it can work
  function Gate({ need, children }) {
    const c = useCaps();
    return can(need, c) ? children : null;
  }
  refreshCaps();

  // ---- "Ask AI for tags" under the Tags box ---------------------------------
  const ITEM_PAGE = /^\/(scenes|images)\/(\d+)/;
  // (a marker you've told what it is: no more suggestions for it - btt_core's MARKER_TOLD)
  const MARKER_TOLD = "*";

  function lookList(out) {
    return (out || []).map((t) => ({ id: String(t.id), name: t.name, aliases: [], score: t.score, sure: t.sure }));
  }

  function AiTags({ values, onSelect }) {
    const cz = useCaps();
    const m = location.pathname.match(ITEM_PAGE);
    const [ai, setAi] = React.useState({ state: "idle" });
    const [look, setLook] = React.useState({ state: "idle" });
    const key = m ? m[1] + m[2] : "";
    const kind = m && (m[1] === "scenes" ? "scene" : "image");
    // look-alike tags are quick: load them as soon as the edit form opens
    // (if they can't be had, e.g. not scanned yet, the button stays instead)
    React.useEffect(() => {
      setAi({ state: "idle" });
      if (!m) return undefined;
      let live = true;
      setLook({ state: "loading", auto: true });
      ask({ mode: "look_suggest", kind, id: m[2] })
        .then((out) => live && setLook({ state: "done", tags: lookList(out) }))
        .catch(() => live && setLook({ state: "idle" }));
      return () => {
        live = false;
      };
    }, [key]);
    if (!m) return null;

    async function go() {
      setAi({ state: "loading" });
      try {
        const out = await ask({ mode: "ai_suggest", kind, id: m[2] });
        const list = out || [];
        setAi({
          state: "done",
          tags: list.filter((t) => t.source !== "new").map((t) => ({ id: String(t.id), name: t.name, aliases: [], source: t.source || "ai", why: t.why })),
          ideas: list.filter((t) => t.source === "new").map((t) => t.name),
        });
      } catch (e) {
        setAi({ state: "error", message: e.message });
      }
    }

    async function goLook() {
      setLook({ state: "loading" });
      try {
        const out = await ask({ mode: "look_suggest", kind, id: m[2] });
        setLook({ state: "done", tags: lookList(out) });
      } catch (e) {
        setLook({ state: "error", message: e.message });
      }
    }

    const have = new Set((values || []).map((t) => String(t.id)));
    const haveNames = new Set((values || []).map((t) => String(t.name || "").toLowerCase()));
    // tags you don't have yet (from "Ask AI for tags"): tapping one makes it
    const ideas = ai.state === "done" ? (ai.ideas || []).filter((n) => !haveNames.has(n.toLowerCase())) : [];
    async function addNew(name) {
      try {
        let tag;
        try {
          tag = (await gql("mutation ($i: TagCreateInput!) { tagCreate(input: $i) { id name } }", { i: { name } })).tagCreate;
        } catch (e) {
          // made in the meantime (or differently capitalised): use that one
          const d = await gql("query ($n: String!) { findTags(tag_filter: { name: { value: $n, modifier: EQUALS } }) { tags { id name } } }", { n: name });
          tag = d.findTags.tags[0];
          if (!tag) throw e;
        }
        onSelect([...(values || []), { id: String(tag.id), name: tag.name, aliases: [] }]);
      } catch (e) {
        setAi((st) => ({ ...st, newError: "Couldn't make \"" + name + "\": " + e.message }));
      }
    }
    const aiTags = ai.state === "done" ? ai.tags.filter((t) => !have.has(t.id)) : [];
    const shown = new Set(aiTags.map((t) => t.id));
    const lookTags = look.state === "done" ? look.tags.filter((t) => !have.has(t.id) && !shown.has(t.id)) : [];
    const strip = (t) => ({ id: t.id, name: t.name, aliases: [] });
    const add = (list) => onSelect([...(values || []), ...list.map(strip)]);
    const all = [...aiTags, ...lookTags];
    const SOURCE = {
      both: "Picked by the AI and backed up by look-alikes you've tagged",
      looks: "Most look-alikes you've tagged have it",
      ai: "Picked by the AI model (look-alikes not scanned yet)",
      body: "Shown in it (body-part detector); sizes from the performer",
    };
    const SURE = new Set(["both", "looks", "body"]);
    const busy = (st) => st.state === "loading";
    if (!can("tags", cz)) return null;
    return h(
      "div",
      { className: "pts-suggest pts-ai bta-tags" },
      h("span", { className: "pts-label" }, "AI"),
      ai.state === "idle" && can("ollama", cz) &&
        h("button", { type: "button", className: "pts-chip pts-ai-ask", onClick: go, title: "Ask the local AI model (Ollama) which of your tags fit, checked against look-alikes" }, "Ask AI for tags"),
      look.state === "idle" && can("looks", cz) &&
        h("button", { type: "button", className: "pts-chip pts-ai-ask", onClick: goLook, title: "Tags of the scenes and images you've tagged that look most like this one (quick, no AI model)" }, "Tags from look-alikes"),
      (busy(ai) || busy(look)) && h("span", { className: "pts-ai-note" }, "Looking at it…"),
      ai.state === "error" &&
        h("span", { className: "pts-ai-note" }, "Couldn't ask the AI: " + ai.message + " ",
          h("button", { type: "button", className: "pts-chip", onClick: go }, "Try again")),
      look.state === "error" &&
        h("span", { className: "pts-ai-note" }, "Look-alikes: " + look.message + " ",
          h("button", { type: "button", className: "pts-chip", onClick: goLook }, "Try again")),
      (ai.state === "done" || look.state === "done") && !busy(ai) && !busy(look) && !all.length && !ideas.length &&
        h("span", { className: "pts-ai-note" }, (ai.tags || []).length + (look.tags || []).length ? "All suggestions are already added" : "No suggestions"),
      aiTags.map((t) =>
        h("button", { key: "a" + t.id, type: "button", className: "pts-chip" + (SURE.has(t.source) ? " bta-sure" : ""), title: (SOURCE[t.source] || SOURCE.ai) + (t.why ? " - " + t.why : ""), onClick: () => add([t]) },
          "+ " + t.name + (SURE.has(t.source) ? " ✓" : ""))
      ),
      lookTags.map((t) =>
        h("button", { key: "l" + t.id, type: "button", className: "pts-chip" + (t.sure ? " bta-sure" : ""),
          title: Math.round(t.score * 100) + "% of the closest look-alikes you've tagged have it" + (t.sure ? " (sure)" : ""), onClick: () => add([t]) },
          "+ " + t.name + " " + Math.round(t.score * 100) + "%" + (t.sure ? " ✓" : ""))
      ),
      all.length > 1 && h("button", { type: "button", className: "pts-chip pts-all", onClick: () => add(all) }, "Add all"),
      ideas.length > 0 && h("span", { className: "pts-ai-note bta-new-label" }, "Not tags yet:"),
      ideas.map((n) =>
        h("button", { key: "n" + n, type: "button", className: "pts-chip bta-new",
          title: "You don't have this tag yet - tap to make it and add it", onClick: () => addNew(n) },
          "+ " + n + " (new)")
      ),
      ai.newError && h("span", { className: "pts-ai-note" }, ai.newError)
    );
  }

  // ---- the bulk Edit window (several scenes / images selected) -------------
  // Look-alike tags for the selected items: the ones that suit at least a
  // quarter of them, with how many ("+ Beach 4/6"). Quick, no AI model.
  function BulkAiTags({ values, onSelect }) {
    const ref = React.useRef(null);
    const [sel, setSel] = React.useState(null); // {kind, ids}
    const [st, setSt] = React.useState({ state: "idle" });
    React.useEffect(() => {
      const modal = ref.current && ref.current.closest(".modal");
      const head = modal && (modal.querySelector(".modal-header, .modal-title") || {}).textContent || "";
      if (!modal || /filter/i.test(head)) return;
      const cards = [...document.querySelectorAll(".card-check:checked")].map((c) => c.closest(".scene-card, .image-card")).filter(Boolean);
      const kinds = new Set(cards.map((c) => (c.classList.contains("scene-card") ? "scene" : "image")));
      if (!cards.length || kinds.size !== 1) return;
      const kind = [...kinds][0];
      const re = kind === "scene" ? /\/scenes\/(\d+)/ : /\/images\/(\d+)/;
      const ids = [...new Set(cards.map((c) => ((c.querySelector(`a[href*="/${kind}s/"]`) || {}).getAttribute?.("href") || "").match(re)).filter(Boolean).map((m) => m[1]))];
      if (!ids.length) return;
      setSel({ kind, ids });
      let live = true;
      setSt({ state: "loading" });
      ask({ mode: "look_suggest_many", kind, ids })
        .then((out) => live && setSt({ state: "done", ...out }))
        .catch((e) => live && setSt({ state: "error", message: e.message }));
      return () => { live = false; };
    }, []);
    const have = new Set((values || []).map((t) => String(t.id)));
    const tags = st.state === "done" ? (st.tags || []).filter((t) => !have.has(String(t.id))) : [];
    const strip = (t) => ({ id: String(t.id), name: t.name, aliases: [] });
    return h("span", { ref, style: sel ? null : { display: "none" } },
      sel && h("div", { className: "pts-suggest pts-ai bta-tags bta-bulk-tags" },
        h("span", { className: "pts-label" }, "AI"),
        st.state === "loading" && h("span", { className: "pts-ai-note" }, `Looking at the ${sel.ids.length} selected…`),
        st.state === "error" && h("span", { className: "pts-ai-note" }, st.message),
        st.state === "done" && !tags.length && h("span", { className: "pts-ai-note" }, "No look-alike tags for these"),
        tags.map((t) => h("button", {
          key: t.id, type: "button", className: "pts-chip",
          title: `${t.count} of the ${t.of} selected look like items you've tagged ${t.name}`,
          onClick: () => onSelect([...(values || []), strip(t)]),
        }, `+ ${t.name} `, h("small", null, `${t.count}/${t.of}`))),
        tags.length > 1 && h("button", { type: "button", className: "pts-chip pts-all",
          onClick: () => onSelect([...(values || []), ...tags.filter((t) => t.count * 2 >= t.of).map(strip)]),
          title: "Add the ones that suit half or more of them" }, "Add common")));
  }

  api.patch.after("TagSelect", function (...args) {
    const props = args[0] || {};
    const result = args[args.length - 1];
    // the edit form's Tags box (not filters, and not Better Organizing Tools'
    // own bulk windows)
    if (!props.isMulti || !props.onSelect || props.isDisabled || props.ptsNoSuggest) return result;
    if (!ITEM_PAGE.test(location.pathname)) {
      // a list page: only in the bulk Edit window (BulkAiTags checks)
      return h(React.Fragment, null, result, h(Gate, { need: "looks" }, h(BulkAiTags, { values: props.values, onSelect: props.onSelect })));
    }
    return h(React.Fragment, null, result, h(AiTags, { values: props.values, onSelect: props.onSelect }));
  });

  // ---- "Look-alikes are in" under the Galleries box (images) ---------------
  // The 20 photos that look most like this one (picture fingerprints) vote
  // for the galleries they're in, closer ones counting more (the same way
  // look-alike tags are scored). Only galleries made in Stash: a photo can't
  // be put in a zip or folder gallery.
  const IMAGE_EDIT = /^\/images\/(\d+)/;
  const LOOK_K = 20, LOOK_TEMP = 0.02, GALLERY_CUT = 0.2;
  const galleryGuesses = new Map(); // image id -> promise

  async function lookGalleries(imageId) {
    const out = await ask({ mode: "look_similar", kind: "image", id: imageId });
    if (!out || !out.known) return { known: false, list: [] };
    const near = (out.items || []).slice(0, LOOK_K);
    if (!near.length) return { known: true, list: [] };
    // one alias per photo, so a deleted photo doesn't sink the whole query
    const q = near.map(([id], i) => `i${i}: findImage(id: "${String(id).replace(/\D/g, "")}") { galleries { id title files { path } folder { path } } }`).join(" ");
    const d = await gql(`{ ${q} }`);
    const top = near[0][1] / 100;
    const votes = new Map();
    let total = 0;
    near.forEach(([, sc], i) => {
      const img = d["i" + i];
      if (!img) return;
      const w = Math.exp((sc / 100 - top) / LOOK_TEMP);
      total += w;
      img.galleries.forEach((g) => {
        if (g.files.length || g.folder || !(g.title || "").trim()) return;
        const v = votes.get(g.id) || { gallery: { id: g.id, title: g.title }, w: 0, n: 0 };
        v.w += w;
        v.n += 1;
        votes.set(g.id, v);
      });
    });
    const list = [...votes.values()]
      .map((v) => ({ ...v, share: total ? v.w / total : 0 }))
      .filter((v) => v.share >= GALLERY_CUT)
      .sort((x, y) => y.share - x.share)
      .slice(0, 5);
    return { known: true, list };
  }

  function LookGalleries({ values, onSelect }) {
    const m = location.pathname.match(IMAGE_EDIT);
    const [st, setSt] = React.useState({ state: "loading" });
    React.useEffect(() => {
      if (!m) return undefined;
      let live = true;
      setSt({ state: "loading" });
      if (!galleryGuesses.has(m[1])) {
        const p = lookGalleries(m[1]);
        p.catch(() => galleryGuesses.delete(m[1]));
        galleryGuesses.set(m[1], p);
      }
      galleryGuesses.get(m[1])
        .then((r) => live && setSt({ state: "done", ...r }))
        .catch(() => live && setSt({ state: "error" }));
      return () => (live = false);
    }, [m && m[1]]);
    if (!m || st.state !== "done") return null;
    const have = new Set((values || []).map((g) => String(g.id)));
    const shown = st.list.filter((v) => !have.has(String(v.gallery.id)));
    if (!shown.length) return null;
    const asOption = (g) => ({ id: g.id, title: g.title, files: [], folder: null });
    return h(
      "div",
      { className: "pts-suggest pts-ai bta-galleries" },
      h("span", { className: "pts-label" }, "AI"),
      shown.map((v) =>
        h("button", {
          key: v.gallery.id, type: "button", className: "pts-chip",
          title: `${v.n} of the ${LOOK_K} photos that look most like this one are in it (${Math.round(v.share * 100)}% of the look-alike vote)`,
          onClick: () => onSelect([...(values || []), asOption(v.gallery)]),
        }, "+ " + v.gallery.title + " " + Math.round(v.share * 100) + "%")
      )
    );
  }

  api.patch.after("GallerySelect", function (...args) {
    const props = args[0] || {};
    const result = args[args.length - 1];
    if (!props.isMulti || !props.onSelect || props.isDisabled || !IMAGE_EDIT.test(location.pathname)) return result;
    return h(React.Fragment, null, result, h(Gate, { need: "looks" }, h(LookGalleries, { values: props.values, onSelect: props.onSelect })));
  });

  // ---- "Find performers by face" under the Performers box ------------------
  function FaceRow({ values, onSelect }) {
    const m = location.pathname.match(ITEM_PAGE);
    const [st, setSt] = React.useState({ state: "idle" });
    // the performer whose bigger picture is showing: on hover with a mouse,
    // or after a tap on a phone (where a tap shows it, and "+ Add" adds)
    const [peek, setPeek] = React.useState(null);
    const [hovering, setHovering] = React.useState(false); // peek came from a mouse hover
    const lastPointer = React.useRef("mouse");
    const lastTouch = React.useRef(0);
    // phones send made-up mouse events after a tap (and when the page
    // scrolls under a finger): only a real mouse may hover
    const realMouse = (e) =>
      e.pointerType === "mouse" && Date.now() - lastTouch.current > 1500 &&
      !(window.matchMedia && window.matchMedia("(hover: none)").matches);
    const peekRef = React.useRef(null);
    // a tapped card can open under the phone's bottom bar: bring it into view
    React.useEffect(() => {
      if (peek && !hovering && peekRef.current) {
        const bar = document.querySelector(".mui-bottom-nav");
        const r = peekRef.current.getBoundingClientRect();
        const bottom = window.innerHeight - (bar ? bar.offsetHeight : 0) - 8;
        if (r.bottom > bottom) window.scrollBy({ top: r.bottom - bottom, behavior: "smooth" });
      }
    }, [peek, hovering]);
    const key = m ? m[1] + m[2] : "";
    React.useEffect(() => {
      setSt({ state: "idle" });
      setPeek(null);
    }, [key]);
    if (!m) return null;

    async function go() {
      setPeek(null);
      setSt({ state: "loading" });
      try {
        const out = await ask({ mode: "face_suggest", kind: m[1] === "scenes" ? "scene" : "image", id: m[2] });
        setSt({ state: "done", cands: out || [] });
      } catch (e) {
        setSt({ state: "error", message: e.message });
      }
    }

    const have = new Set((values || []).map((p) => String(p.id)));
    const cands = st.state === "done" ? st.cands.filter((c) => !have.has(String(c.id))) : [];
    const add = (c) => {
      setPeek(null);
      onSelect([...(values || []), { id: String(c.id), name: c.name, disambiguation: null, alias_list: [], image_path: null }]);
      // you've said it's them: remember that face as theirs too
      ask({ mode: "face_confirm", performer: c.id, emb: c.emb }).catch(() => {});
    };
    return h(
      "div",
      { className: "pts-suggest pts-ai bta-faces" },
      h("span", { className: "pts-label" }, "Faces"),
      st.state === "idle" &&
        h("button", { type: "button", className: "pts-chip pts-ai-ask", onClick: go,
          title: "Compare the faces in it with your performers' (needs the face helper)" }, "Find performers by face"),
      st.state === "loading" && h("span", { className: "pts-ai-note" }, "Looking at the faces…"),
      st.state === "error" &&
        h("span", { className: "pts-ai-note" }, "Couldn't check faces: " + st.message + " ",
          h("button", { type: "button", className: "pts-chip", onClick: go }, "Try again")),
      st.state === "done" && !cands.length &&
        h("span", { className: "pts-ai-note" }, st.cands.length ? "Everyone it found is already added" : "No one it knows"),
      cands.map((c) =>
        h("button", {
          key: c.id, type: "button",
          className: "pts-chip bta-face-chip" + (c.sure ? " bta-sure" : "") + (peek && peek.id === c.id ? " bta-peeking" : ""),
          onPointerDown: (e) => {
            lastPointer.current = e.pointerType;
            if (e.pointerType !== "mouse") lastTouch.current = Date.now();
          },
          onPointerEnter: (e) => {
            if (e.pointerType !== "mouse") lastTouch.current = Date.now();
            if (!realMouse(e)) return;
            lastPointer.current = "mouse";
            setHovering(true);
            setPeek(c);
          },
          onPointerLeave: (e) => {
            if (realMouse(e) && hovering) setPeek((p) => (p && p.id === c.id ? null : p));
          },
          // a mouse click adds; a tap (finger / pen) shows the bigger picture first
          onClick: () => {
            if (lastPointer.current === "mouse") return add(c);
            setHovering(false);
            setPeek((p) => (p && p.id === c.id ? null : c));
          },
        },
          h("img", { className: "bta-face-pic", src: `/performer/${c.id}/image`, alt: "", loading: "lazy" }),
          h("span", null, "+ " + c.name + " " + c.score + "%" + (c.sure ? " ✓" : "")))
      ),
      // put the suggestions away again (the button comes back)
      (st.state === "done" || st.state === "error") &&
        h("button", { type: "button", className: "pts-chip bta-hide", onClick: () => { setPeek(null); setSt({ state: "idle" }); },
          title: "Hide these suggestions" }, "✕ Hide"),
      peek && cands.some((c) => c.id === peek.id) &&
        h("div", { ref: peekRef, className: "card bta-face-peek" + (hovering ? " bta-hover" : "") },
          h("img", { src: `/performer/${peek.id}/image`, alt: peek.name }),
          h("div", { className: "bta-peek-text" },
            h("strong", null, peek.name),
            h("span", null, `${peek.score}% alike` + (m[1] === "scenes" ? `, closest in ${peek.pictures} of the frames` : "")),
            h("span", null, peek.sure ? "✓ A confident match" : "Check it's really them"),
            hovering
              ? h("span", { className: "bta-peek-hint" }, "Click to add")
              : h("div", { className: "bta-peek-buttons" },
                  h("button", { type: "button", className: "pts-chip bta-sure", onClick: () => add(peek) }, "+ Add " + peek.name),
                  h("button", { type: "button", className: "pts-chip", onClick: () => setPeek(null) }, "✕ Close"))))
    );
  }

  api.patch.after("PerformerSelect", function (...args) {
    const props = args[0] || {};
    const result = args[args.length - 1];
    if (!props.isMulti || !props.onSelect || props.isDisabled || !ITEM_PAGE.test(location.pathname)) return result;
    return h(React.Fragment, null, result, h(Gate, { need: "faces" }, h(FaceRow, { values: props.values, onSelect: props.onSelect })));
  });

  // ---- performer page: "Might also be in" ----------------------------------
  // Scanned scenes and images without this performer where a face looks like
  // theirs. Tick the right ones and add them in one go.
  function mountLookalikes(anchor, id) {
    const box = document.createElement("div");
    box.className = "bta-lookalikes";
    box.dataset.performer = id;
    const head = document.createElement("div");
    head.className = "pts-suggest";
    const label = document.createElement("span");
    label.className = "pts-label";
    label.textContent = "Faces";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pts-chip pts-ai-ask";
    btn.textContent = "Might also be in…";
    btn.title = "Scenes and images without them where someone looks like them (from the face scan)";
    const note = document.createElement("span");
    note.className = "pts-ai-note";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "pts-chip bta-la-close";
    close.textContent = "✕ Close";
    close.title = "Put the list away";
    close.hidden = true;
    const review = document.createElement("button");
    review.type = "button";
    review.className = "pts-chip";
    review.textContent = "Review one by one";
    review.title = "Swipe through their strong face matches (Review page)";
    review.addEventListener("click", () => goTo(`${REVIEW_PATH}?performer=${id}`));
    head.append(label, btn, review, note, close);
    const list = document.createElement("div");
    list.className = "bta-la-list";
    const bar = document.createElement("div");
    bar.className = "bta-la-bar";
    box.append(head, list, bar);
    anchor.insertAdjacentElement("beforebegin", box);

    let items = [];
    close.addEventListener("click", () => {
      items = [];
      note.textContent = "";
      btn.textContent = "Might also be in…";
      render();
    });
    function render() {
      list.textContent = "";
      bar.textContent = "";
      close.hidden = !items.length;
      items.forEach((it) => {
        const card = document.createElement("label");
        card.className = "bta-la-card" + (it.sure ? " bta-sure" : "");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = it.checked;
        cb.addEventListener("change", () => {
          it.checked = cb.checked;
          count();
        });
        const img = document.createElement("img");
        img.loading = "lazy";
        img.alt = "";
        img.src = it.kind === "scene" ? `/scene/${it.id}/screenshot` : `/image/${it.id}/thumbnail`;
        const info = document.createElement("span");
        info.className = "bta-la-info";
        const link = document.createElement("a");
        link.href = `/${it.kind}s/${it.id}`;
        link.target = "_blank";
        link.textContent = it.title || `${it.kind} ${it.id}`;
        const score = document.createElement("span");
        score.className = "bta-la-score";
        score.textContent = `${it.score}% alike` + (it.kind === "scene" ? ` · ${it.pictures} frame${it.pictures === 1 ? "" : "s"}` : "") +
          (it.sure ? " ✓" : it.rival >= it.score ? ` · looks more like someone else (${it.rival}%)` : "");
        const nope = document.createElement("button");
        nope.type = "button";
        nope.className = "bta-la-not";
        nope.textContent = "✕ Not them";
        nope.title = "Remove it from the list and don't suggest it for them again";
        nope.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          ask({ mode: "face_reject", performer: id, key: `${it.kind}:${it.id}` }).catch(() => {});
          items = items.filter((x) => x !== it);
          if (!items.length) note.textContent = "That's all of them.";
          render();
        });
        info.append(link, score, nope);
        card.append(cb, img, info);
        list.appendChild(card);
      });
      if (!items.length) return;
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn btn-primary btn-sm";
      const all = document.createElement("button");
      all.type = "button";
      all.className = "btn btn-secondary btn-sm";
      all.textContent = "Select all";
      all.addEventListener("click", () => {
        items.forEach((it) => (it.checked = true));
        render();
      });
      const none = document.createElement("button");
      none.type = "button";
      none.className = "btn btn-secondary btn-sm";
      none.textContent = "Select none";
      none.addEventListener("click", () => {
        items.forEach((it) => (it.checked = false));
        render();
      });
      function count() {
        const n = items.filter((it) => it.checked).length;
        addBtn.textContent = `Add them to ${n} selected`;
        addBtn.disabled = !n;
      }
      addBtn.addEventListener("click", async () => {
        const picked = items.filter((it) => it.checked);
        addBtn.disabled = true;
        addBtn.textContent = "Adding…";
        try {
          for (const [kind, mutation, type] of [["scene", "bulkSceneUpdate", "BulkSceneUpdateInput"], ["image", "bulkImageUpdate", "BulkImageUpdateInput"]]) {
            const ids = picked.filter((it) => it.kind === kind).map((it) => it.id);
            if (ids.length) {
              await gql(`mutation($i: ${type}!) { ${mutation}(input: $i) { id } }`, {
                i: { ids, performer_ids: { ids: [id], mode: "ADD" } },
              });
            }
          }
          // learn from the faces you've said are them
          picked.slice(0, 12).forEach((it) => ask({ mode: "face_confirm", performer: id, emb: it.emb }).catch(() => {}));
          items = items.filter((it) => !it.checked);
          note.textContent = `Added to ${picked.length}. Reload the page to see them in the tabs below.`;
          render();
        } catch (e) {
          note.textContent = "Couldn't add them: " + e.message;
          count();
        }
      });
      bar.append(addBtn, all, none);
      count();
    }

    btn.addEventListener("click", () => {
      btn.disabled = true;
      btn.textContent = "Looking…";
      note.textContent = "";
      ask({ mode: "face_lookalikes", id })
        .then((r) => {
          items = (r || []).map((it) => ({ ...it, checked: !!it.sure }));
          note.textContent = items.length
            ? `${items.length} found. Confident matches (✓) are ticked; check the others.`
            : "No one else looks like them in what's been scanned";
          render();
          btn.textContent = "Look again";
        })
        .catch((e) => {
          note.textContent = "Couldn't look: " + e.message;
          btn.textContent = "Try again";
        })
        .finally(() => (btn.disabled = false));
    });
  }

  function checkPerformerPage() {
    const m = location.pathname.match(PERF_PAGE);
    if (!m || !can("faces")) return;
    const tabs = document.querySelector("#performer-page .performer-tabs");
    if (!tabs) return;
    const old = document.querySelector(".bta-lookalikes");
    if (old && old.dataset.performer === m[1] && old.nextElementSibling === tabs) return;
    if (old) old.remove();
    mountLookalikes(tabs, m[1]);
  }

  // ---- performer page: "Ask AI for details" ---------------------------------
  // Hair / eye colour, tattoos and piercings from their pictures; each
  // suggestion can be put into its (empty) box in the edit form.
  const PERF_PAGE = /^\/performers\/(\d+)/;
  const DETAIL_LABELS = { hair_color: "Hair colour", eye_color: "Eye colour", tattoos: "Tattoos", piercings: "Piercings" };

  function setFieldValue(el, value) {
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function mountDetails(form, id) {
    const box = document.createElement("div");
    box.className = "pts-suggest bta-details";
    box.dataset.performer = id;
    const label = document.createElement("span");
    label.className = "pts-label";
    label.textContent = "AI";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pts-chip pts-ai-ask";
    btn.textContent = "Ask AI for details";
    btn.title = "Look at their pictures and suggest hair colour, eye colour, tattoos and piercings";
    const out = document.createElement("span");
    out.className = "bta-chips";
    box.append(label, btn, out);
    const anchor = form.querySelector("#hair_color");
    const row = anchor && anchor.closest(".form-group");
    (row || form.firstElementChild).insertAdjacentElement("beforebegin", box);

    btn.addEventListener("click", () => {
      btn.disabled = true;
      btn.textContent = "Looking at their pictures…";
      out.textContent = "";
      ask({ mode: "perf_details_one", id })
        .then((r) => {
          const keys = Object.keys(DETAIL_LABELS).filter((k) => r && r[k]);
          if (!keys.length) out.textContent = "Nothing clear to suggest";
          keys.forEach((k) => {
            const field = form.querySelector("#" + k);
            const b = document.createElement("button");
            b.type = "button";
            b.className = "pts-chip";
            const filled = field && field.value.trim();
            b.textContent = `${DETAIL_LABELS[k]}: ${r[k]}` + (filled ? " (has one)" : "");
            b.title = filled ? `Replace "${field.value}" with this` : "Put this in the box (then Save)";
            b.addEventListener("click", () => {
              if (field) {
                setFieldValue(field, r[k]);
                b.classList.add("bta-used");
              }
            });
            out.appendChild(b);
          });
          btn.textContent = "Ask again";
        })
        .catch((e) => {
          out.textContent = "Couldn't ask the AI: " + e.message;
          btn.textContent = "Try again";
        })
        .finally(() => (btn.disabled = false));
    });
  }

  function checkPerformerForm() {
    const m = location.pathname.match(PERF_PAGE);
    if (!m || !can("ollama")) return;
    const field = document.querySelector("form #hair_color");
    if (!field) return;
    const form = field.closest("form");
    const old = form.querySelector(".bta-details");
    if (old && old.dataset.performer === m[1]) return;
    if (old) old.remove();
    mountDetails(form, m[1]);
  }

  // ---- "AI titles" under the Title box --------------------------------------
  const TITLE_PAGE = /^\/(scenes|images|galleries)\/(\d+)/;
  const KIND_OF = { scenes: "scene", images: "image", galleries: "gallery" };

  function setInputValue(input, value) {
    // React keeps its own copy of the value: use the native setter and fire
    // "input" so the form sees the change
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }

  function mountAiTitles(input, item) {
    const [kind, id] = item.split(":");
    const row = document.createElement("div");
    row.className = "pts-suggest bta-titles";
    row.dataset.item = item;
    const label = document.createElement("span");
    label.className = "pts-label";
    label.textContent = "AI titles";
    const chips = document.createElement("span");
    chips.className = "bta-chips";
    const note = document.createElement("span");
    note.className = "pts-ai-note";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pts-chip pts-ai-ask";
    btn.textContent = "Ask AI for titles";
    btn.title = "Ask the local AI model (Ollama) to look at it and suggest titles";
    row.append(label, chips, note, btn);
    placeTitleRow(input, row);

    const shown = new Set();
    btn.addEventListener("click", () => {
      btn.disabled = true;
      btn.textContent = "Looking at it…";
      note.textContent = "";
      ask({ mode: "title_ideas", kind, id })
        .then((r) => {
          const titles = (r && r.ai) || [];
          titles.forEach((t) => {
            if (!t || shown.has(t.toLowerCase())) return;
            shown.add(t.toLowerCase());
            const b = document.createElement("button");
            b.type = "button";
            b.className = "pts-chip bta-title";
            b.textContent = t;
            b.title = "Suggested by the local AI model - click to use";
            b.addEventListener("click", () => setInputValue(input, t));
            chips.appendChild(b);
          });
          if (!titles.length) note.textContent = "No ideas";
          btn.textContent = "Ask AI again";
        })
        .catch((e) => {
          note.textContent = "Couldn't ask the AI: " + e.message;
          btn.textContent = "Try again";
        })
        .finally(() => (btn.disabled = false));
    });
  }

  // Right under the Title box, or under Better Organizing Tools' "Title ideas"
  // row if that's there
  function placeTitleRow(input, row) {
    const after = input.nextElementSibling && input.nextElementSibling.classList.contains("bt-title-ideas")
      ? input.nextElementSibling
      : input;
    if (after.nextElementSibling !== row) after.insertAdjacentElement("afterend", row);
  }

  let titleTimer = null;
  function checkTitles() {
    const m = location.pathname.match(TITLE_PAGE);
    if (!m) return;
    const item = KIND_OF[m[1]] + ":" + m[2];
    document.querySelectorAll("form input#title").forEach((input) => {
      const box = input.parentElement;
      const row = box.querySelector(":scope > .bta-titles");
      if (row && row.dataset.item !== item) row.remove();
      if (row && row.dataset.item === item) placeTitleRow(input, row);
      else mountAiTitles(input, item);
    });
  }

  // ---- Scene edit: "AI details" under the Details box ---------------------
  // A few short descriptions from the local AI model to choose from; clicking one puts it in the box (asking first
  // if there's text in it already). Nothing is saved until you save the scene.
  function setTextareaValue(area, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(area, value);
    area.dispatchEvent(new Event("input", { bubbles: true }));
    area.focus();
  }

  function mountAiDetails(area, item) {
    const id = item.split(":")[1];
    const row = document.createElement("div");
    row.className = "pts-suggest bta-scene-details";
    row.dataset.item = item;
    const label = document.createElement("span");
    label.className = "pts-label";
    label.textContent = "AI details";
    const note = document.createElement("span");
    note.className = "pts-ai-note";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pts-chip pts-ai-ask";
    btn.textContent = "Ask AI to write details";
    btn.title = "Ask the local AI model (Ollama) to look at the scene and suggest a short description";
    const list = document.createElement("div");
    list.className = "bta-detail-list";
    row.append(label, btn, note, list);
    area.insertAdjacentElement("afterend", row);
    const shown = new Set();
    btn.addEventListener("click", () => {
      btn.disabled = true;
      btn.textContent = "Looking at it…";
      note.textContent = "about 10 s";
      ask({ mode: "details_ideas", kind: "scene", id })
        .then((r) => {
          const ideas = (r && r.ai) || [];
          note.textContent = ideas.length ? "Click one to use it" : (r && r.note) || "No ideas";
          ideas.forEach((t) => {
            if (!t || shown.has(t.toLowerCase())) return;
            shown.add(t.toLowerCase());
            const b = document.createElement("button");
            b.type = "button";
            b.className = "bta-detail";
            b.textContent = t;
            b.title = "Suggested by the local AI model - click to put it in the Details box";
            b.addEventListener("click", () => {
              if (area.value.trim() && area.value.trim() !== t && !window.confirm("Replace the details that are in the box?")) return;
              setTextareaValue(area, t);
            });
            list.appendChild(b);
          });
          btn.textContent = "Ask AI again";
        })
        .catch((e) => {
          note.textContent = "Couldn't ask the AI: " + e.message;
          btn.textContent = "Try again";
        })
        .finally(() => (btn.disabled = false));
    });
  }

  function checkDetails() {
    const m = location.pathname.match(/^\/scenes\/(\d+)/);
    if (!m) return;
    const item = "scene:" + m[1];
    document.querySelectorAll("form textarea#details").forEach((area) => {
      const row = area.parentElement.querySelector(":scope > .bta-scene-details");
      if (row && row.dataset.item !== item) row.remove();
      else if (row) return;
      mountAiDetails(area, item);
    });
  }

  // ---- Scene edit: "Suggest covers" under Cover Image --------------------
  // Frames from across the video, each with Apple's score (0-100) where the
  // face helper runs on a Mac - best first - or, without it (e.g. Windows),
  // the same frames in video order. "Use this cover" saves it straight away;
  // the old cover is kept, so Undo (or the "put back" task) restores it.
  const COVER_KIND = { stash: "made by Stash", scraped: "scraped or uploaded", picked: "picked from the video", stitched: "made by Vertical Stitcher" };
  const coverClock = (t) => { t = Math.max(0, Math.round(t)); const m = Math.floor(t / 60), sec = t % 60, hr = Math.floor(m / 60);
    return (hr ? hr + ":" + String(m % 60).padStart(2, "0") : m) + ":" + String(sec).padStart(2, "0"); };
  const scoreClass = (v) => (v == null ? "" : v >= 65 ? " good" : v >= 50 ? " ok" : " low");

  // The best covers, but not several of the same shot (as the add-on picks
  // them each round): each one has to differ from those before it by
  // COVER_APART (tiny grey pictures, "sig"), lowered when there aren't enough.
  const COVER_APART = 22;
  const COVER_SHOW_MAX = 36;  // suggestions shown at most (9 more each "Compare more frames")
  const sigBytes = (b64) => { try { return Uint8Array.from(atob(b64 || ""), (c) => c.charCodeAt(0)); } catch (e) { return null; } };
  const COVER_WINDOW = 25;  // variety among covers scoring this close to the best
  function variedCovers(list, n) {
    const sigs = list.map((x) => sigBytes(x.sig));
    const apart = (a, b) => { let t = 0; for (let i = 0; i < a.length; i++) t += Math.abs(a[i] - b[i]); return t / a.length; };
    const top = Math.max(-1, ...list.map((x) => x.score ?? -1));
    const idx = list.map((_, i) => i);
    const near = idx.filter((i) => list[i].score == null || list[i].score >= top - COVER_WINDOW);
    const mid = idx.filter((i) => !near.includes(i) && list[i].score >= top - 1.4 * COVER_WINDOW);
    const far = idx.filter((i) => !near.includes(i) && !mid.includes(i));
    const picked = [];
    const fill = (pool, bar) => {
      for (const i of pool) {
        if (picked.length >= n) return;
        if (picked.includes(i)) continue;
        const g = sigs[i];
        if (g && g.length && picked.some((j) => sigs[j] && sigs[j].length === g.length && apart(g, sigs[j]) < bar)) continue;
        picked.push(i);
      }
    };
    for (const bar of [COVER_APART, COVER_APART * 0.7, COVER_APART * 0.4]) { fill(near, bar); fill(mid, bar); }
    [near, mid, far].forEach((pool) => fill(pool, 0));
    return picked.sort((a, b) => a - b).map((i) => list[i]);
  }


  function mountCoverIdeas(group, id) {
    const wrap = document.createElement("div");
    wrap.className = "bta-covers";
    wrap.dataset.scene = id;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-secondary bta-covers-go";
    btn.textContent = "✨ Suggest covers";
    btn.title = "Frames from across the video to use as the cover" + "";
    const panel = document.createElement("div");
    panel.className = "bta-covers-panel";
    wrap.append(btn, panel);
    group.appendChild(wrap);
    let round = 0;
    let kept = [];     // the frames shown: the best so far (with scores), else the latest round
    let compared = 0;  // frames compared in all
    const preview = () => group.querySelector("img.scene-cover");
    // (Stash's cover address only changes once a second: make sure the new picture shows)
    const fresh = (url) => url + (url.includes("?") ? "&" : "?") + "bta=" + Date.now();
    // the new cover in the form: shown at once, and Stash's own copy of the
    // scene refreshed, so the form keeps showing it when it redraws
    async function showCover(url) {
      if (preview()) preview().src = fresh(url);
      try { await api.utils.StashService.getClient().refetchQueries({ include: "active" }); } catch (e) { /* shown already */ }
      const img = preview();
      if (img && !img.src.includes((url.split("?")[1] || "").split("&")[0])) img.src = fresh(url);
    }
    const status = (text, extra) => {
      let st = panel.querySelector(".bta-covers-status");
      if (!st) { st = document.createElement("div"); st.className = "bta-covers-status"; panel.prepend(st); }
      st.textContent = text;
      if (extra) st.appendChild(extra);
    };
    function undoButton() {
      const u = document.createElement("button");
      u.type = "button";
      u.className = "btn btn-link btn-sm";
      u.textContent = "Undo - put the old cover back";
      u.addEventListener("click", () => {
        u.disabled = true;
        ask({ mode: "cover_undo", id }).then((r) => {
          showCover(r.screenshot);
          status("✓ The old cover is back.");
          panel.querySelectorAll(".bta-cover.chosen").forEach((c) => c.classList.remove("chosen"));
        }).catch((e) => { status("Couldn't undo: " + e.message); u.disabled = false; });
      });
      return u;
    }
    function show(r) {
      panel.innerHTML = "";
      const cur = r.current || {};
      compared = (round ? compared : 0) + (r.looked || r.frames.length);
      let fresh = 0;
      // each "Compare more frames" shows 9 more (up to 36): the best so far,
      // varied; without scores, the new frames join the ones shown
      const showing = Math.min(COVER_SHOW_MAX, 9 * (round + 1));
      if (r.scored && round) {
        const all = kept.map((x) => ({ ...x, isNew: false }));
        r.frames.forEach((fr) => { if (!all.some((x) => Math.abs(x.at - fr.at) < 1)) all.push({ ...fr, isNew: true }); });
        all.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
        kept = variedCovers(all, showing);
        fresh = kept.filter((x) => x.isNew).length;
      } else if (round) {
        const all = kept.map((x) => ({ ...x, isNew: false }));
        r.frames.forEach((fr) => { if (!all.some((x) => Math.abs(x.at - fr.at) < 1)) all.push({ ...fr, isNew: true }); });
        kept = all.slice(-COVER_SHOW_MAX).sort((a, b) => a.at - b.at);
        fresh = kept.filter((x) => x.isNew).length;
      } else {
        kept = r.frames.map((x) => ({ ...x, isNew: false }));
      }
      r = { ...r, frames: kept };
      status((cur.score != null ? `Current cover: ${cur.score}/100` : "Current cover") +
        (cur.kind ? ` · ${COVER_KIND[cur.kind] || cur.kind}` : "") +
        (r.scored ? ` · the best ${r.frames.length} of ${compared} frames compared` +
            (round ? (fresh ? ` (${fresh} new)` : " (none of the new ones were better)") : "")
          : " · scores need the face helper on a Mac, so frames are in video order") +
        (r.vertical ? " · a vertical video: frames cut to wide covers around the people" : ""));
      const grid = document.createElement("div");
      grid.className = "bta-covers-grid";
      // with Vertical Stitcher: stitched covers first, in a row of their own
      const sgrid = document.createElement("div");
      sgrid.className = "bta-covers-grid bta-covers-stitched";
      const grids = () => [grid, sgrid];
      const makeCard = (fr, i, into) => {
        const card = document.createElement("div");
        card.className = "bta-cover";
        const img = document.createElement("img");
        img.src = "data:image/jpeg;base64," + fr.image;
        img.alt = "Frame at " + coverClock(fr.at);
        img.loading = "lazy";
        const meta = document.createElement("div");
        meta.className = "bta-cover-meta";
        const t = document.createElement("span");
        t.textContent = fr.stitch ? fr.stitch.map(coverClock).join(" + ") : coverClock(fr.at);
        meta.appendChild(t);
        if (fr.score != null) {
          const sc = document.createElement("span");
          sc.className = "bta-cover-score" + scoreClass(fr.score);
          sc.textContent = (i === 0 && r.scored && !fr.stitch ? "Best · " : "") + fr.score + "/100";
          if (fr.isNew) {
            const nw = document.createElement("span");
            nw.className = "bta-cover-new";
            nw.textContent = "New";
            meta.appendChild(nw);
          }
          if (cur.score != null && fr.score > cur.score) sc.title = `${fr.score - cur.score} more than the current cover`;
          meta.appendChild(sc);
        }
        const use = document.createElement("button");
        use.type = "button";
        use.className = "btn btn-primary btn-sm";
        use.textContent = fr.stitch ? "Use this stitched cover" : "Use this cover";
        use.addEventListener("click", () => {
          grids().forEach((g) => g.querySelectorAll("button").forEach((b) => (b.disabled = true)));
          use.textContent = "Saving…";
          ask({ mode: "cover_use", id, at: fr.at, ...(fr.stitch ? { stitch: fr.stitch } : {}) }).then((res) => {
            showCover(res.screenshot);
            panel.querySelectorAll(".bta-cover.chosen").forEach((c) => c.classList.remove("chosen"));
            card.classList.add("chosen");
            // the suggestions fold away; they can be opened again
            const shown = [grid, sgrid, more, panel.querySelector(".bta-covers-head")].filter(Boolean);
            shown.forEach((el) => (el.style.display = "none"));
            status(fr.stitch ? `✓ Stitched cover saved (${fr.stitch.map(coverClock).join(" + ")}). `
              : `✓ Cover saved (the frame at ${coverClock(fr.at)}). `, res.backup ? undoButton() : null);
            const again = document.createElement("button");
            again.type = "button";
            again.className = "btn btn-link btn-sm";
            again.textContent = "Show the suggestions again";
            again.addEventListener("click", () => { shown.forEach((el) => (el.style.display = "")); again.remove(); });
            panel.querySelector(".bta-covers-status").appendChild(again);
          }).catch((e) => status("Couldn't save it: " + e.message))
            .finally(() => { grids().forEach((g) => g.querySelectorAll("button").forEach((b) => (b.disabled = false))); use.textContent = fr.stitch ? "Use this stitched cover" : "Use this cover"; });
        });
        card.append(img, meta, use);
        into.appendChild(card);
      };
      if ((r.stitched || []).length) {
        const head = document.createElement("div");
        head.className = "bta-covers-head";
        head.textContent = "Stitched like Vertical Stitcher" + (r.scored ? " - from the best frames, and evenly spaced" : " - evenly spaced") + ":";
        r.stitched.forEach((fr, i) => makeCard(fr, i, sgrid));
        panel.append(head, sgrid);
      }
      r.frames.forEach((fr, i) => makeCard(fr, i, grid));
      panel.appendChild(grid);
      if (!r.frames.length) status("No frames could be taken from this video.");
      const more = document.createElement("button");
      more.type = "button";
      more.className = "btn btn-secondary btn-sm bta-covers-more";
      more.textContent = r.scored ? "Compare more frames" : "More frames";
      more.addEventListener("click", () => { round += 1; load(); });
      panel.appendChild(more);
    }
    function load() {
      btn.disabled = true;
      btn.textContent = "Looking through the video…";
      panel.querySelectorAll("button").forEach((b) => (b.disabled = true));
      ask({ mode: "cover_ideas", id, more: round })
        .then(show)
        .catch((e) => { panel.innerHTML = ""; status("Couldn't get frames: " + e.message); })
        .finally(() => { btn.disabled = false; btn.textContent = "✨ Suggest covers again"; });
    }
    btn.addEventListener("click", () => { round = 0; load(); });
  }

  function checkCovers() {
    const m = location.pathname.match(TITLE_PAGE);
    if (!m || m[1] !== "scenes") return;
    const label = document.querySelector('#scene-edit-details label[for="cover_image"]');
    const group = label && label.closest(".form-group");
    if (!group) return;
    const have = group.querySelector(":scope > .bta-covers");
    if (have && have.dataset.scene === m[2]) return;
    if (have) have.remove();
    mountCoverIdeas(group, m[2]);
  }

  // ---- Performer edit: "Suggest profile pictures" ---------------------------
  // Their photos and scene frames cut to a portrait around their face (known
  // faces only, else pictures with one face), best Apple score first on a
  // Mac, else closest face. "Use this picture" puts it in Stash's own form
  // through its Set image file picker, so it shows at once, Save keeps it and
  // Cancel drops it.
  const PERFORMER_PAGE = /^\/performers\/(\d+)/;

  async function putInPerformerForm(form, b64) {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const file = new File([bytes], "profile.jpg", { type: "image/jpeg" });
    const scope = form.parentElement || document;
    const setBtn = [...scope.querySelectorAll("button")].find((b) => /set image/i.test(b.textContent || ""));
    if (!setBtn) throw new Error("Stash's Set image button wasn't found");
    setBtn.click();
    let input = null;
    for (let i = 0; i < 30 && !input; i++) {
      await new Promise((r) => setTimeout(r, 50));
      input = document.querySelector('#set-image-popover input[type="file"]');
    }
    if (!input) throw new Error("Stash's Set image menu didn't open");
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 50));
    if (document.querySelector("#set-image-popover")) setBtn.click(); // (close the menu)
  }

  function mountProfileIdeas(form, id) {
    const wrap = document.createElement("div");
    wrap.className = "bta-covers bta-profiles";
    wrap.dataset.performer = id;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-secondary bta-covers-go";
    btn.textContent = "✨ Suggest profile pictures";
    btn.title = "Their photos and scene frames, cut to a portrait around their face";
    const panel = document.createElement("div");
    panel.className = "bta-covers-panel";
    wrap.append(btn, panel);
    form.parentElement.insertBefore(wrap, form);
    let round = 0, kept = [], compared = 0;
    const status = (text, extra) => {
      let st = panel.querySelector(".bta-covers-status");
      if (!st) { st = document.createElement("div"); st.className = "bta-covers-status"; panel.prepend(st); }
      st.textContent = text;
      if (extra) st.appendChild(extra);
    };
    function show(r) {
      panel.innerHTML = "";
      compared = (round ? compared : 0) + (r.looked || 0);
      const all = (round ? kept.map((x) => ({ ...x, isNew: false })) : []);
      r.pictures.forEach((x) => { if (!all.some((y) => y.key === x.key)) all.push({ ...x, isNew: !!round }); });
      if (r.scored) all.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
      kept = r.scored ? all.slice(0, 9) : all.slice(-9);
      const fresh = kept.filter((x) => x.isNew).length;
      const cur = r.current || {};
      status((cur.score != null ? `Current picture: ${cur.score}/100 · ` : "") +
        (kept.length ? (r.scored ? `the best ${kept.length} of ${compared} pictures looked at` : `${kept.length} pictures, closest face first (scores need the face helper on a Mac)`) +
          (round && r.scored ? (fresh ? ` (${fresh} new)` : " (none of the new ones were better)") : "")
          : `no pictures with ${r.known ? "their face" : "one face (their face isn't known yet: run \"Faces: learn performers' faces\")"} in ${compared} looked at`));
      const grid = document.createElement("div");
      grid.className = "bta-covers-grid";
      kept.forEach((x, i) => {
        const card = document.createElement("div");
        card.className = "bta-cover";
        const img = document.createElement("img");
        img.src = "data:image/jpeg;base64," + x.image;
        img.alt = "From " + x.from;
        img.loading = "lazy";
        const meta = document.createElement("div");
        meta.className = "bta-cover-meta";
        const from = document.createElement("a");
        from.href = x.link;
        from.target = "_blank";
        from.textContent = x.from.length > 28 ? x.from.slice(0, 27) + "…" : x.from;
        from.title = x.from;
        meta.appendChild(from);
        if (x.isNew) { const nw = document.createElement("span"); nw.className = "bta-cover-new"; nw.textContent = "New"; meta.appendChild(nw); }
        if (x.score != null) {
          const sc = document.createElement("span");
          sc.className = "bta-cover-score" + scoreClass(x.score);
          sc.textContent = (i === 0 && r.scored ? "Best · " : "") + x.score + "/100";
          if (x.match != null) sc.title = `face ${x.match}% like theirs`;
          meta.appendChild(sc);
        } else if (x.match != null) {
          const m = document.createElement("span");
          m.className = "bta-cover-score";
          m.textContent = `face ${x.match}%`;
          meta.appendChild(m);
        }
        const use = document.createElement("button");
        use.type = "button";
        use.className = "btn btn-primary btn-sm";
        use.textContent = "Use this picture";
        use.addEventListener("click", () => {
          const f = document.querySelector("form#performer-edit");
          if (!f) { status("The edit form is closed - open Edit again."); return; }
          putInPerformerForm(f, x.image).then(() => {
            grid.querySelectorAll(".bta-cover.chosen").forEach((c) => c.classList.remove("chosen"));
            card.classList.add("chosen");
            grid.style.display = "none";
            more.style.display = "none";
            status("✓ In the form - press Save to keep it (Cancel drops it). ");
            const again = document.createElement("button");
            again.type = "button";
            again.className = "btn btn-link btn-sm";
            again.textContent = "Show the suggestions again";
            again.addEventListener("click", () => { grid.style.display = ""; more.style.display = ""; again.remove(); });
            panel.querySelector(".bta-covers-status").appendChild(again);
          }).catch((e) => status("Couldn't put it in the form: " + e.message));
        });
        card.append(img, meta, use);
        grid.appendChild(card);
      });
      panel.appendChild(grid);
      const more = document.createElement("button");
      more.type = "button";
      more.className = "btn btn-secondary btn-sm bta-covers-more";
      more.textContent = "Look at more pictures";
      more.style.display = r.more ? "" : "none";
      more.addEventListener("click", () => { round += 1; load(); });
      panel.appendChild(more);
    }
    function load() {
      btn.disabled = true;
      btn.textContent = "Looking for their face…";
      panel.querySelectorAll("button").forEach((b) => (b.disabled = true));
      ask({ mode: "profile_ideas", id, more: round })
        .then(show)
        .catch((e) => { panel.innerHTML = ""; status("Couldn't get pictures: " + e.message); })
        .finally(() => { btn.disabled = false; btn.textContent = "✨ Suggest profile pictures again"; });
    }
    btn.addEventListener("click", () => { round = 0; load(); });
  }

  function checkProfiles() {
    const m = location.pathname.match(PERFORMER_PAGE);
    const form = m && document.querySelector("form#performer-edit");
    const have = document.querySelector(".bta-profiles");
    if (!form) { if (have) have.remove(); return; }
    if (have && have.dataset.performer === m[1] && have.nextElementSibling === form) return;
    if (have) have.remove();
    mountProfileIdeas(form, m[1]);
  }

  // ---- Settings → Tasks: this plugin's tasks in sections --------------------
  // Same idea as Better Organizing Tools: a heading above each group of tasks
  // that shows / hides them (closed to start with; remembered per browser).
  const TASK_GROUPS = [
    ["ai-setup", "Setup & schedules", "The setup check, your nightly and after-scan jobs run now, and the database your scan records are kept in",
      ["Setup: check everything and write a report",
       "Schedules: run the nightly jobs now",
       "Schedules: run the after-scan jobs now",
       "Schedules: run tonight's waiting steps for new items now",
       "Data: check the database",
       "Data: move the scan records into the database now",
       "Data: write the records back as JSON files (before going back to 1.12)"]],
    ["ai-tags", "Tags", "Tags from the AI model, look-alikes and the body detector, and poses (scan look-alikes first)",
      ["Tags: scan scenes and images for look-alikes (do this first)",
       "Tags: tag scenes and images with no tags (AI model)",
       "Tags: tag scenes and images not done yet (AI model, skips well-tagged ones)",
       "Tags: tag scenes and images with no tags (look-alikes)",
       "Tags: add body tags to scenes and images not done yet",
       "Tags: add clothing tags from the look (quick)",
       "Tags: redo body tags on all scenes and images",
       "Tags: scan images' body poses for pose suggestions (Mac)",
       "Tags: preview on 10 (AI model, no changes)",
       "Tags: preview on 10 (look-alikes, no changes)",
       "Tags: preview body tags on 10 (no changes)",
       "Tags: preview clothing tags from the look (no changes)",
       "Tags: learn each tag's bar (for look-alike tags)",
       "Tags: preview each tag's bar (no changes)",
       "Tags: test the weights on your library (no changes)"]],
    ["ai-faces", "Faces", "Who's in scenes and images, from your performers' faces",
      ["Faces: scan scenes and images",
       "Faces: learn performers' faces",
       "Faces: learn more from what you've tagged",
       "Faces: learn each performer's bar",
       "Faces: find performers in scenes without any",
       "Faces: find performers in images without any",
       "Faces: find performers who may be the same person",
       "Faces: preview on 10 (no changes)",
       "Faces: preview each performer's bar (no changes)"]],
    ["ai-markers", "Markers & positions", "AI markers where scenes shift, marker tags, and positions in videos",
      ["Markers: download the video model (needed first)",
       "Markers: add AI markers to scenes without markers",
       "Markers: redo AI markers with the newest method",
       "Markers: add their tags to their scenes",
       "Markers: scan scenes for positions (for Review)",
       "Markers: preview AI markers on 5 scenes (no changes)",
       "Markers: preview adding their tags to scenes (no changes)"]],
    ["ai-search", "Search", "Search → By picture: which video a contact sheet or a still is from",
      ["Search: fingerprint scenes' scrubber thumbnails (for search by picture)"]],
    ["ai-titles", "Titles", "Titles from the AI model for scenes and images without one",
      ["Titles: title scenes without one (file name, else AI)",
       "Titles: title images without one (file name, else AI)",
       "Titles: preview on 10 (AI model, no changes)"]],
    ["ai-details", "Details", "Short descriptions from the AI model for scenes without any",
      ["Details: write details for scenes without any (AI model)",
       "Details: preview on 10 (AI model, no changes)"]],
    ["ai-studios", "Studios & links", "Studios, performers and links from accounts and watermarks",
      ["Studios: find scenes' studios from accounts and watermarks",
       "Studios: find images' studios from watermarks (not in galleries)",
       "Studios: find images' studios from watermarks (galleries too)",
       "Links: add account and written links to scenes and images",
       "Studios: preview on 10 scenes (no changes)",
       "Studios: preview on 10 images (no changes)",
       "Links: preview (no changes)"]],
    ["ai-pictures", "Pictures", "Tag and marker pictures, and images' aesthetic scores",
      ["Tag pictures: review the most typical (opens a page)",
       "Tag pictures: pick the most typical for tags without one (by look-alikes)",
       "Tag pictures: pick the most typical for every tag (replaces earlier picks)",
       "Tag pictures: replace blurry or dark ones (Mac)",
       "Marker pictures: replace blurry, dark or empty ones (Mac)",
       "Image scores: add aesthetic scores and labels (Mac)",
       "Tag pictures: preview the most typical (no changes)",
       "Tag & marker pictures: preview replacing blurry ones (Mac, no changes)"]],
    ["ai-covers", "Scene covers", "Better-looking scene covers (Apple's scores, on a Mac), and putting the old ones back",
      ["Scene covers: replace low-scoring ones (Mac)",
       "Scene covers: put back the originals",
       "Scene covers: preview on 10 (Mac, no changes)"]],
    ["ai-screens", "Screenshots", "Cut phone screenshots of posts down to the photo",
      ["Screenshots: crop to the photo",
       "Screenshots: put back the originals",
       "Screenshots: preview cropping (no changes)"]],
    ["ai-perf", "Performer details", "Hair and eye colour from performers' pictures",
      ["Performer details: fill in empty hair and eye colour",
       "Performer details: preview on 10 (no changes)"]],
  ];
  const OPEN_KEY = "bta-task-groups-open";
  const GROUP_NAMES = new Set(TASK_GROUPS.flatMap((g) => g[3]));

  function openGroups() {
    try {
      return new Set(JSON.parse(localStorage.getItem(OPEN_KEY) || "[]"));
    } catch (e) {
      return new Set();
    }
  }

  function groupTasks() {
    if (!location.pathname.startsWith("/settings")) return;
    const rows = [...document.querySelectorAll(".setting > div > h3")]
      .filter((h3) => GROUP_NAMES.has(h3.textContent.trim()))
      .map((h3) => h3.closest(".setting"));
    if (rows.length < 2) return;
    const section = rows[0].parentElement;
    const open = openGroups();
    for (const [key, title, blurb, names] of TASK_GROUPS) {
      const mine = rows.filter((r) => r.parentElement === section && names.includes(r.querySelector("h3").textContent.trim()));
      if (!mine.length) continue;
      let head = section.querySelector(`.bt-task-group[data-group="${key}"]`);
      if (!head) {
        head = document.createElement("button");
        head.type = "button";
        head.className = "bt-task-group";
        head.dataset.group = key;
        head.innerHTML = '<span class="bt-tg-arrow" aria-hidden="true"></span><span class="bt-tg-title"></span>' +
          '<span class="bt-tg-count"></span><span class="bt-tg-help bta-help-link" role="link" tabindex="0">? Help</span><span class="bt-tg-blurb"></span>';
        head.querySelector(".bt-tg-title").textContent = title;
        head.querySelector(".bt-tg-blurb").textContent = blurb;
        const helpUrl = docsUrl("tasks-reference.md", docsAnchor(`AI add-on: ${title}`));
        head.querySelector(".bt-tg-help").title = "What these tasks do (opens the docs)";
        head.addEventListener("click", (e) => {
          if (e.target.closest(".bt-tg-help")) { e.stopPropagation(); window.open(helpUrl, "_blank", "noopener"); return; }
          const now = openGroups();
          now.has(key) ? now.delete(key) : now.add(key);
          try {
            localStorage.setItem(OPEN_KEY, JSON.stringify([...now]));
          } catch (e) {}
          groupTasks();
        });
      }
      if (head.nextElementSibling !== mine[0]) section.insertBefore(head, mine[0]);
      const isOpen = open.has(key);
      head.classList.toggle("open", isOpen);
      head.setAttribute("aria-expanded", String(isOpen));
      // only when it changes: writing it counts as a page change, which
      // would run this again (and again)
      const count = `${mine.length} task${mine.length > 1 ? "s" : ""}`;
      const countEl = head.querySelector(".bt-tg-count");
      if (countEl.textContent !== count) countEl.textContent = count;
      mine.forEach((r) => r.classList.toggle("bt-task-hidden", !isOpen));
    }
  }

  // ---- Settings → Tasks: a check before a task starts ----------------------
  // Pressing one of this add-on's tasks first asks the add-on whether what it
  // needs is set up (the AI model, the face helper, Apple's scores, the video
  // model, the look-alike scan) - if not, it points to the setup page - and
  // roughly how long it will take. A long one (10 minutes or more) gets a
  // warning: Run now, Add to the nightly run, Don't show this again (for that
  // task, in this browser), or Close. Quick, ready tasks just start.
  const NOWARN_KEY = "bta-task-nowarn";
  // (the tasks were renamed in 1.8: choices saved with the old names still count)
  const TASK_RENAMES = {"Tag pictures: pick the most typical for every tag (replaces yours)": "Tag pictures: pick the most typical for every tag (replaces earlier picks)", "Titles: title scenes without one (AI model)": "Titles: title scenes without one (file name, else AI)", "Titles: title images without one (AI model)": "Titles: title images without one (file name, else AI)", "Tags: tag all scenes and images not done yet (AI model)": "Tags: tag scenes and images not done yet (AI model, skips well-tagged ones)", "Tag pictures: pick the most typical for tags without one": "Tag pictures: pick the most typical for tags without one (by look-alikes)", "Setup check: write a report to the log": "Setup: check everything and write a report", "Nightly jobs: run now": "Schedules: run the nightly jobs now", "After-scan jobs: run now": "Schedules: run the after-scan jobs now", "AI: run tonight's new items now": "Schedules: run tonight's waiting steps for new items now", "Look-alike tags: scan scenes and images": "Tags: scan scenes and images for look-alikes (do this first)", "AI tagging: items with no tags": "Tags: tag scenes and images with no tags (AI model)", "AI tagging: everything not done yet": "Tags: tag scenes and images not done yet (AI model, skips well-tagged ones)", "Look-alike tags: items with no tags": "Tags: tag scenes and images with no tags (look-alikes)", "Body tags: scenes and images": "Tags: add body tags to scenes and images not done yet", "Body tags: clothing from the look (quick)": "Tags: add clothing tags from the look (quick)", "Body tags: check everything again": "Tags: redo body tags on all scenes and images", "Poses: read body poses": "Tags: scan images' body poses for pose suggestions (Mac)", "AI tagging: preview on 10 items (no changes)": "Tags: preview on 10 (AI model, no changes)", "Look-alike tags: preview on 10 items (no changes)": "Tags: preview on 10 (look-alikes, no changes)", "Body tags: preview on 10 items (no changes)": "Tags: preview body tags on 10 (no changes)", "Body tags: preview clothing from the look (no changes)": "Tags: preview clothing tags from the look (no changes)", "Faces: learn from what you've tagged": "Faces: learn more from what you've tagged", "Faces: scenes without performers": "Faces: find performers in scenes without any", "Faces: images without performers": "Faces: find performers in images without any", "Faces: preview on 10 items (no changes)": "Faces: preview on 10 (no changes)", "Video model: download it (for AI markers and positions)": "Markers: download the video model (needed first)", "AI markers: scenes without markers": "Markers: add AI markers to scenes without markers", "AI markers: redo with the newest method": "Markers: redo AI markers with the newest method", "Positions in videos: look at scenes": "Markers: scan scenes for positions (for Review)", "AI markers: preview on 5 scenes (no changes)": "Markers: preview AI markers on 5 scenes (no changes)", "Markers: preview adding their tags to their scenes (no changes)": "Markers: preview adding their tags to scenes (no changes)", "AI titles: scenes without a title": "Titles: title scenes without one (file name, else AI)", "AI titles: images without a title": "Titles: title images without one (file name, else AI)", "AI titles: preview on 10 items (no changes)": "Titles: preview on 10 (AI model, no changes)", "Studios from accounts: also read watermarks with the AI": "Studios: find scenes' studios from accounts and watermarks", "Studios from watermarks: photos without a studio, not in a gallery": "Studios: find images' studios from watermarks (not in galleries)", "Studios from watermarks: photos without a studio, galleries too": "Studios: find images' studios from watermarks (galleries too)", "Links: add account and written links to scenes and photos": "Links: add account and written links to scenes and images", "Studios from accounts: preview on 10 scenes (no changes)": "Studios: preview on 10 scenes (no changes)", "Studios from watermarks: preview on 10 photos without a studio (no changes)": "Studios: preview on 10 images (no changes)", "Tag pictures: most typical one for tags without a picture": "Tag pictures: pick the most typical for tags without one (by look-alikes)", "Tag pictures: most typical one for every tag (replaces existing ones)": "Tag pictures: pick the most typical for every tag (replaces earlier picks)", "Pictures: replace blurry or dark tag pictures": "Tag pictures: replace blurry or dark ones (Mac)", "Pictures: replace blurry, dark or empty marker pictures": "Marker pictures: replace blurry, dark or empty ones (Mac)", "Pictures: aesthetic score and labels": "Image scores: add aesthetic scores and labels (Mac)", "Tag pictures: preview the most typical ones (no changes)": "Tag pictures: preview the most typical (no changes)", "Pictures: preview better tag and marker pictures (no changes)": "Tag & marker pictures: preview replacing blurry ones (Mac, no changes)", "Scene covers: replace low-scoring ones": "Scene covers: replace low-scoring ones (Mac)", "Scene covers: preview on 10 scenes (no changes)": "Scene covers: preview on 10 (Mac, no changes)", "Screenshots: preview cropping to the photo (no changes)": "Screenshots: preview cropping (no changes)", "Performer details: preview on 10 performers (no changes)": "Performer details: preview on 10 (no changes)"};
  const noWarn = () => {
    try { return new Set(JSON.parse(localStorage.getItem(NOWARN_KEY) || "[]").map((t) => TASK_RENAMES[t] || t)); } catch (e) { return new Set(); }
  };
  const setNoWarn = (task) => { try { const n = noWarn(); n.add(task); localStorage.setItem(NOWARN_KEY, JSON.stringify([...n])); } catch (e) { /* this time only */ } };
  const howLong = (sec) => {
    const m = Math.max(1, Math.round(sec / 60));
    if (m < 60) return `about ${m} minute${m === 1 ? "" : "s"}`;
    const hr = Math.floor(m / 60), rest = m % 60;
    if (hr >= 24) return `about ${Math.round(hr / 24 * 10) / 10} days`;
    return `about ${hr} hour${hr === 1 ? "" : "s"}` + (rest >= 5 && hr < 10 ? ` ${rest} min` : "");
  };
  const n0 = (n) => Number(n || 0).toLocaleString();
  let taskBypass = false;

  function gateDialog() {
    let wrap = document.getElementById("bta-gate");
    if (wrap) wrap.remove();
    wrap = document.createElement("div");
    wrap.id = "bta-gate";
    wrap.className = "bta-gate";
    wrap.innerHTML = '<div class="bta-gate-box modal-content" role="dialog" aria-modal="true" aria-labelledby="bta-gate-title"><div class="modal-body bta-gate-in">' +
      '<button type="button" class="bta-gate-x" aria-label="Close">✕</button><h4 id="bta-gate-title"></h4><div class="bta-gate-body"></div>' +
      '<div class="bta-gate-actions"></div></div></div>';
    const close = () => { wrap.remove(); document.removeEventListener("keydown", esc, true); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", esc, true);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
    wrap.querySelector(".bta-gate-x").addEventListener("click", close);
    document.body.appendChild(wrap);
    const button = (label, cls, onClick) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-sm " + cls;
      b.textContent = label;
      b.addEventListener("click", onClick);
      wrap.querySelector(".bta-gate-actions").appendChild(b);
      return b;
    };
    return { wrap, close, button, title: wrap.querySelector("h4"), body: wrap.querySelector(".bta-gate-body") };
  }

  async function taskGate(task, runBtn) {
    const run = () => { taskBypass = true; try { runBtn.click(); } finally { taskBypass = false; } };
    let dlg = null;
    const slow = setTimeout(() => {
      dlg = gateDialog();
      dlg.title.textContent = task;
      dlg.body.textContent = "Checking what this task needs…";
      dlg.button("Close", "btn-secondary", dlg.close);
    }, 400);
    let r;
    try {
      r = await ask({ mode: "task_check", task });
    } catch (e) {
      clearTimeout(slow);
      if (dlg) dlg.close();
      run(); // (the check itself failed: don't stand in the way)
      return;
    }
    clearTimeout(slow);
    if (dlg && !document.body.contains(dlg.wrap)) return; // closed while checking
    const missing = (r.needs || []).filter((n) => !n.ok);
    if (!missing.length && (!r.long || noWarn().has(task))) {
      if (dlg) dlg.close();
      run();
      return;
    }
    if (dlg) dlg.close();
    dlg = gateDialog();
    dlg.title.textContent = task;
    const p = (text, cls) => { const el = document.createElement("p"); if (cls) el.className = cls; el.textContent = text; dlg.body.appendChild(el); return el; };
    if (missing.length) {
      p("This task needs something that isn't set up yet:");
      const ul = document.createElement("ul");
      missing.forEach((m) => {
        const li = document.createElement("li");
        const b = document.createElement("b");
        b.textContent = m.what;
        li.append(b, document.createTextNode(m.fix ? " - " + m.fix : ""));
        ul.appendChild(li);
      });
      dlg.body.appendChild(ul);
      p("The setup page walks you through it, step by step.", "bta-gate-note");
      dlg.button("Open the setup page", "btn-primary", () => { dlg.close(); goTo("/ai-setup"); });
      dlg.button("Close", "btn-secondary", dlg.close);
      return;
    }
    const what = [r.scenes ? `${n0(r.scenes)} scene${r.scenes === 1 ? "" : "s"}` : "",
      r.items ? `${n0(r.items)} ${r.noun || "photos"}` : ""].filter(Boolean).join(" and ");
    p(`This could take a while: ${howLong(r.seconds)}` + (what ? ` for ${what} still to do.` : "."));
    p("It runs in the background (Settings → Tasks shows its progress). You can cancel it there and run it again later - it carries on where it stopped.", "bta-gate-note");
    const chk = document.createElement("label");
    chk.className = "bta-gate-check";
    chk.innerHTML = '<input type="checkbox"> Don’t show this again for this task';
    dlg.body.appendChild(chk);
    const remember = () => { if (chk.querySelector("input").checked) setNoWarn(task); };
    dlg.button("Run now", "btn-primary", () => { remember(); dlg.close(); run(); });
    const night = dlg.button(r.nightly ? `In the nightly run (${r.night_time})` : `Add to the nightly run (${r.night_time})`, "btn-secondary", () => {
      remember();
      night.disabled = true;
      night.textContent = "Adding…";
      ask({ mode: "task_add_nightly", task })
        .then((x) => { night.classList.add("bta-gate-done", "btn-success"); night.classList.remove("btn-primary", "btn-secondary"); night.textContent = `✓ Added - it runs tonight at ${x.night_time}`; setTimeout(dlg.close, 2500); })
        .catch((e) => { night.disabled = false; night.textContent = "Couldn't add it: " + e.message; });
    });
    if (r.nightly) night.disabled = true;
    dlg.button("Close", "btn-secondary", dlg.close);
  }

  document.addEventListener("click", (e) => {
    if (taskBypass || !location.pathname.startsWith("/settings")) return;
    const btn = e.target instanceof Element && e.target.closest(".setting button");
    const row = btn && btn.closest(".setting");
    const h3 = row && row.querySelector(":scope > div > h3");
    if (!h3 || !GROUP_NAMES.has(h3.textContent.trim())) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    taskGate(h3.textContent.trim(), btn);
  }, true);

  // ---- Settings → Plugins: this add-on's settings in sections --------------
  // Stash lists plugin settings alphabetically by their internal key, which
  // scatters related ones. Each setting row's id is plugin-<id>-<key>, so they
  // are put in sections here by display order alone (CSS order; Stash's own
  // elements aren't moved) under headings; the night time and job lists are
  // set on the jobs page, so they're replaced by a link to it.
  function openSemanticTagManager() {
    if (document.querySelector(".bta-semantic-tags-overlay")) return;
    const overlay = document.createElement("div");
    overlay.className = "bta-semantic-tags-overlay";
    overlay.setAttribute("role", "presentation");
    const panel = document.createElement("section");
    panel.className = "bta-semantic-tags-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "bta-semantic-tags-title");
    const title = document.createElement("h2");
    title.id = "bta-semantic-tags-title";
    title.textContent = "Text Semantics tag eligibility";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "bta-semantic-tags-close";
    close.textContent = "Close";
    const intro = document.createElement("p");
    intro.className = "bta-semantic-tags-intro";
    intro.textContent = "Automatic follows caption coverage. Include and Exclude are your choices. Automatic excludes tags when fewer than 25% of their tagged images are marked text_extracted=True; tags with no tagged images are excluded until coverage exists.";
    const toolbar = document.createElement("div");
    toolbar.className = "bta-semantic-tags-toolbar";
    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = "Find a tag";
    search.setAttribute("aria-label", "Find a tag");
    const filter = document.createElement("select");
    filter.setAttribute("aria-label", "Filter by effective state");
    for (const [value, label] of [["all", "All tags"], ["included", "Included"], ["excluded", "Excluded"], ["pending", "Waiting for evaluation"]]) {
      const option = document.createElement("option"); option.value = value; option.textContent = label; filter.appendChild(option);
    }
    toolbar.append(search, filter);
    const status = document.createElement("div");
    status.className = "bta-semantic-tags-status";
    status.setAttribute("role", "status");
    const rows = document.createElement("div");
    rows.className = "bta-semantic-tags-rows";
    panel.append(title, close, intro, toolbar, status, rows);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    let data = { items: [], ready: false }, closed = false;
    const closePanel = () => {
      if (closed) return;
      closed = true;
      document.removeEventListener("keydown", onKey);
      overlay.remove();
    };
    const onKey = (event) => { if (event.key === "Escape") closePanel(); };
    close.addEventListener("click", closePanel);
    overlay.addEventListener("click", (event) => { if (event.target === overlay) closePanel(); });
    document.addEventListener("keydown", onKey);
    const render = () => {
      rows.replaceChildren();
      const query = search.value.trim().toLocaleLowerCase();
      const matches = data.items.filter((item) => {
        if (query && !item.name.toLocaleLowerCase().includes(query)) return false;
        if (filter.value === "included" && !item.enabled) return false;
        if (filter.value === "excluded" && item.enabled) return false;
        if (filter.value === "pending" && item.evaluated) return false;
        return true;
      });
      const shown = matches.slice(0, 120);
      status.textContent = !data.ready
        ? "Run Text Semantics evaluation to calculate automatic caption coverage. Explicit choices take effect once a tag has a semantic profile. " + matches.length + " matching tag(s)."
        : `Showing ${shown.length} of ${matches.length} matching tag(s).`;
      for (const item of shown) {
        const row = document.createElement("div"); row.className = "bta-semantic-tags-row";
        const detail = document.createElement("div"); detail.className = "bta-semantic-tags-detail";
        const name = document.createElement("strong"); name.textContent = item.name;
        const coverage = document.createElement("span"); coverage.className = "bta-semantic-tags-coverage";
        coverage.textContent = item.evaluated
          ? `${item.extracted_count} of ${item.image_count} tagged images have extracted text`
          : "Caption coverage not evaluated";
        const reason = document.createElement("span"); reason.className = "bta-semantic-tags-reason"; reason.textContent = item.reason;
        detail.append(name, coverage, reason);
        const select = document.createElement("select");
        select.setAttribute("aria-label", `Eligibility for ${item.name}`);
        for (const [value, label] of [["automatic", "Automatic"], ["include", "Include"], ["exclude", "Exclude"]]) {
          const option = document.createElement("option"); option.value = value; option.textContent = label; select.appendChild(option);
        }
        select.value = item.choice;
        select.addEventListener("change", async () => {
          const choice = select.value;
          select.disabled = true;
          status.textContent = `Saving ${item.name}…`;
          try {
            await ask({ mode: "semantic_tag_state", tag_id: item.id, name: item.name, choice });
            item.choice = choice;
            if (choice === "include") item.enabled = true;
            else if (choice === "exclude") item.enabled = false;
            else item.enabled = item.evaluated && !item.low_coverage;
            item.reason = choice === "include" ? "Included by you." : choice === "exclude" ? "Excluded by you."
              : !item.evaluated ? "Waiting for Text Semantics evaluation to measure caption coverage."
                : item.low_coverage ? "Excluded automatically: fewer than 25% of tagged images are marked text_extracted=True."
                  : "Included automatically: meets the caption-coverage rule.";
            render();
          } catch (error) {
            status.textContent = `Could not save ${item.name}: ${error.message}`;
            select.disabled = false;
            select.value = item.choice;
          }
        });
        row.append(detail, select); rows.appendChild(row);
      }
    };
    search.addEventListener("input", render);
    filter.addEventListener("change", render);
    status.textContent = "Loading tag states…";
    ask({ mode: "semantic_tag_states" }).then((result) => {
      data = result || data;
      render();
    }).catch((error) => { status.textContent = `Could not load tag states: ${error.message}`; });
    close.focus();
  }

  const SETTING_SECTIONS = [
    ["Setup", ["aiOllamaUrl", "aiModel", "faceHelperUrl", "welcomeOff"]],
    ["Top bar", ["hideNavReview", "hideNavSearch"]],
    ["New items", ["aiAuto", "aiNewAll", "aiTitleKinds", "aiNewDetails", "aiNewPhotoStudios", "aiNightly"]],
    ["Tags", ["aiTagKinds", "aiTagCount", "aiMaxTags", "aiSkipTagged", "aiIncludeOrganized", "aiNoAutoTag", "aiLookSuggest", "aiLookAim", "tagSkipTags", "tagChildNoTeach", "tagNoContext", "aiPickSupport", "tagWeightLook", "tagWeightPerformer", "tagWeightGallery", "tagWeightTogether", "tagWeightStudio", "tagContextLookMin", "tagParentOnly", "tagStrict", "tagNeedsPerformer", "tagNeedsGallery", "tagNeedsContext", "tagNeedsContextFrom", "reviewTagOrder", "reviewSemanticOrder", "reviewBatchMax", "tagSynonyms"]],
    ["Text Semantics", ["embedding_model", "sound_alike_min_caption_chars", "text_semantics_child_no_teach", "sound_alike_medium_threshold", "sound_alike_high_threshold", "max_suggestions_per_image", "text_semantics_translate", "text_semantics_target_language", "overwrite_captions", "text_semantics_max_dimension", "text_semantics_min_characters", "textSemanticsOcrUrl", "visual_text_heavy_caption_chars"]],
    ["Faces", ["faceAutoAssign", "faceOnlyFavourites", "faceMinItems", "faceSkipTags", "faceAutoMin", "faceSuggestMin", "faceLookSuggest", "faceLookAgree", "faceLookAgreeAdd", "faceLookAddAnyway"]],
    ["Markers & poses", ["aiMarkerTag", "aiMarkerNoStart", "markerTagsStayOnMarker", "poseTags"]],
    ["Scene covers", ["coverReplaceScraped", "coverReplacePicked", "coverReplaceOrganized"]],
  ];
  const SETTINGS_ON_JOBS_PAGE = ["aiNightTime", "aiTimeZone", "nightJobs", "afterScanJobs"];
  function arrangeSettings() {
    if (!location.pathname.startsWith("/settings")) return;
    const rowOf = (k) => {
      let e = document.getElementById(`plugin-${PLUGIN_ID}-${k}`);
      while (e && e.parentElement && !e.parentElement.classList.contains("plugin-settings")) e = e.parentElement;
      return e && e.parentElement ? e : null;
    };
    const first = rowOf("aiModel");
    const box = first && first.parentElement;
    if (!box || box.dataset.btaArranged === "1") return;
    box.dataset.btaArranged = "1";
    box.classList.add("bta-settings-arranged");
    const head = (text, order, extra, help) => {
      const d = document.createElement("div");
      d.className = "bta-settings-head";
      d.style.order = String(order);
      d.textContent = text;
      if (help) {
        const a = document.createElement("a");
        a.className = "bta-help-link";
        a.href = help;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "? Help";
        a.title = "What these settings do (opens the docs)";
        d.appendChild(a);
      }
      if (extra) d.appendChild(extra);
      box.appendChild(d);
    };
    SETTING_SECTIONS.forEach(([title, keys], i) => {
      head(title, i * 100, null, docsUrl("settings-reference.md", docsAnchor(`AI add-on: ${title}`)));
      keys.forEach((k, j) => {
        const row = rowOf(k);
        if (row) row.style.order = String(i * 100 + j + 1);
      });
      if (title === "Text Semantics") {
        const row = document.createElement("div");
        row.className = "bta-semantic-tags-setting";
        row.style.order = String(i * 100 + keys.length + 1);
        const copy = document.createElement("div");
        copy.className = "bta-semantic-tags-setting-copy";
        const label = document.createElement("strong");
        label.textContent = "Text Semantics: tag eligibility";
        const description = document.createElement("span");
        description.textContent = "Choose which tags can appear in semantic suggestions.";
        copy.append(label, description);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-secondary bta-semantic-tags-open";
        button.textContent = "Manage";
        button.addEventListener("click", openSemanticTagManager);
        row.append(copy, button);
        box.appendChild(row);
      }
    });
    // anything not listed (e.g. a new setting): at the end, still visible
    [...box.children].forEach((c) => { if (!c.style.order) c.style.order = "9000"; });
    SETTINGS_ON_JOBS_PAGE.forEach((k) => {
      const row = rowOf(k);
      if (row) row.style.display = "none";
    });
    const a = document.createElement("a");
    a.href = "/ai-nightly";
    a.className = "bta-settings-jobs";
    a.textContent = "🌙 Night time, time zone and what runs at night and after a scan: on the Nightly & after-scan jobs page";
    a.addEventListener("click", (e) => { e.preventDefault(); goTo("/ai-nightly"); });
    head("Schedules", SETTING_SECTIONS.length * 100, a);
  }

  // "Setup & troubleshooting" links: above this add-on's tasks (Settings →
  // Tasks) and under its settings (Settings → Plugins)
  function setupLinks() {
    if (!location.pathname.startsWith("/settings")) return;
    const make = (where) => {
      const a = document.createElement("a");
      a.href = SETUP_PAGE;
      a.className = "bta-setup-link";
      a.dataset.where = where;
      a.innerHTML = '<span aria-hidden="true">🩺</span> <b>Setup &amp; troubleshooting</b><span> - check the AI model, face helper and scans, with fixes for common problems</span>';
      a.addEventListener("click", (e) => { e.preventDefault(); goTo(SETUP_PAGE); });
      return a;
    };
    // tasks: before the first of our task groups
    const first = document.querySelector('.bt-task-group[data-group="ai-night"], .bt-task-group[data-group^="ai-"]');
    if (first && !document.querySelector('.bta-setup-link[data-where="tasks"]')) {
      first.parentElement.insertBefore(make("tasks"), first);
      const n = document.createElement("a");
      n.href = "/ai-nightly";
      n.className = "bta-setup-link";
      n.dataset.where = "tasks-night";
      n.innerHTML = '<span aria-hidden="true">🌙</span> <b>Nightly &amp; after-scan jobs</b><span> - pick which tasks (Stash\'s and plugins\') run every night and after a scan</span>';
      n.addEventListener("click", (e) => { e.preventDefault(); goTo("/ai-nightly"); });
      first.parentElement.insertBefore(n, first);
      const t = document.createElement("a");
      t.href = "/ai-tag-health";
      t.className = "bta-setup-link";
      t.dataset.where = "tasks-health";
      t.innerHTML = '<span aria-hidden="true">🏷</span> <b>Healthy tags</b><span> - what skews tag suggestions in your library, why a tag isn\'t suggested, and tips</span>';
      t.addEventListener("click", (e) => { e.preventDefault(); goTo("/ai-tag-health"); });
      first.parentElement.insertBefore(t, first);
    }
    // plugins: under our plugin's name
    if (/[?&]tab=plugins/.test(location.search) && !document.querySelector('.bta-setup-link[data-where="plugins"]')) {
      // the plugin's row (its name) at the top of its collapsible group
      const head = [...document.querySelectorAll(".setting-group .setting > div > h3")]
        .find((e) => /Better (Organizing|Tagging) AI Add-on/.test(e.textContent || ""));
      const row = head && head.closest(".setting");
      if (row) row.after(make("plugins"));
    }
  }

  new MutationObserver(() => {
    if (titleTimer) return; // (at most every 200 ms, even on a page that never stops changing)
    titleTimer = setTimeout(() => {
      titleTimer = null;
      checkTitles();
      checkDetails();
      checkTagPage();
      checkCovers();
      checkProfiles();
      checkPerformerForm();
      checkPerformerPage();
      groupTasks();
      setupLinks();
      arrangeSettings();
    }, 200);
  }).observe(document.body, { childList: true, subtree: true });

  // ---- Tags list: "Most typical picture (AI)" in the ••• menu --------------
  // For the selected tags: the scene or photo that looks most like everything
  // else with that tag (one no other tag has), set as the tag's picture. The
  // cards update straight away.
  const typical = { request: null, listeners: new Set() };

  function TypicalHost() {
    const Toast = api.hooks.useToast();
    React.useEffect(() => {
      const run = async (ids) => {
        let changed = 0, same = 0, few = 0, taken = 0;
        if (ids.length > 1) Toast.success(`Finding the most typical pictures for ${ids.length} tags…`);
        for (const id of ids) {
          const cards = [...document.querySelectorAll(".tag-card")].filter((c) =>
            c.querySelector(`a[href="/tags/${id}"], a[href^="/tags/${id}?"]`)
          );
          cards.forEach((c) => c.classList.add("pts-repicking"));
          try {
            const r = (await ask({ mode: "typical_one", tag_id: String(id) })) || {};
            if (r.changed && r.link) {
              changed++;
              // (the add-on's link says localhost: keep this page's address)
              let link = r.link;
              try { const u = new URL(r.link, location.origin); link = u.pathname + u.search; } catch (e) { /* as is */ }
              cards.forEach((c) => c.querySelectorAll("img.tag-card-image").forEach((img) => (img.src = link)));
            } else if (r.reason === "same") same++;
            else if (r.reason === "few") few++;
            else taken++;
          } catch (e) {
            taken++;
            console.warn("[Better Organizing AI] typical picture failed", e);
          }
          cards.forEach((c) => c.classList.remove("pts-repicking"));
        }
        const s = (n) => (n === 1 ? "" : "s");
        const notes = [];
        if (same) notes.push(`${same} already had ${same === 1 ? "it" : "theirs"}`);
        if (few) notes.push(`${few} ${few === 1 ? "is" : "are"} on too few scanned items (run "Tags: scan scenes and images for look-alikes (do this first)")`);
        if (taken) notes.push(`${taken} had no typical picture of ${taken === 1 ? "its" : "their"} own left`);
        if (changed) Toast.success(`Most typical picture set for ${changed} tag${s(changed)}` + (notes.length ? ` (${notes.join("; ")})` : ""));
        else if (same && !few && !taken) Toast.success(ids.length === 1 ? "This tag already has its most typical picture" : "These tags already have their most typical pictures");
        else Toast.error(new Error(notes.join("; ") || "No typical picture found"));
      };
      const fn = () => {
        const ids = typical.request;
        typical.request = null;
        if (ids && ids.length) run(ids);
      };
      typical.listeners.add(fn);
      return () => typical.listeners.delete(fn);
    }, []);
    return null;
  }

  // ---- Review page (/review; /faces is its Faces tab) -----------------------
  // Strong face matches across the library, one at a time: swipe right (or
  // "Yes") to add the performer, left ("Not them") to never suggest it
  // again, or skip. Undo takes the last answer back. ?performer=ID for just
  // one performer (the "Review one by one" link on their page).
  const REVIEW_PATH = "/faces";   // the Faces tab (kept for "Review one by one" links)
  const REVIEW_PAGE = "/review";  // ?mode=faces | tags
  const NUDGE_MIN_NO = 20, NUDGE_SHARE = 0.4, NUDGE_SECS = 12;  // (Review: "a lot of No's" - 20+ and 40%+ of the answers)
  const goTo = (path) => {
    window.history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };
  // (links to Stash pages in Review are real links: a plain click opens the page here (Back comes back to Review);
  // cmd / ctrl / shift-click, a middle click or "Open in new tab" are left to the browser - asked on the forum,
  // 2026-12-10. plainClick: true when it's a plain click, which it then takes over.)
  // (the name in a Review card's question - "Is this <b>Melissa M</b>?" - links to its page, like the picture next to it)
const linkName = (parts, href) => parts.map((x, i) => (href && x && x.type === "b"
  ? h("a", {
      key: "qn" + i, href, className: "bta-fr-q-name", title: "See their page", draggable: false,
      onPointerDown: (e) => e.stopPropagation(),
      onClick: (e) => { if (plainClick(e)) { reviewReturn = href; goTo(href); } },
    }, x)
  : x));
const plainClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
    e.preventDefault();
    return true;
  };
  const FACE_ICON =
    '<svg class="svg-inline--fa nav-menu-icon d-block d-xl-inline mb-2 mb-xl-0" viewBox="0 0 24 24" width="1em" height="1em" ' +
    'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/>' +
    '<circle cx="12" cy="10" r="3"/><path d="M7.5 17.5c1-2 2.6-3 4.5-3s3.5 1 4.5 3"/></svg>';

  // Check cards: a tag, performer or gallery ("t" / "p" / "g") on an item
  const CHECK_FIELD = { t: "tag_ids", p: "performer_ids", g: "gallery_ids" };
  const checkAvatar = (what, id) => (what === "t" ? `/tag/${id}/image` : what === "g" ? `/gallery/${id}/cover` : `/performer/${id}/image`);

  // what each tab asks for, and what Yes / Not them / Undo do
  const REVIEW_MODES = {
    faces: {
      label: "Faces",
      param: "performer",
      load: (only, skip) => ask({ mode: "face_review", performer: only || null, limit: 40, skip, favourites: (new URLSearchParams(location.search).get("fav") === "1") }),  // (never kept)
      keyOf: (it) => `${it.kind}:${it.id}:${it.performer}`,
      yes: async (it) => {
        await setOnItem(it, "performer_ids", it.performer, "ADD");
        ask({ mode: "face_confirm", performer: it.performer, emb: it.emb }).catch(() => {});
      },
      no: (it) => ask({ mode: "face_reject", performer: it.performer, key: `${it.kind}:${it.id}` }),
      undoYes: (it) => setOnItem(it, "performer_ids", it.performer, "REMOVE"),
      undoNo: (it) => ask({ mode: "face_unreject", performer: it.performer, key: `${it.kind}:${it.id}` }),
      avatar: (it) => `/performer/${it.performer}/image`,
      page: (it) => `/performers/${it.performer}`,
      question: (it) => ["Is this ", h("b", null, it.name), "?"],
      // (besides face matches: items a performer you have is most likely in for another reason - their account's
      //  studio, a group of look-alikes they're on - with why, and a face score only when there's a face to compare)
      meta: (it, pct) => it.why ? [it.score != null ? `${pct(it.score)} alike` : "", it.why].filter(Boolean).join(" · ") :
        `${pct(it.score)} alike` +
        (it.kind === "scene"
          ? (it.times && it.times.length ? ` · seen at ${it.times.map(clock).join(", ")}`
             : ` · best match in ${it.pictures} frame${it.pictures === 1 ? "" : "s"}`)
          : "") +
        ` · next closest ${pct(it.rival)}`,
      extra: (it) => (it.others ? ` · has ${it.others} other performer${it.others === 1 ? "" : "s"}` : ""),
      noLabel: "✕ Not them", yesLabel: "✓ Yes, add", noStamp: "NOT THEM",
      empty: "No strong face matches left. Run \"Faces: scan scenes and images\" after adding new items, or \"Faces: learn performers' faces\" after adding performers.",
      filterLabel: "Just one performer",
    },
    tags: {
      label: "Tags",
      param: "tag",
      load: (only, skip, fresh) => ask({ mode: "tag_review", tag: only || null, limit: 40, skip, fresh: !!fresh, ...(tagOrder ? { order: tagOrder } : {}) }),
      keyOf: (it) => `${it.kind}:${it.id}:${it.tag}`,
      yes: (it) => setOnItem(it, "tag_ids", it.tag, "ADD"),
      no: (it) => ask({ mode: "tag_review_answer", key: `${it.kind}:${it.id}`, tag: it.tag, no: true }),
      undoYes: async (it) => {
        await setOnItem(it, "tag_ids", it.tag, "REMOVE");
        if (it.for_scene) {
          // (the scene didn't have it: Stash's hook added it, maybe a moment later)
          const off = () => setOnItem({ kind: "scene", id: it.scene }, "tag_ids", it.tag, "REMOVE");
          await off();
          setTimeout(off, 4000);
        }
      },
      undoNo: (it) => ask({ mode: "tag_review_answer", key: `${it.kind}:${it.id}`, tag: it.tag, no: false }),
      avatar: (it) => `/tag/${it.tag}/image`,
      page: (it) => `/tags/${it.tag}`,
      question: (it) => [it.kind === "marker" ? "Tag this marker " : "Tag it ", h("b", null, it.name), "?"],
      meta: (it, pct) => [it.near ? `${pct(it.score)} sure · ${it.near} of its 20 closest look-alikes have it` : "",
        it.frames ? `seen in ${it.frames} of ${it.looked} video frames` + (it.times && it.times.length ? ` · at ${it.times.map(clock).join(", ")}` : "") : "",
        it.scene_has ? "its scene has this tag" : "", it.why || "", it.aesthetic != null ? `looks ${it.aesthetic}/100` : ""]
        .filter(Boolean).join(" · "),
      tileMeta: (it, pct) => [it.near ? `${pct(it.score)} · ${it.near}/20 look-alikes` : "",
        it.frames ? `▶ ${it.frames}/${it.looked} frames` : "", it.scene_has ? "scene has it" : "", it.why ? (/^only \d+ of your pictures (has|have) this tag/.test(it.why) ? "rare tag" : "near-miss") : ""].filter(Boolean).join(" · "),
      extra: (it) => ` · has ${it.tags} tag${it.tags === 1 ? "" : "s"}`,
      noLabel: "✕ No", yesLabel: "✓ Yes, add", noStamp: "NO",
      empty: "No confident tags left. New ones show up after \"Tags: scan scenes and images for look-alikes (do this first)\" and as you tag more.",
      filterLabel: "Just one tag",
    },
    // what's already on items that might not belong: a tag look-alikes say
    // doesn't fit, a performer whose face isn't in it. Right = it fits
    // (keep), left = take it off.
    check: {
      label: "Check",
      param: "none",
      load: (only, skip, fresh) => ask({ mode: "check", limit: 40, skip, fresh: !!fresh, only: REVIEW_MODES._checkOnly }),
      keyOf: (it) => `${it.kind}:${it.id}:${it.what}:${it.target}`,
      yes: (it) => ask({ mode: "check_answer", key: `${it.kind}:${it.id}`, what: `${it.what}:${it.target}`, keep: true }),
      // taking a tag off also remembers it for that item, so no task puts it back
      no: async (it) => {
        await setOnItem(it, CHECK_FIELD[it.what], it.target, "REMOVE");
        if (it.what === "t") await ask({ mode: "tag_review_answer", key: `${it.kind}:${it.id}`, tag: it.target, no: true });
      },
      undoYes: (it) => ask({ mode: "check_answer", key: `${it.kind}:${it.id}`, what: `${it.what}:${it.target}`, keep: false }),
      undoNo: async (it) => {
        await setOnItem(it, CHECK_FIELD[it.what], it.target, "ADD");
        if (it.what === "t") await ask({ mode: "tag_review_answer", key: `${it.kind}:${it.id}`, tag: it.target, no: false });
      },
      avatar: (it) => checkAvatar(it.what, it.target),
      page: (it) => (it.what === "t" ? `/tags/${it.target}` : it.what === "g" ? `/galleries/${it.target}` : `/performers/${it.target}`),
      question: (it) => (it.what === "t" ? ["Does ", h("b", null, it.name), " fit?"]
        : it.what === "g" ? ["Does it belong in ", h("b", null, it.name), "?"] : ["Is ", h("b", null, it.name), " in this?"]),
      meta: (it) => (it.what === "t" ? `${it.score}% of its 20 closest look-alikes have it`
        : it.what === "g" ? `${it.score}% of its 20 closest look-alikes are in it` : "No face found in it looks like them"),
      extra: () => "",
      noLabel: "✕ Remove", yesLabel: "✓ It fits", noStamp: "REMOVE", yesStamp: "FITS",
      listNo: "✕ Remove", listYes: "✓ Fits",
      empty: "Nothing looks out of place. New ones show up as you tag (and after scans).",
      filterLabel: "",
    },
    // people seen in several items whose face matches no performer
    new: {
      label: "New",
      param: "none",
      load: (only, skip, fresh) => ask({ mode: "new_performers", limit: 30, skip, fresh: !!fresh }),
      keyOf: (it) => it.sig,
      yes: async (it) => {
        if (it._existing) {
          await setOnKeys(it.keys, "performer_ids", it._existing.id, "ADD");
          (it.faces || []).slice(0, 5).forEach((emb) =>
            ask({ mode: "face_confirm", performer: it._existing.id, emb }).catch(() => {}));
          return;
        }
        if (it.type === "assign") {
          await setOnKeys(it.missing, "performer_ids", it.performer.id, "ADD");
          (it.faces || []).slice(0, 5).forEach((emb) =>
            ask({ mode: "face_confirm", performer: it.performer.id, emb }).catch(() => {}));
          return;
        }
        const name = (it._name || "").trim();
        if (!name) throw new Error("give them a name first");
        const input = { ...(it.details || {}), ...(it._details || {}), name };
        if (it.details && it.details.urls && it._details && it._details.urls) input.urls = [...new Set([...it.details.urls, ...it._details.urls])];
        if (!(input.tag_ids || []).length) delete input.tag_ids;
        // profile picture: the first one shown that wasn't left out
        const kept = new Set(it.keys);
        const pic = it.samples.find((x) => kept.has(`${x.kind}:${x.id}`)) ||
          (it.all || []).find((x) => kept.has(x.key));
        const image = await pictureData(pic);
        if (image) input.image = image;
        const d = await gql("mutation ($i: PerformerCreateInput!) { performerCreate(input: $i) { id } }", { i: input });
        it._created = d.performerCreate.id;
        await setOnKeys(it.keys, "performer_ids", it._created, "ADD");
        // learn their face now (from the new profile picture), quietly
        ask({ mode: "faces_learn" }).catch(() => {});
      },
      no: (it) => ask({ mode: "new_perf_answer", keys: it.keys, no: true }),
      undoYes: async (it) => {
        if (it._existing) return setOnKeys(it.keys, "performer_ids", it._existing.id, "REMOVE");
        if (it.type === "assign") return setOnKeys(it.missing, "performer_ids", it.performer.id, "REMOVE");
        if (!it._created) return;
        await setOnKeys(it.keys, "performer_ids", it._created, "REMOVE");
        await gql("mutation ($i: PerformerDestroyInput!) { performerDestroy(input: $i) }", { i: { id: it._created } });
        it._created = null;
      },
      undoNo: (it) => ask({ mode: "new_perf_answer", keys: it.keys, no: false }),
      empty: "No new faces seen in 3 or more items, and no account studios with videos nobody is on. New ones show up after \"Faces: scan scenes and images\" and \"Studios: find scenes' studios from accounts and watermarks\".",
      filterLabel: "",
    },
    // studios to merge (misread names), delete (junk ones from watermarks)
    // or add (account names read once, galleries whose others have one)
    studios: {
      label: "Studios",
      param: "none",
      load: (only, skip) => ask({ mode: "studio_review", limit: 30, skip, kinds: REVIEW_MODES._studioKinds }),
      keyOf: (it) => it.sig,
      yes: async (it) => {
        const data = it.type === "merge" ? { keep: it._keep, others: it._others, name: it._name }
          : it.type === "delete" ? { id: it.studios[0].id }
          : it.type === "join" ? { studio: it.studio.id, keys: it.keys, pending: it.pending || null, alias: it._alias || null }
          : { name: it._name, platform: it.platform || null, keys: it.keys, pending: it.pending || null };
        it._undo = await ask({ mode: "studio_apply", action: it.type, data });
      },
      no: (it) => ask({ mode: "studio_apply", action: "no", data: { sig: it.sig } }),
      undoYes: (it) => ask({ mode: "studio_undo", undo: it._undo }),
      undoNo: (it) => ask({ mode: "studio_undo", undo: { action: "no", sig: it.sig } }),
      empty: "Nothing to tidy up. New ones show up after \"Studios from watermarks\" runs.",
      loading: "Looking for studios to tidy up…",
      filterLabel: "",
    },
    // tags: pictures that look alike with no tag yet (New), and tags to merge
    // or nest (Similar)
    tagtidy: {
      label: "Tags",
      param: "none",
      load: (only, skip, fresh) => ask({ mode: REVIEW_MODES._tidyMode, limit: 30, skip, fresh: !!fresh }),
      keyOf: (it) => it.sig,
      yes: async (it) => {
        const data = it.type === "tagmerge" || it.type === "perfmerge" ? { keep: it._keep, others: it._others, name: it._name }
          : it.type === "tagsub" ? { child: it.child.id, parent: it.parent.id }
          : it.type === "tagjoin" ? { tag: it._tag.id, keys: it.keys, source: it.source }
          : { name: it._name, keys: it.keys, source: it.source };
        it._undo = await ask({ mode: "tag_tidy_apply", action: it.type, data });
      },
      no: (it) => ask({ mode: "tag_tidy_apply", action: "no", data: { sig: it.sig } }),
      undoYes: (it) => it.type === "perfmerge"
        ? Promise.reject(new Error("A performer merge can't be undone in Stash."))
        : ask({ mode: "tag_tidy_undo", undo: it._undo }),
      undoNo: (it) => ask({ mode: "tag_tidy_undo", undo: { action: "no", sig: it.sig } }),
      empty: "Nothing to suggest.",
      loading: "Looking through your tags…",
      filterLabel: "",
    },
    // photos to add to a gallery, details a gallery is missing, new galleries
    galleries: {
      label: "Galleries",
      param: "none",
      load: (only, skip, fresh) => ask({ mode: "gallery_review", limit: 30, skip, fresh: !!fresh, kinds: REVIEW_MODES._galleryKinds }),
      keyOf: (it) => it.sig,
      yes: async (it) => {
        const data = it.type === "gjoin" ? { gallery: it.gallery.id, keys: it.keys }
          : it.type === "gdetails" ? { gallery: it.gallery.id, performers: it._performers, studio: it._studio }
          : { name: it._name, keys: it.keys, studio: it._studio, performers: it._performers };
        it._undo = await ask({ mode: "gallery_apply", action: it.type, data });
      },
      no: (it) => ask({ mode: "gallery_apply", action: "no", data: { sig: it.sig } }),
      undoYes: (it) => ask({ mode: "gallery_undo", undo: it._undo }),
      undoNo: (it) => ask({ mode: "gallery_undo", undo: { action: "no", sig: it.sig } }),
      empty: "Nothing to suggest.",
      loading: "Looking through your galleries…",
      filterLabel: "",
    },
  };
  // The tabs: what's reviewed (Faces, Tags, Studios), and under each what to
  // do - Suggested (add what's likely missing), Check (what's on items or
  // studios that may be wrong), New (performers / studios you don't have yet).
  // Each action is one of the modes above, set up for that tab.
  const ACTIONS = {
    faces: { ...REVIEW_MODES.faces, base: "faces", label: "Suggested" },
    faces_check: { ...REVIEW_MODES.check, base: "check", label: "Check", checkOnly: "p",
      empty: "No performer looks out of place. New ones show up after face scans." },
    new: { ...REVIEW_MODES.new, base: "new", label: "New", card: true },
    tags: { ...REVIEW_MODES.tags, base: "tags", label: "Suggested" },
    tags_semantics: { ...REVIEW_MODES.tags, base: "tags", label: "Suggested",
      keyOf: (it) => `${it.kind}:${it.id}:${it.tag}`,
      load: (only, skip, fresh, refreshBackground) => ask({ mode: "semantic_review", tag: only || null, limit: 40, skip,
        refresh_background: !!refreshBackground,
        ...(semanticOrder ? { order: semanticOrder } : {}) }),
      batchLoad: (gid, fresh, skip, refreshBackground) => ask({ mode: "semantic_review", tag: gid, limit: 400, skip,
        refresh_background: !!refreshBackground,
        ...(semanticOrder ? { order: semanticOrder } : {}) }),
      yes: async (it) => {
        await setOnItem(it, "tag_ids", it.tag, "ADD");
        await ask({ mode: "text_semantics_feedback", image_id: it.id, tag_id: it.tag, action: "yes" });
      },
      listYes: (it) => setOnItem(it, "tag_ids", it.tag, "ADD"),
      no: (it) => ask({ mode: "text_semantics_feedback", image_id: it.id, tag_id: it.tag, action: "no" }),
      excludeTag: (it) => ask({ mode: "semantic_tag_state", tag_id: it.tag, name: it.name, choice: "exclude" }),
      undoYes: async (it) => {
        await setOnItem(it, "tag_ids", it.tag, "REMOVE");
        await ask({ mode: "text_semantics_feedback", image_id: it.id, tag_id: it.tag, action: "undo_yes" });
      },
      undoNo: (it) => ask({ mode: "text_semantics_feedback", image_id: it.id, tag_id: it.tag, action: "undo_no" }),
      handlesBatch: true,
      batchAnswer: async (kind, items, selected, keyOf) => {
        const yes = kind === "yes" ? items.filter((it) => !selected.has(keyOf(it))) : [];
        const no = kind === "yes" ? items.filter((it) => selected.has(keyOf(it))) : kind === "none" ? items : [];
        if (yes.length) await setOnKeys(yes.map((it) => `${it.kind}:${it.id}`), "tag_ids", yes[0].tag, "ADD");
        if (yes.length || no.length) {
          await ask({ mode: "text_semantics_feedback", decisions: [
            ...yes.map((it) => ({ image_id: it.id, tag_id: it.tag, action: "yes" })),
            ...no.map((it) => ({ image_id: it.id, tag_id: it.tag, action: "no" })),
          ] });
        }
        const added = yes.map((it) => ({ image_id: String(it.id), tag_id: String(it.tag) }));
        const rejected = no.map((it) => ({ image_id: String(it.id), tag_id: String(it.tag) }));
        return { added, rejected, removed: rejected, kept: added,
          counts: { yes: added.length, no: rejected.length } };
      },
      batchUndo: async (batch) => {
        if (batch.added.length) {
          const ids = batch.added.map((it) => `image:${it.image_id}`);
          await setOnKeys(ids, "tag_ids", batch.added[0].tag_id, "REMOVE");
        }
        const decisions = [
          ...batch.added.map((it) => ({ ...it, action: "undo_yes" })),
          ...batch.rejected.map((it) => ({ ...it, action: "undo_no" })),
        ];
        if (decisions.length) await ask({ mode: "text_semantics_feedback", decisions });
      },
      meta: (it) => [it.sound_alike_tier ? `${it.sound_alike_tier} | cosine ${Number(it.sound_alike_cosine).toFixed(2)}` : "",
        it.rationale || "", it.semantic_language ? `caption language: ${it.semantic_language}` : ""].filter(Boolean).join(" | "),
      tileMeta: (it) => [it.sound_alike_tier ? `${it.sound_alike_tier} | ${Number(it.sound_alike_cosine).toFixed(2)}` : "", it.rationale || ""].filter(Boolean).join(" | "),
      empty: "No text-semantic suggestions yet. Run Text Semantics: evaluate image captions for tags after extracting captions." },
    tags_semantics_check: { ...REVIEW_MODES.check, base: "check", label: "Check", checkOnly: "s",
      load: (only, skip) => ask({ mode: "semantic_check_review", limit: 40, skip, order: semanticCheckOrder || "bad" }),
      batchLoad: (gid, fresh, skip) => ask({ mode: "semantic_check_review", group: gid || null, limit: 400, skip,
        order: semanticCheckOrder || "bad" }),
      no: async (it) => {
        await setOnItem(it, "tag_ids", it.target, "REMOVE");
        await ask({ mode: "text_semantics_feedback", image_id: it.id, tag_id: it.target, action: "no" });
      },
      undoNo: async (it) => {
        await setOnItem(it, "tag_ids", it.target, "ADD");
        await ask({ mode: "text_semantics_feedback", image_id: it.id, tag_id: it.target, action: "undo_no" });
      },
      question: (it) => ["Does ", h("b", null, it.name), " fit this image?"],
      meta: (it) => it.why || "",
      empty: "No assigned tags look semantically out of place. Run Text Semantics: evaluate image captions for tags after extracting captions." },
    // what the nightly jobs added (Stash's Auto Tag and Identify too): keep or take off
    tags_night: { ...REVIEW_MODES.check, base: "check", label: "Last night",
      load: (only, skip) => ask({ mode: "night_review", tag: only || null, limit: 40, skip }),
      batchLoad: (gid) => ask({ mode: "night_review", tag: gid, limit: 400 }),
      keyOf: (it) => `${it.kind}:${it.id}:t:${it.target}`,
      yes: (it) => ask({ mode: "night_answer", key: `${it.kind}:${it.id}`, tag: it.target, keep: true }),
      no: async (it) => {
        await setOnItem(it, "tag_ids", it.target, "REMOVE");
        await ask({ mode: "tag_review_answer", key: `${it.kind}:${it.id}`, tag: it.target, no: true });
        await ask({ mode: "night_answer", key: `${it.kind}:${it.id}`, tag: it.target, keep: false });
      },
      undoYes: (it) => ask({ mode: "night_answer", key: `${it.kind}:${it.id}`, tag: it.target, undo: true }),
      undoNo: async (it) => {
        await setOnItem(it, "tag_ids", it.target, "ADD");
        await ask({ mode: "tag_review_answer", key: `${it.kind}:${it.id}`, tag: it.target, no: false });
        await ask({ mode: "night_answer", key: `${it.kind}:${it.id}`, tag: it.target, undo: true });
      },
      meta: (it) => `Added by "${it.job || "a nightly job"}"` + (it.when ? ` on ${new Date(it.when * 1000).toLocaleDateString()}` : ""),
      tileMeta: (it) => it.job || "",
      // Batch: the ticked ones are kept, the rest taken off (as on Check)
      batchAnswer: async (kind, items, kept, keyOf) => {
        const remove = kind === "yes" ? items.filter((it) => !kept.has(keyOf(it))) : [];
        const keep = kind === "yes" ? items.filter((it) => kept.has(keyOf(it))) : kind === "none" ? items : [];
        const byTag = {};
        remove.forEach((it) => { (byTag[it.target] = byTag[it.target] || []).push(`${it.kind}:${it.id}`); });
        for (const [t, keys] of Object.entries(byTag)) {
          await setOnKeys(keys, "tag_ids", t, "REMOVE");
          await ask({ mode: "review_no_many", kind: "tags", pairs: keys.map((k) => [k, t]), no: true });
        }
        const rp = remove.map((it) => [`${it.kind}:${it.id}`, it.target]);
        const kp = keep.map((it) => [`${it.kind}:${it.id}`, it.target]);
        if (rp.length) await ask({ mode: "night_answer_many", pairs: rp, keep: false });
        if (kp.length) await ask({ mode: "night_answer_many", pairs: kp, keep: true });
        return { removed: rp, kept: kp, counts: { no: rp.length, yes: kp.length } };
      },
      batchUndo: async (b0) => {
        const byTag = {};
        b0.removed.forEach(([k, t]) => { (byTag[t] = byTag[t] || []).push(k); });
        for (const [t, keys] of Object.entries(byTag)) {
          await setOnKeys(keys, "tag_ids", t, "ADD");
          await ask({ mode: "review_no_many", kind: "tags", pairs: keys.map((k) => [k, t]), no: false });
        }
        await ask({ mode: "night_answer_many", pairs: [...b0.removed, ...b0.kept], keep: false, undo: true });
      },
      noLabel: "✕ Take it off", yesLabel: "✓ Keep", noStamp: "OFF", yesStamp: "KEEP", listNo: "✕ Off", listYes: "✓ Keep",
      empty: "Nothing to check from last night. Tags each nightly job adds (Stash's Auto Tag and Identify too) show up here the morning after." },
    tags_check: { ...REVIEW_MODES.check, base: "check", label: "Check", checkOnly: "t",
      empty: "No tag looks out of place. New ones show up as you tag (and after look-alike scans)." },
    // tags for markers: their own look-alikes and the positions seen in them
    tags_markers: { ...REVIEW_MODES.tags, base: "tags", label: "Markers",
      load: (only, skip, fresh) => ask({ mode: "marker_tag_review", tag: only || null, limit: 40, skip, fresh: !!fresh }),
      batchLoad: (gid, fresh) => ask({ mode: "marker_tag_review", tag: gid, limit: 400, fresh: !!fresh }),
      question: (it) => ["Tag this marker ", h("b", null, it.name), "?"],
      empty: "No tag suggestions for markers. Markers come from \"AI markers\" (a scene's Markers tab, or the AI markers task); tagging some teaches the next suggestions." },
    // poses for photos and markers, learnt from the ones you've tagged
    tags_poses: { ...REVIEW_MODES.tags, base: "tags", label: "Poses",
      load: (only, skip, fresh) => ask({ mode: "pose_review", tag: only || null, limit: 40, skip, fresh: !!fresh }),
      batchLoad: (gid, fresh) => ask({ mode: "pose_review", tag: gid, limit: 400, fresh: !!fresh }),
      question: (it) => [it.kind === "marker" ? "Tag this marker " : "Tag it ", h("b", null, it.name), "?"],
      meta: (it) => it.why || "",
      tileMeta: (it, pct) => pct(it.score),
      loading: "Comparing body shapes and looks…",
      empty: "No pose suggestions. They come from photos and markers you tag with a pose (Face Down Ass Up, All Fours, Kneeling… - set in the add-on's settings), and need \"Tags: scan images' body poses for pose suggestions (Mac)\" (on a Mac)." },
    // performers who may be one person (by face, name, a shared StashDB entry or link)
    faces_similar: { ...REVIEW_MODES.tagtidy, base: "tagtidy", label: "Similar", card: true, tidyMode: "perf_pairs",
      loading: "Comparing performers' faces and names…",
      empty: "No performers look like the same person. Pairs come from faces (after face scans), names and aliases, and a shared StashDB entry or link." },
    tags_similar: { ...REVIEW_MODES.tagtidy, base: "tagtidy", label: "Similar", card: true, tidyMode: "tag_pairs",
      empty: "No tags to merge or nest. Tags named alike, or nested in name (\"Solo Female\" / \"Solo\"), show up here." },
    tags_semantics_similar: { ...REVIEW_MODES.tagtidy, base: "tagtidy", label: "Similar", card: true, tidyMode: "semantic_tag_pairs",
      load: (only, skip) => ask({ mode: "semantic_tag_pairs", limit: 100, skip, order: semanticPairOrder || "sure" }),
      empty: "No close semantic tag prototypes found. This compares the caption content of images under each tag." },
    tags_new: { ...REVIEW_MODES.tagtidy, base: "tagtidy", label: "New", card: true, tidyMode: "tag_groups",
      loading: "Finding groups of look-alike pictures…",
      empty: "No groups of look-alike pictures without a tag. They need \"Tags: scan scenes and images for look-alikes (do this first)\"." },
    tags_semantics_new: { ...REVIEW_MODES.tagtidy, base: "tagtidy", label: "New", card: true, tidyMode: "semantic_tag_groups",
      loading: "Finding dense caption clusters...",
      empty: "No dense caption clusters without an existing tag. They need Text Semantics evaluation and at least twenty images in a cluster." },
    studios_add: { ...REVIEW_MODES.studios, base: "studios", label: "Suggested", card: true, studioKinds: ["join"],
      empty: "No scenes or photos to add to a studio you have. New ones show up as galleries and folders get studios." },
    studios_check: { ...REVIEW_MODES.studios, base: "studios", label: "Check", card: true, studioKinds: ["merge", "delete"],
      empty: "No studios to merge or delete." },
    studios_new: { ...REVIEW_MODES.studios, base: "studios", label: "New", card: true, studioKinds: ["add"],
      empty: "No account names waiting. New ones show up after \"Studios from watermarks\" runs." },
    galleries_add: { ...REVIEW_MODES.galleries, base: "galleries", label: "Suggested", card: true, galleryKinds: ["gjoin", "gseries", "gdetails"],
      empty: "No photos or details to add to a gallery, and no numbered series to combine. Look-alike suggestions need \"Tags: scan scenes and images for look-alikes (do this first)\"." },
    galleries_check: { ...REVIEW_MODES.check, base: "check", label: "Check", checkOnly: "g",
      empty: "No photo looks out of place in its gallery." },
    galleries_new: { ...REVIEW_MODES.galleries, base: "galleries", label: "New", card: true, galleryKinds: ["gnew"],
      empty: "No folders of photos without a gallery." },
  };
  const REVIEW_GROUPS = [
    { key: "faces", label: "Faces", actions: ["faces", "faces_check", "faces_similar", "new"] },
    { key: "tags", label: "Tags", actions: ["tags", "tags_night", "tags_markers", "tags_check", "tags_similar", "tags_new"] },
    { key: "tags_semantics", label: "Tags (Semantics)", actions: ["tags_semantics", "tags_semantics_check", "tags_semantics_similar", "tags_semantics_new"] },
    { key: "studios", label: "Studios", actions: ["studios_add", "studios_check", "studios_new"] },
    { key: "galleries", label: "Galleries", actions: ["galleries_add", "galleries_check", "galleries_new"] },
  ];
  const OLD_MODES = { check: "tags_check", studios: "studios_check", tags_video: "tags", tags_poses: "tags", faces_studio: "new" }; // links from before
  const groupOf = (k) => REVIEW_GROUPS.find((g) => g.actions.includes(k)) || REVIEW_GROUPS[0];
  // the action last used in each tab, so tapping Faces / Tags / Studios goes back to it
  // what each Review action needs (the rest need no model)
  const ACTION_NEEDS = { faces: "faces", faces_check: "faces", new: "faces", tags: "looks", tags_markers: "looks",
    tags_check: "looks", tags_new: "looks", galleries_add: "looks", galleries_check: "looks" };
  const reviewGroups = (c) => REVIEW_GROUPS.map((g) => ({ ...g, actions: g.actions.filter((k) => can(ACTION_NEEDS[k] || "none", c)) }))
    .filter((g) => g.actions.length);
  const lastAction = (g) => {
    try { const k = localStorage.getItem("bta-review-" + g.key); if (g.actions.includes(k)) return k; } catch (e) { /* fine */ }
    return g.actions[0];
  };

  async function setOnKeys(keys, field, id, mode) {
    const markers = (keys || []).filter((k) => k.startsWith("marker:")).map((k) => k.split(":")[1]);
    if (markers.length && field === "tag_ids") {
      await gql("mutation($i: BulkSceneMarkerUpdateInput!) { bulkSceneMarkerUpdate(input: $i) { id } }",
        { i: { ids: markers, tag_ids: { ids: [id], mode } } });
    }
    for (const kind of ["scene", "image"]) {
      const ids = (keys || []).filter((k) => k.startsWith(kind + ":")).map((k) => k.split(":")[1]);
      if (!ids.length) continue;
      const [mutation, type] = kind === "scene" ? ["bulkSceneUpdate", "BulkSceneUpdateInput"] : ["bulkImageUpdate", "BulkImageUpdateInput"];
      await gql(`mutation($i: ${type}!) { ${mutation}(input: $i) { id } }`, { i: { ids, [field]: { ids: [id], mode } } });
    }
  }

  // a picture as a data: link, for a new performer's profile picture (Stash
  // can't fetch its own pages with a login on)
  async function pictureData(sample) {
    if (!sample) return null;
    try {
      const url = sample.kind === "image" ? `/image/${sample.id}/image` : sample.picture;
      const blob = await (await fetch(url)).blob();
      if (!blob.type.startsWith("image/") || blob.size > 12 * 1024 * 1024) return null;
      return await new Promise((ok) => {
        const r = new FileReader();
        r.onload = () => ok(r.result);
        r.onerror = () => ok(null);
        r.readAsDataURL(blob);
      });
    } catch (e) {
      return null;
    }
  }

  async function setOnItem(it, field, id, mode) {
    if (it.kind === "marker") return setOnKeys([`marker:${it.id}`], field, id, mode);
    const [mutation, type] = it.kind === "scene" ? ["bulkSceneUpdate", "BulkSceneUpdateInput"] : ["bulkImageUpdate", "BulkImageUpdateInput"];
    await gql(`mutation($i: ${type}!) { ${mutation}(input: $i) { id } }`, { i: { ids: [it.id], [field]: { ids: [id], mode } } });
  }

  // a marker card is looked at as its scene, from the marker's start
  const asScene = (it) => (it && it.kind === "marker"
    ? { ...it, kind: "scene", id: it.scene, marker: it.id, times: it.times || [Math.round(it.start || 0)],
        best_at: Math.round(it.start || 0) + 2 } : it); // (the video starts 2 s before best_at)
  const clock = (sec) => {
    sec = Math.max(0, Math.round(sec || 0));
    const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
    return (hh ? hh + ":" + String(mm).padStart(2, "0") : mm) + ":" + String(ss).padStart(2, "0");
  };

  // Where you were in each tab of the review (and its filter), kept while you
  // look at a performer's or tag's page (tap their picture) or another tab,
  // so coming back lands on the same card without loading again. Kept for 30
  // minutes; "↻ Check for new suggestions" starts that tab over.
  const reviewMemory = new Map();
  const REVIEW_MEMORY_MS = 30 * 60 * 1000;
  const memoryKey = (tab, only, fav) => `${tab}|${only || ""}|${fav ? 1 : 0}`;

  // ✕ in the top right of a performer's / tag's page opened from Review:
  // straight back to the card you were on
  let reviewReturn = null; // the page path opened from Review
  function syncReviewReturn() {
    const on = reviewReturn && location.pathname.startsWith(reviewReturn);
    let btn = document.getElementById("bta-review-return");
    if (!on) {
      if (btn) btn.remove();
      if (reviewReturn && ![REVIEW_PATH, REVIEW_PAGE].includes(location.pathname)) reviewReturn = null;
      return;
    }
    if (btn) return;
    btn = document.createElement("button");
    btn.id = "bta-review-return";
    btn.type = "button";
    btn.title = "Back to Review";
    btn.setAttribute("aria-label", "Back to Review");
    btn.textContent = "✕";
    btn.addEventListener("click", () => window.history.back());
    document.body.appendChild(btn);
  }
  window.addEventListener("popstate", () => setTimeout(syncReviewReturn, 0));
  // links inside Stash change the page without "popstate": check on page changes
  let returnQueued = false, lastPath = location.pathname;
  new MutationObserver(() => {
    if (returnQueued || location.pathname === lastPath) return;
    returnQueued = true;
    requestAnimationFrame(() => {
      returnQueued = false;
      lastPath = location.pathname;
      syncReviewReturn();
    });
  }).observe(document.body, { childList: true, subtree: true });

  // The picture, big, with what's on it
  const ZOOM_FIELDS = {
    scene: "title date organized details studio { id name } performers { id name } tags { id name } galleries { id title } files { duration width height } paths { stream }",
    image: "title date organized details studio { id name } performers { id name } tags { id name } galleries { id title } visual_files { ... on ImageFile { width height } ... on VideoFile { width height } }",
  };
  // list + onNav: the pictures it's one of (a New-tab suggestion's), to swipe
  // left / right through
  // ---- Edit a scene / photo by hand, from Review's big view ------------------
  const PICK_KINDS = {
    tags: { q: "findTags", f: "tags", label: (x) => x.name },
    performers: { q: "findPerformers", f: "performers", label: (x) => x.name },
    studios: { q: "findStudios", f: "studios", label: (x) => x.name },
    galleries: { q: "findGalleries", f: "galleries", label: (x) => x.title || `Gallery ${x.id}`, fields: "id title" },
  };

  // chips of what it has (✕ takes one off) and a search box to add more
  function EditPicker({ kind, values, onChange, single, placeholder }) {
    const K = PICK_KINDS[kind];
    const [q, setQ] = React.useState("");
    const [hits, setHits] = React.useState([]);
    React.useEffect(() => {
      const text = q.trim();
      if (!text) { setHits([]); return undefined; }
      let live = true;
      const t = setTimeout(() => {
        gql(`query ($q: String) { r: ${K.q}(filter: {q: $q, per_page: 8, sort: "${kind === "galleries" ? "title" : "name"}"}) { ${K.f} { ${K.fields || "id name"} } } }`, { q: text })
          .then((d) => live && setHits(d.r[K.f] || []))
          .catch(() => live && setHits([]));
      }, 200);
      return () => { live = false; clearTimeout(t); };
    }, [q]);
    const have = new Set(values.map((v) => String(v.id)));
    const add = (x) => {
      onChange(single ? [x] : [...values, x]);
      setQ("");
      setHits([]);
    };
    return h("div", { className: "bta-edit-pick" },
      values.length > 0 && h("div", { className: "bta-zoom-chips" }, values.map((v) =>
        h("button", { key: v.id, type: "button", className: "bta-zoom-chip bta-edit-chip", title: "Take it off",
          onClick: () => onChange(values.filter((x) => String(x.id) !== String(v.id))) }, K.label(v), h("span", { "aria-hidden": true }, " ✕")))),
      h("input", { className: "bta-edit-input", type: "search", value: q, placeholder: placeholder || "Search to add…",
        autoComplete: "off", onChange: (e) => setQ(e.target.value),
        onKeyDown: (e) => { if (e.key === "Enter" && hits[0]) { e.preventDefault(); if (!have.has(String(hits[0].id))) add(hits[0]); } } }),
      hits.length > 0 && h("div", { className: "bta-edit-hits" }, hits.map((x) => {
        const on = have.has(String(x.id));
        return h("button", { key: x.id, type: "button", className: "bta-edit-hit" + (on ? " on" : ""), disabled: on, onClick: () => add(x) },
          (on ? "✓ " : "+ ") + K.label(x));
      })));
  }

  // the whole form: title, tags, performers, studio, galleries, organized
  function EditItem({ it, info, onCancel, onSaved }) {
    const [form, setForm] = React.useState(() => ({
      title: info.title || "",
      tags: info.tags || [], performers: info.performers || [],
      studio: info.studio ? [info.studio] : [], galleries: info.galleries || [],
      organized: !!info.organized,
    }));
    const [saving, setSaving] = React.useState(false);
    const [err, setErr] = React.useState("");
    const set = (k) => (v) => setForm((f0) => ({ ...f0, [k]: v }));
    async function save() {
      setSaving(true);
      setErr("");
      try {
        const [mut, typ] = it.kind === "scene" ? ["sceneUpdate", "SceneUpdateInput"] : ["imageUpdate", "ImageUpdateInput"];
        await gql(`mutation ($i: ${typ}!) { ${mut}(input: $i) { id } }`, { i: {
          id: String(it.id), title: form.title.trim(),
          tag_ids: form.tags.map((x) => x.id), performer_ids: form.performers.map((x) => x.id),
          studio_id: form.studio[0] ? form.studio[0].id : null, gallery_ids: form.galleries.map((x) => x.id),
          organized: form.organized,
        } });
        onSaved();
      } catch (e) {
        setErr("Couldn't save: " + e.message);
        setSaving(false);
      }
    }
    return h("div", { className: "bta-edit" },
      h("div", { className: "bta-zoom-head" }, "Title"),
      h("input", { className: "bta-edit-input", type: "text", value: form.title, placeholder: "No title",
        onChange: (e) => set("title")(e.target.value) }),
      h("div", { className: "bta-zoom-head" }, `Tags (${form.tags.length})`),
      h(EditPicker, { kind: "tags", values: form.tags, onChange: set("tags"), placeholder: "Add a tag…" }),
      h("div", { className: "bta-zoom-head" }, "Performers"),
      h(EditPicker, { kind: "performers", values: form.performers, onChange: set("performers"), placeholder: "Add a performer…" }),
      h("div", { className: "bta-zoom-head" }, "Studio"),
      h(EditPicker, { kind: "studios", values: form.studio, onChange: set("studio"), single: true,
        placeholder: form.studio.length ? "Change the studio…" : "Set a studio…" }),
      h("div", { className: "bta-zoom-head" }, "Galleries"),
      h(EditPicker, { kind: "galleries", values: form.galleries, onChange: set("galleries"), placeholder: "Add to a gallery…" }),
      h("label", { className: "bta-edit-org" },
        h("input", { type: "checkbox", checked: form.organized, onChange: (e) => set("organized")(e.target.checked) }),
        " Organized"),
      err && h("div", { className: "bta-edit-err" }, err),
      h("div", { className: "bta-edit-actions" },
        h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", disabled: saving, onClick: onCancel }, "Cancel"),
        h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: saving, onClick: save }, saving ? "Saving…" : "✓ Save")));
  }

  function ZoomView({ it, onClose, list, onNav, pick }) {
    const [info, setInfo] = React.useState(null);
    const [editing, setEditing] = React.useState(false);
    const [saved, setSaved] = React.useState(0); // reload what's on it after a save
    const at = list ? list.findIndex((x) => x.kind === it.kind && String(x.id) === String(it.id)) : -1;
    // past the first / last one (or with nothing to step through): close,
    // like swiping down
    const step = (d, swiped) => {
      const n = at + d;
      if (list && at >= 0 && n >= 0 && n < list.length) onNav(list[n]);
      else if (swiped) closeRef.current();
    };
    const stepRef = React.useRef(step);
    stepRef.current = step;
    const [dx, setDx] = React.useState(0);
    const video = React.useRef(null);
    const jump = (t) => {
      const v = video.current;
      if (!v) return;
      v.currentTime = t;
      v.play().catch(() => {});
    };
    const [dy, setDy] = React.useState(0);
    const drag = React.useRef(null);
    const scroller = React.useRef(null);
    const closeRef = React.useRef(onClose);
    closeRef.current = onClose;
    // swipe down to close: anywhere, when it's scrolled to the top. Touch
    // events (not pointer events): on a phone a downward swipe starts the
    // page's own scrolling, which cancels pointer events.
    React.useEffect(() => {
      const el = scroller.current;
      if (!el) return undefined;
      let t0 = null, pull = 0, side = 0;
      const start = (e) => {
        if (e.touches.length !== 1) { t0 = null; return; }
        // (typing / picking in the edit form: no swiping to the next one)
        if (e.target.closest && e.target.closest(".bta-edit")) { t0 = null; return; }
        t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY, top: el.scrollTop <= 0, dir: null,
          onVideo: !!(e.target.closest && e.target.closest("video")) };
        pull = 0;
        side = 0;
      };
      const move = (e) => {
        if (!t0) return;
        const dx = e.touches[0].clientX - t0.x, d = e.touches[0].clientY - t0.y;
        if (!t0.dir) {
          if (Math.abs(d) < 8 && Math.abs(dx) < 8) return;
          if (Math.abs(dx) > Math.abs(d)) t0.dir = t0.onVideo ? "other" : "side"; // (the video's own scrubbing)
          else t0.dir = d > 0 && t0.top ? "down" : "other";
        }
        if (t0.dir === "side") {
          e.preventDefault();
          side = dx;
          setDx(dx);
          return;
        }
        if (t0.dir !== "down") return;
        e.preventDefault(); // this swipe closes it, so don't scroll
        pull = Math.max(0, d);
        setDy(pull);
      };
      const end = () => {
        if (t0 && t0.dir === "down") {
          if (pull > 100) closeRef.current();
          else setDy(0);
        }
        if (t0 && t0.dir === "side") {
          if (side < -60) stepRef.current(1, true);
          else if (side > 60) stepRef.current(-1, true);
          setDx(0);
        }
        t0 = null;
      };
      el.addEventListener("touchstart", start, { passive: true });
      el.addEventListener("touchmove", move, { passive: false });
      el.addEventListener("touchend", end);
      el.addEventListener("touchcancel", end);
      return () => {
        el.removeEventListener("touchstart", start);
        el.removeEventListener("touchmove", move);
        el.removeEventListener("touchend", end);
        el.removeEventListener("touchcancel", end);
      };
    }, []);
    React.useEffect(() => {
      let live = true;
      if (!saved) {
        setInfo(null);
        setEditing(false);
        if (scroller.current) scroller.current.scrollTop = 0;
      }
      const q = it.kind === "scene" ? "findScene" : "findImage";
      gql(`query ($id: ID!) { item: ${q}(id: $id) { ${ZOOM_FIELDS[it.kind]} } }`, { id: it.id })
        .then((d) => live && setInfo(d.item || {}))
        .catch(() => live && setInfo({}));
      return () => { live = false; };
    }, [it.kind, it.id, saved]);
    React.useEffect(() => setSaved(0), [it.kind, it.id]);
    React.useEffect(() => {
      const onKey = (e) => {
        if (e.target.closest && e.target.closest("input, textarea, select")) return;
        if (e.key === "Escape") closeRef.current();
        else if (e.key === "ArrowRight") stepRef.current(1);
        else if (e.key === "ArrowLeft") stepRef.current(-1);
      };
      window.addEventListener("keydown", onKey);
      const html = document.documentElement;
      const before = html.style.overflow;
      html.style.overflow = "hidden";
      return () => {
        window.removeEventListener("keydown", onKey);
        html.style.overflow = before;
      };
    }, []);
    const open = (path) => {
      onClose();
      reviewReturn = path;
      goTo(path);
    };
    const chips = (list, path, empty) => list && list.length
      ? h("div", { className: "bta-zoom-chips" }, list.map((x) =>
          h("a", { key: x.id, href: `/${path}/${x.id}`, className: "bta-zoom-chip", onClick: (e) => plainClick(e) && open(`/${path}/${x.id}`) }, x.name || x.title || "Gallery")))
      : h("div", { className: "bta-zoom-none" }, empty);
    const f = info && ((info.files || info.visual_files || [])[0] || {});
    const size = f && f.width ? `${f.width}×${f.height}` : "";
    const len = f && f.duration ? `${Math.floor(f.duration / 60)}:${String(Math.round(f.duration % 60)).padStart(2, "0")}` : "";
    // swipe the picture down to close
    const down = (e) => { if (e.pointerType === "mouse") drag.current = { y: e.clientY, id: e.pointerId }; };
    const move = (e) => {
      if (!drag.current || drag.current.id !== e.pointerId) return;
      const d = e.clientY - drag.current.y;
      if (d > 8) setDy(d);
    };
    const up = () => {
      if (!drag.current) return;
      drag.current = null;
      if (dy > 110) onClose();
      else setDy(0);
    };
    const multi = list && list.length > 1 && at >= 0;
    return h("div", { className: "bta-zoom" + (pick ? " bta-zoom-picking" : ""), style: dy ? { background: `rgba(10,11,14,${Math.max(0.35, 1 - dy / 350)})` } : null },
      // in a batch / "See all": keep this one or leave it out, right here
      pick && h("div", { className: "bta-zoom-pickbar", role: "group", "aria-label": "Keep or leave out" },
        pick.check
          ? [h("button", { key: "r", type: "button", className: "out" + (!pick.off ? " on" : ""), "aria-pressed": !pick.off,
              onClick: () => pick.off && pick.toggle() }, "✕ Remove"),
             h("button", { key: "f", type: "button", className: "keep" + (pick.off ? " on" : ""), "aria-pressed": pick.off,
              onClick: () => !pick.off && pick.toggle() }, "✓ It fits")]
          : [h("button", { key: "k", type: "button", className: "keep" + (!pick.off ? " on" : ""), "aria-pressed": !pick.off,
              onClick: () => pick.off && pick.toggle() }, "✓ Keep"),
             h("button", { key: "o", type: "button", className: "out" + (pick.off ? " on" : ""), "aria-pressed": pick.off,
              onClick: () => !pick.off && pick.toggle() }, "✕ Leave out")]),
      h("button", { type: "button", className: "bta-zoom-close", "aria-label": "Close", onClick: onClose }, "✕"),
      multi && h("div", { className: "bta-zoom-count" }, `${at + 1} / ${list.length}`),
      multi && at > 0 && h("button", { type: "button", className: "bta-zoom-nav prev", "aria-label": "Previous", onClick: () => step(-1) }, "‹"),
      multi && at < list.length - 1 && h("button", { type: "button", className: "bta-zoom-nav next", "aria-label": "Next", onClick: () => step(1) }, "›"),
      h("div", { className: "bta-zoom-scroll", ref: scroller,
        style: dy ? { transform: `translateY(${dy}px)` } : dx ? { transform: `translateX(${dx}px)`, transition: "none" } : null },
        it.kind === "scene"
          ? h("div", { className: "bta-zoom-pic bta-zoom-video", key: "v" + it.id },
              h("video", {
                // not playing until you press play (or a ▶ time below)
                ref: video, controls: true, playsInline: true, preload: "metadata", poster: it.picture,
                // ready at where they were seen (a moment before)
                onLoadedMetadata: (e) => {
                  const at = it.best_at != null ? Math.max(0, it.best_at - 2) : 0;
                  if (at) e.target.currentTime = at;
                },
              },
                // the file as is, or Stash's MP4 version if the browser can't play it
                h("source", { src: `/scene/${it.id}/stream` }),
                h("source", { src: `/scene/${it.id}/stream.mp4`, type: "video/mp4" })))
          : h("div", {
              className: "bta-zoom-pic",
              onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up,
            }, h("img", { key: it.id, src: `/image/${it.id}/image`, alt: "", draggable: false })),
        it.kind === "scene" && it.times && it.times.length > 0 && h("div", { className: "bta-zoom-times" },
          h("span", null, it.name ? `${it.name} seen at` : "Seen at"),
          it.times.map((t) => h("button", { key: t, type: "button", className: "bta-zoom-chip", onClick: () => jump(Math.max(0, t - 2)) },
            "▶ " + clock(t)))),
        h("div", { className: "bta-zoom-info" },
          h("div", { className: "bta-zoom-title" }, (info && info.title) || it.title || `${it.kind} ${it.id}`),
          h("div", { className: "bta-zoom-line" },
            [it.kind === "scene" ? "Scene" : "Photo", info && info.date, len, size,
             info && (info.organized ? "Organized" : "Not organized")].filter(Boolean).join(" · ")),
          !info ? h("div", { className: "bta-zoom-none" }, "Loading…") : editing ? h(EditItem, {
            it, info, onCancel: () => setEditing(false),
            onSaved: () => { setEditing(false); setSaved((n) => n + 1); },
          }) : h(React.Fragment, null,
            h("button", { type: "button", className: "bta-zoom-edit", onClick: () => setEditing(true) },
              `✎ Edit this ${it.kind === "scene" ? "scene" : "photo"}`),
            saved > 0 && h("div", { className: "bta-edit-saved" }, "✓ Saved"),
            h("div", { className: "bta-zoom-head" }, `Tags (${(info.tags || []).length})`),
            chips(info.tags, "tags", "No tags"),
            h("div", { className: "bta-zoom-head" }, "Performers"),
            chips(info.performers, "performers", "No performers"),
            info.studio && h(React.Fragment, null,
              h("div", { className: "bta-zoom-head" }, "Studio"),
              h("div", { className: "bta-zoom-text" }, info.studio.name)),
            (info.galleries || []).length > 0 && h(React.Fragment, null,
              h("div", { className: "bta-zoom-head" }, "Galleries"),
              chips(info.galleries, "galleries", "")),
            info.details && h(React.Fragment, null,
              h("div", { className: "bta-zoom-head" }, "Details"),
              h("div", { className: "bta-zoom-text" }, info.details)),
            h("button", { type: "button", className: "bta-zoom-open", onClick: () => open(`/${it.kind}s/${it.id}`) },
              `Open the ${it.kind === "scene" ? "scene" : "photo"}'s page`)))));
  }

  // Every scene / photo of a New-tab suggestion: tap one to leave it out
  // (or back in); ⤢ to see it big
  function AllItems({ it, out, onToggle, onAll, onView, onClose, onDo, doLabel }) {
    const all = it.all || [];
    const using = all.filter((x) => !out.has(x.key)).length;
    React.useEffect(() => {
      // (Escape in the big view on top closes just that)
      const onKey = (e) => e.key === "Escape" && !document.querySelector(".bta-zoom") && onClose();
      window.addEventListener("keydown", onKey);
      const html = document.documentElement;
      const before = html.style.overflow;
      html.style.overflow = "hidden";
      return () => { window.removeEventListener("keydown", onKey); html.style.overflow = before; };
    }, []);
    return h("div", { className: "bta-all" },
      h("div", { className: "bta-all-head" },
        h("div", { className: "bta-all-title" },
          it.type === "assign" ? `${it.performer.name}?` : it.type === "join" ? `${it.studio.name}?`
            : it.gallery ? `${it.gallery.name}${it.type === "gjoin" ? "?" : ""}` : it.tg ? "New tag?" : (it._name || it.name || "New performer"),
          h("span", null, ` · using ${using} of ${all.length}`)),
        h("button", { type: "button", className: "bta-zoom-close bta-all-close", "aria-label": "Close", onClick: onClose }, "✕")),
      h("div", { className: "bta-all-hint" }, "Tap one to leave it out (tap again to put it back)."),
      h("div", { className: "bta-all-scroll" },
        h("div", { className: "bta-all-grid" },
          all.map((x) => {
            const off = out.has(x.key);
            return h("div", { key: x.key, className: "bta-all-tile" + (off ? " off" : "") },
              h("button", { type: "button", className: "bta-all-pick", "aria-pressed": !off, title: off ? "Put it back" : "Leave it out",
                onClick: () => onToggle(x.key) },
                h("img", { src: x.picture, alt: "", loading: "lazy", draggable: false }),
                h("span", { className: "bta-all-mark" }, off ? "✕" : "✓"),
                x.kind === "scene" && h("span", { className: "bta-fr-tile-kind" }, "▶ Scene")),
              h("button", { type: "button", className: "bta-all-view", title: "See it big", "aria-label": "See it big",
                onClick: () => onView(x) }, "⤢"));
          }))),
      h("div", { className: "bta-all-foot" },
        out.size > 0
          ? h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", onClick: () => onAll(true) }, "Use all")
          : h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", onClick: () => onAll(false) }, "Use none"),
        onDo
          // (Studios cards: do it straight from here - "Create", "Add 12")
          ? h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: !using, onClick: onDo }, doLabel(using))
          : h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", onClick: onClose }, `Done · using ${using}`)));
  }

  // "Create a new performer?": the name to check (or type), gender, tags and
  // more details if you like - with how their card will look
  const GENDERS = [["FEMALE", "Female"], ["MALE", "Male"], ["TRANSGENDER_FEMALE", "Trans woman"],
    ["TRANSGENDER_MALE", "Trans man"], ["NON_BINARY", "Non-binary"], ["INTERSEX", "Intersex"]];
  function ConfirmNew({ it, name, picture, onCancel, onCreate }) {
    const fromIdea = (n) => (it.names || []).find((x) => x.name === n);
    const [f, setF] = React.useState(() => ({
      name: name || "", gender: "", disambiguation: "", aliases: "",
      urls: (fromIdea(name) || {}).url || "", country: "", ethnicity: "", hair_color: "", eye_color: "",
      birthdate: "", details: "",
    }));
    const [tags, setTags] = React.useState([]); // [{id, name}]
    const [more, setMore] = React.useState(false);
    const [q, setQ] = React.useState("");
    const [found, setFound] = React.useState([]);
    const box = React.useRef(null);
    const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
    const pickName = (n) => setF((x) => {
      const idea = fromIdea(n);
      const prev = fromIdea(x.name);
      // an account's link comes with its name (unless you've typed your own)
      const urls = idea && idea.url && (!x.urls || (prev && prev.url === x.urls)) ? idea.url : x.urls;
      return { ...x, name: n, urls };
    });
    React.useEffect(() => {
      const t = setTimeout(() => box.current && box.current.focus(), 50);
      const onKey = (e) => e.key === "Escape" && onCancel();
      window.addEventListener("keydown", onKey);
      return () => { clearTimeout(t); window.removeEventListener("keydown", onKey); };
    }, []);
    // tag search
    React.useEffect(() => {
      const term = q.trim();
      if (term.length < 2) { setFound([]); return undefined; }
      let live = true;
      const t = setTimeout(() => {
        gql(`query ($f: TagFilterType) { findTags(tag_filter: $f, filter: { per_page: 8, sort: "scenes_count", direction: DESC }) { tags { id name } } }`,
          { f: { name: { value: term, modifier: "INCLUDES" } } })
          .then((d) => live && setFound(d.findTags.tags))
          .catch(() => live && setFound([]));
      }, 200);
      return () => { live = false; clearTimeout(t); };
    }, [q]);
    const has = (id) => tags.some((t) => String(t.id) === String(id));
    const toggleTag = (t) => setTags((list) => (has(t.id) ? list.filter((x) => String(x.id) !== String(t.id)) : [...list, { id: String(t.id), name: t.name }]));
    const ok = f.name.trim().length > 0;
    const details = () => {
      const d = { tag_ids: tags.map((t) => t.id) };
      if (f.gender) d.gender = f.gender;
      ["disambiguation", "country", "ethnicity", "hair_color", "eye_color", "details"].forEach((k) => { if (f[k].trim()) d[k] = f[k].trim(); });
      if (/^\d{4}-\d{2}-\d{2}$/.test(f.birthdate)) d.birthdate = f.birthdate;
      const aliases = f.aliases.split(",").map((x) => x.trim()).filter(Boolean);
      if (aliases.length) d.alias_list = aliases;
      const urls = f.urls.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
      if (urls.length) d.urls = urls;
      return d;
    };
    const create = () => ok && onCreate(f.name.trim(), details());
    const gLabel = (GENDERS.find((g) => g[0] === f.gender) || [])[1];
    const field = (label, k, props) => h("label", { className: "bta-cf-field" }, label,
      h(props && props.rows ? "textarea" : "input", { className: "bta-np-name", value: f[k], onChange: (e) => set(k, e.target.value), ...(props || {}) }));
    return h("div", { className: "bta-confirm", onClick: (e) => e.target === e.currentTarget && onCancel() },
      h(DialogBox, { className: "bta-confirm-box bta-cf", role: "dialog", "aria-modal": true, "aria-label": "Create a new performer" },
        h("div", { className: "bta-cf-scroll" },
          h("div", { className: "bta-confirm-title" }, "Create a new performer?"),
          // how their card will look
          h("div", { className: "bta-cf-preview" },
            h("div", { className: "bta-cf-card" },
              h("div", { className: "bta-cf-pic" }, picture && h("img", { src: picture, alt: "" })),
              h("div", { className: "bta-cf-name" }, f.name.trim() || "Their name",
                f.disambiguation.trim() && h("span", null, ` (${f.disambiguation.trim()})`)),
              h("div", { className: "bta-cf-sub" }, [gLabel, f.country.trim()].filter(Boolean).join(" · ") || " "),
              (() => {  // counts of what's kept (some may be left out)
                const sc = (it.keys || []).filter((k) => k.startsWith("scene:")).length;
                const ph = (it.keys || []).filter((k) => k.startsWith("image:")).length;
                return h("div", { className: "bta-cf-counts" }, [sc ? `${sc} scene${sc === 1 ? "" : "s"}` : "",
                  ph ? `${ph} photo${ph === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · "));
              })(),
              tags.length > 0 && h("div", { className: "bta-cf-tags" }, tags.slice(0, 6).map((t) => h("span", { key: t.id }, t.name)),
                tags.length > 6 && h("span", null, `+${tags.length - 6}`))),
            h("div", { className: "bta-cf-note" }, `Added to ${it.count === 1 ? "1 item" : `${it.count} scenes and photos`}. This picture becomes their profile picture.`)),
          h("label", { className: "bta-cf-field" }, "Name",
            h("input", { ref: box, className: "bta-np-name", type: "text", value: f.name, placeholder: "Their name",
              onChange: (e) => set("name", e.target.value), onKeyDown: (e) => e.key === "Enter" && create() })),
          (it.names || []).length > 0 && h("div", { className: "bta-np-ideas" },
            it.names.map((nm) => h("button", { key: nm.name, type: "button", title: nm.why,
              className: "bta-np-idea" + (f.name === nm.name ? " active" : ""), onClick: () => pickName(nm.name) }, nm.name))),
          h("div", { className: "bta-cf-label" }, "Gender"),
          h("div", { className: "bta-np-ideas" }, GENDERS.map(([v, label]) => h("button", { key: v, type: "button",
            className: "bta-np-idea" + (f.gender === v ? " active" : ""), onClick: () => set("gender", f.gender === v ? "" : v) }, label))),
          h("div", { className: "bta-cf-label" }, "Tags"),
          (it.tag_ideas || []).length > 0 && h("div", { className: "bta-np-ideas" },
            it.tag_ideas.map((t) => h("button", { key: t.id, type: "button", title: `On ${t.count} of these items`,
              className: "bta-np-idea" + (has(t.id) ? " active" : ""), onClick: () => toggleTag(t) }, (has(t.id) ? "✓ " : "+ ") + t.name))),
          tags.filter((t) => !(it.tag_ideas || []).some((x) => String(x.id) === String(t.id))).length > 0 && h("div", { className: "bta-np-ideas" },
            tags.filter((t) => !(it.tag_ideas || []).some((x) => String(x.id) === String(t.id))).map((t) =>
              h("button", { key: t.id, type: "button", className: "bta-np-idea active", title: "Tap to remove", onClick: () => toggleTag(t) }, "✓ " + t.name))),
          h("input", { className: "bta-np-name bta-cf-search", type: "search", value: q, placeholder: "Find a tag to add…",
            onChange: (e) => setQ(e.target.value) }),
          found.length > 0 && h("div", { className: "bta-np-ideas" }, found.map((t) => h("button", { key: t.id, type: "button",
            className: "bta-np-idea" + (has(t.id) ? " active" : ""), onClick: () => { toggleTag(t); setQ(""); } }, (has(t.id) ? "✓ " : "+ ") + t.name))),
          h("button", { type: "button", className: "bta-cf-more", onClick: () => setMore(!more), "aria-expanded": more },
            more ? "▾ Fewer details" : "▸ More details (aliases, links, country…)"),
          more && h("div", { className: "bta-cf-grid" },
            field("Disambiguation", "disambiguation", { placeholder: "e.g. to tell apart two with the same name" }),
            field("Aliases", "aliases", { placeholder: "Comma separated" }),
            field("Links", "urls", { placeholder: "onlyfans.com/…, instagram.com/…" }),
            field("Country", "country", { placeholder: "e.g. US" }),
            field("Ethnicity", "ethnicity"),
            field("Hair colour", "hair_color"),
            field("Eye colour", "eye_color"),
            field("Birthdate", "birthdate", { type: "date" }),
            field("Description", "details", { rows: 3 }))),
        h("div", { className: "bta-confirm-actions" },
          h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", onClick: onCancel }, "Cancel"),
          h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: !ok, onClick: create },
            ok ? `✓ Create "${f.name.trim()}"` : "✓ Create"))));
  }

  // "Add to a performer you already have": search, pick, confirm
  function PickExisting({ it, ideas, onCancel, onPick }) {
    const [q, setQ] = React.useState("");
    const [list, setList] = React.useState([]);
    const [chosen, setChosen] = React.useState(null);
    const [alike, setAlike] = React.useState(null); // performers whose faces look closest
    const box = React.useRef(null);
    React.useEffect(() => {
      let live = true;
      ask({ mode: "new_perf_lookalikes", faces: it.faces || [] })
        .then(async (list) => {
          list = list || [];
          if (!list.length) { live && setAlike([]); return; }
          // their counts and aliases, like the search results
          const d = await gql(`query ($ids: [ID!]) { findPerformers(ids: $ids, filter: { per_page: -1 }) {
              performers { id name disambiguation alias_list scene_count image_count } } }`, { ids: list.map((x) => x.id) });
          const by = new Map(d.findPerformers.performers.map((p) => [String(p.id), p]));
          live && setAlike(list.filter((x) => by.has(String(x.id))).map((x) => ({ ...by.get(String(x.id)), score: x.score })));
        })
        .catch(() => live && setAlike([]));
      return () => { live = false; };
    }, []);
    const row = (p) => h("button", { key: p.id, type: "button", className: "bta-pick-row", onClick: () => setChosen(p) },
      h("img", { src: `/performer/${p.id}/image`, alt: "", loading: "lazy" }),
      h("span", { className: "bta-pick-text" },
        h("span", { className: "bta-pick-name" }, p.name, p.disambiguation && h("span", null, ` (${p.disambiguation})`)),
        h("span", { className: "bta-pick-sub" }, [p.score != null ? `${p.score}% alike` : "",
          p.scene_count ? `${p.scene_count} scene${p.scene_count === 1 ? "" : "s"}` : "",
          p.image_count ? `${p.image_count} photo${p.image_count === 1 ? "" : "s"}` : "",
          (p.alias_list || []).length ? `also ${p.alias_list.slice(0, 2).join(", ")}` : ""].filter(Boolean).join(" · "))));
    React.useEffect(() => {
      const t = setTimeout(() => box.current && box.current.focus(), 50);
      const onKey = (e) => e.key === "Escape" && onCancel();
      window.addEventListener("keydown", onKey);
      return () => { clearTimeout(t); window.removeEventListener("keydown", onKey); };
    }, []);
    // name ideas (accounts, tags, the AI's reads) are searched for right away
    React.useEffect(() => {
      const term = q.trim();
      let live = true;
      const t = setTimeout(async () => {
        const terms = term.length >= 2 ? [term] : (ideas || []).map((x) => x.name).slice(0, 3);
        if (!terms.length) { live && setList([]); return; }
        const seen = new Map();
        for (const one of terms) {
          try {
            const d = await gql(`query ($f: PerformerFilterType) { findPerformers(performer_filter: $f, filter: { per_page: 12, sort: "scenes_count", direction: DESC }) {
                performers { id name disambiguation alias_list scene_count image_count } } }`,
              { f: { OR: { aliases: { value: one, modifier: "INCLUDES" } }, name: { value: one, modifier: "INCLUDES" } } });
            d.findPerformers.performers.forEach((p) => seen.set(p.id, p));
          } catch (e) { /* skip */ }
        }
        if (live) setList([...seen.values()].slice(0, 12));
      }, term ? 250 : 0);
      return () => { live = false; clearTimeout(t); };
    }, [q]);
    const n = (it.keys || []).length;
    return h("div", { className: "bta-confirm", onClick: (e) => e.target === e.currentTarget && onCancel() },
      h(DialogBox, { className: "bta-confirm-box bta-cf bta-pick", role: "dialog", "aria-modal": true, "aria-label": "Add to a performer you already have" },
        h("div", { className: "bta-cf-scroll" },
          h("div", { className: "bta-confirm-title" }, chosen ? `Add ${chosen.name}?` : "Add to a performer you already have"),
          chosen
            ? h(React.Fragment, null,
                h("div", { className: "bta-pick-chosen" },
                  h("img", { src: `/performer/${chosen.id}/image`, alt: "" }),
                  h("div", null,
                    h("div", { className: "bta-pick-name" }, chosen.name, chosen.disambiguation && h("span", null, ` (${chosen.disambiguation})`)),
                    h("div", { className: "bta-confirm-text" }, `Adds ${chosen.name} to ${n === 1 ? "this item" : `these ${n} scenes and photos`} and learns this face as theirs, so they're recognised from now on.`))))
            : h(React.Fragment, null,
                h("div", { className: "bta-confirm-text" }, `Instead of making a new performer, put someone you have on ${n === 1 ? "this item" : `these ${n} scenes and photos`}.`),
                h("input", { ref: box, className: "bta-np-name", type: "search", value: q, placeholder: "Search your performers…",
                  onChange: (e) => setQ(e.target.value) }),
                q.trim().length >= 2 && h("div", { className: "bta-pick-list" },
                  list.length === 0 && h("div", { className: "bta-confirm-text" }, "No one by that name"),
                  list.map(row)),
                !q.trim() && (ideas || []).length > 0 && list.length > 0 && h(React.Fragment, null,
                  h("div", { className: "bta-cf-label" }, "Matching the name ideas"),
                  h("div", { className: "bta-pick-list" }, list.map(row))),
                h("div", { className: "bta-cf-label" }, "Looks most like"),
                h("div", { className: "bta-pick-note" }, "Closest faces you have - possibilities, not a match (no one matched well, which is why it's here)."),
                h("div", { className: "bta-pick-list" },
                  alike === null && h("div", { className: "bta-confirm-text" }, "Comparing faces…"),
                  alike && alike.length === 0 && h("div", { className: "bta-confirm-text" }, "No performer faces to compare with"),
                  (alike || []).map(row)))),
        h("div", { className: "bta-confirm-actions" },
          h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", onClick: () => (chosen ? setChosen(null) : onCancel()) }, chosen ? "Back" : "Cancel"),
          h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: !chosen, onClick: () => onPick(chosen) },
            chosen ? `✓ Add ${chosen.name}` : "Pick someone"))));
  }

  // "New studio?" → "…or add to a studio you already have": search your
  // studios, with the ones whose name is most like it listed first
  function PickStudio({ it, using, onCancel, onPick }) {
    const [q, setQ] = React.useState("");
    const [list, setList] = React.useState([]);
    const [chosen, setChosen] = React.useState(null);
    const box = React.useRef(null);
    React.useEffect(() => {
      const t = setTimeout(() => box.current && box.current.focus(), 50);
      const onKey = (e) => e.key === "Escape" && onCancel();
      window.addEventListener("keydown", onKey);
      return () => { clearTimeout(t); window.removeEventListener("keydown", onKey); };
    }, []);
    React.useEffect(() => {
      const term = q.trim();
      if (term.length < 2) { setList([]); return undefined; }
      let live = true;
      const t = setTimeout(() => {
        gql(`query ($f: StudioFilterType) { findStudios(studio_filter: $f, filter: { per_page: 12, sort: "scenes_count", direction: DESC }) {
            studios { id name aliases scene_count image_count parent_studio { name } } } }`,
          { f: { OR: { aliases: { value: term, modifier: "INCLUDES" } }, name: { value: term, modifier: "INCLUDES" } } })
          .then((d) => live && setList(d.findStudios.studios.map((x) => ({ ...x, count: (x.scene_count || 0) + (x.image_count || 0) }))))
          .catch(() => live && setList([]));
      }, 250);
      return () => { live = false; clearTimeout(t); };
    }, [q]);
    const row = (st) => h("button", { key: st.id, type: "button", className: "bta-pick-row", onClick: () => setChosen(st) },
      h("img", { className: "bta-pick-logo", src: `/studio/${st.id}/image`, alt: "", loading: "lazy" }),
      h("span", { className: "bta-pick-text" },
        h("span", { className: "bta-pick-name" }, st.name, st.parent_studio && h("span", null, ` · ${st.parent_studio.name}`)),
        h("span", { className: "bta-pick-sub" }, [st.score != null ? `${st.score}% alike` : "", st.via ? `as "${st.via}"` : "",
          st.count ? `${st.count} item${st.count === 1 ? "" : "s"}` : "",
          (st.aliases || []).length ? `also ${st.aliases.slice(0, 2).join(", ")}` : ""].filter(Boolean).join(" · "))));
    const n = using;
    return h("div", { className: "bta-confirm", onClick: (e) => e.target === e.currentTarget && onCancel() },
      h(DialogBox, { className: "bta-confirm-box bta-cf bta-pick", role: "dialog", "aria-modal": true, "aria-label": "Add to a studio you already have" },
        h("div", { className: "bta-cf-scroll" },
          h("div", { className: "bta-confirm-title" }, chosen ? `Add to ${chosen.name}?` : "Add to a studio you already have"),
          chosen
            ? h("div", { className: "bta-pick-chosen" },
                h("img", { className: "bta-pick-logo", src: `/studio/${chosen.id}/image`, alt: "" }),
                h("div", null,
                  h("div", { className: "bta-pick-name" }, chosen.name),
                  h("div", { className: "bta-confirm-text" }, `Puts ${n === 1 ? "this item" : `these ${n} items`} in ${chosen.name}, and adds "${it.name}" to its aliases so the watermark finds it next time.`)))
            : h(React.Fragment, null,
                h("div", { className: "bta-confirm-text" }, `Instead of making "${it.name}", put ${n === 1 ? "this item" : `these ${n} items`} in a studio you have.`),
                h("input", { ref: box, className: "bta-np-name", type: "search", value: q, placeholder: "Search your studios…",
                  onChange: (e) => setQ(e.target.value) }),
                q.trim().length >= 2 && h("div", { className: "bta-pick-list" },
                  list.length === 0 && h("div", { className: "bta-confirm-text" }, "No studio by that name"),
                  list.map(row)),
                h("div", { className: "bta-cf-label" }, "Names most like it"),
                h("div", { className: "bta-pick-list" },
                  (it.near || []).length === 0 && h("div", { className: "bta-confirm-text" }, "No studio's name is close"),
                  (it.near || []).map(row)))),
        h("div", { className: "bta-confirm-actions" },
          h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", onClick: () => (chosen ? setChosen(null) : onCancel()) }, chosen ? "Back" : "Cancel"),
          h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: !chosen, onClick: () => onPick(chosen) },
            chosen ? `✓ Add to ${chosen.name}` : "Pick a studio"))));
  }

  // Tags → Similar / New: merge two tags, nest one under another, or make a
  // tag for a group of look-alike pictures
  // a dialog built like Stash's own (.modal-content with a .modal-body inside), so a theme's dialog
  // colours and frame apply to it
  function DialogBox({ className, children, ...rest }) {
    return h("div", { className: "modal-content " + (className || ""), ...rest },
      h("div", { className: "modal-body bta-confirm-inner" }, children));
  }

  function TagTidyCard({ it: shownIt, next, drag, tint, busy, out, keep, setKeep, name, setName, onAll, onExisting, onPage, answer, handlers, swapped, onSwap }) {
    // a sub-tag card the other way round (⇅): the parent becomes the sub-tag
    const it = shownIt.type === "tagsub" && swapped
      ? { ...shownIt, child: shownIt.parent, parent: shownIt.child, reasons: ["Switched from the suggestion (tap ⇅ again to switch back)"] } : shownIt;
    const t = it.type;
    const tagPic = (x, big) => h("a", {
      href: `/tags/${x.id}`, className: "bta-fr-avatar-btn", title: `See ${x.name}'s page`, draggable: false,
      onPointerDown: (e) => e.stopPropagation(), onClick: (e) => plainClick(e) && onPage(`/tags/${x.id}`),
    }, h("img", { className: "bta-fr-avatar bta-fr-avatar-tag" + (big ? " bta-tt-big" : ""), src: `/tag/${x.id}/image`, alt: "", draggable: false }),
      h("span", { className: "bta-fr-avatar-hint" }, "View"));
    const items = (n) => `${n} item${n === 1 ? "" : "s"}`;
    const perfPic = (x) => h("a", {
      href: `/performers/${x.id}`, className: "bta-fr-avatar-btn", title: `See ${x.name}'s page`, draggable: false,
      onPointerDown: (e) => e.stopPropagation(), onClick: (e) => plainClick(e) && onPage(`/performers/${x.id}`),
    }, h("img", { className: "bta-fr-avatar bta-tt-big", src: `/performer/${x.id}/image`, alt: "", draggable: false }),
      h("span", { className: "bta-fr-avatar-hint" }, "View"));
    let top, body, labels;
    if (t === "perfmerge") {
      const keepName = ((it.perfs.find((x) => x.id === keep) || {}).name || "").replace(/ \(.*\)$/, "");
      const typed = name != null ? name : keepName;
      labels = ["✕ Not the same", "✓ Merge", "NOT SAME", "MERGE"];
      top = h("div", { className: "bta-st-list" }, it.perfs.map((x) => h("div", { key: x.id, className: "bta-st-row" + (x.id === keep ? " keep" : "") },
        perfPic(x),
        h("div", { className: "bta-st-info" },
          h("div", { className: "bta-st-name" }, (x.favorite ? "♥ " : "") + x.name),
          h("div", { className: "bta-fr-meta" }, items(x.count) + (x.aliases.length ? ` · also ${x.aliases.slice(0, 3).join(", ")}` : ""))),
        h("div", { className: "bta-st-choose" },
          h("button", { type: "button", className: "bta-st-opt" + (x.id === keep ? " on" : ""), disabled: x.id === keep, onClick: () => setKeep(x.id) },
            x.id === keep ? "✓ Keeping" : "Keep this")))));
      body = [
        h("div", { key: "q", className: "bta-fr-q" }, "The same person?"),
        h("input", { key: "n", className: "bta-np-name", type: "text", value: typed, placeholder: "Name to keep",
          onChange: (e) => setName(e.target.value), onKeyDown: (e) => { if (e.key === "Enter") answer("yes"); } }),
        h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · ")),
        h("div", { key: "m2", className: "bta-fr-meta bta-st-wide" },
          "Merging moves everything to the one you keep, adds the other's names to its aliases and deletes the other. Stash can't undo a merge."),
      ];
    } else if (t === "tagmerge") {
      const keepName = (it.tags.find((x) => x.id === keep) || {}).name || "";
      const typed = name != null ? name : keepName;
      labels = ["✕ Not the same", "✓ Merge", "NOT SAME", "MERGE"];
      top = h("div", { className: "bta-st-list" }, it.tags.map((x) => h("div", { key: x.id, className: "bta-st-row" + (x.id === keep ? " keep" : "") },
        tagPic(x),
        h("div", { className: "bta-st-info" },
          h("div", { className: "bta-st-name" }, x.name),
          h("div", { className: "bta-fr-meta" }, items(x.count) + (x.aliases.length ? ` · also ${x.aliases.slice(0, 3).join(", ")}` : ""))),
        h("div", { className: "bta-st-choose" },
          h("button", { type: "button", className: "bta-st-opt" + (x.id === keep ? " on" : ""), disabled: x.id === keep, onClick: () => setKeep(x.id) },
            x.id === keep ? "✓ Keeping" : "Keep this")))));
      body = [
        h("div", { key: "q", className: "bta-fr-q" }, "Merge these two tags?"),
        h("input", { key: "n", className: "bta-np-name", type: "text", value: typed, placeholder: "Name to keep",
          onChange: (e) => setName(e.target.value), onKeyDown: (e) => { if (e.key === "Enter") answer("yes"); } }),
        h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · ")),
        h("div", { key: "m2", className: "bta-fr-meta bta-st-wide" }, "Everything with the other moves to the one you keep; its name becomes an alias."),
      ];
    } else if (t === "tagsub") {
      labels = ["✕ No", "✓ Make it a sub-tag", "NO", "NEST"];
      top = h("div", { className: "bta-st-list" },
        h("div", { className: "bta-st-row" }, tagPic(it.parent), h("div", { className: "bta-st-info" },
          h("div", { className: "bta-st-name" }, it.parent.name), h("div", { className: "bta-fr-meta" }, items(it.parent.count)))),
        h("div", { className: "bta-st-row bta-tt-child" }, tagPic(it.child), h("div", { className: "bta-st-info" },
          h("div", { className: "bta-st-name" }, "↳ ", it.child.name), h("div", { className: "bta-fr-meta" }, items(it.child.count)))),
        h("button", { type: "button", className: "bta-st-opt bta-tt-swap", onPointerDown: (e) => e.stopPropagation(), onClick: onSwap,
          title: "Switch which one is the parent" }, "⇅ Switch parent and sub-tag"));
      body = [
        h("div", { key: "q", className: "bta-fr-q" }, "Make ", h("b", { key: "c" }, it.child.name), " a sub-tag of ", h("b", { key: "p" }, it.parent.name), "?"),
        h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · ")),
        h("div", { key: "m2", className: "bta-fr-meta" }, `Nothing is retagged: ${it.child.name} just sits under ${it.parent.name} (and filtering for ${it.parent.name} with sub-tags finds it).`),
        h("button", { key: "x", type: "button", className: "bta-np-existing", onClick: () => answer("yes", it, { merge: true }) },
          `…or merge ${it.child.name} into ${it.parent.name} instead`),
      ];
    } else {
      const total = (it.all || []).length || it.count;
      const using = total - out.size;
      labels = ["✕ No", "✓ Create", "NO", "CREATE"];
      top = h("div", { className: "bta-fr-pic bta-np-pics n" + Math.min(it.samples.length, 6) },
        it.samples.map((smp) => h("button", { key: smp.key, type: "button", className: "bta-np-pic", title: "See all of them", onClick: onAll },
          h("img", { src: smp.picture, alt: "", draggable: false, loading: "lazy" }),
          smp.kind === "scene" && h("span", { className: "bta-fr-tile-kind" }, "▶"))),
        h("button", { type: "button", className: "bta-np-seeall", onClick: onAll }, out.size ? `Using ${using} of ${total} · change` : `See all ${total}`));
      body = [
        h("div", { key: "q", className: "bta-fr-q" }, "New tag for these?"),
        h("input", { key: "n", className: "bta-np-name", type: "text", value: name || "", placeholder: "Tag name",
          onChange: (e) => setName(e.target.value), onKeyDown: (e) => { if (e.key === "Enter") answer("yes"); } }),
        h("button", { key: "x", type: "button", className: "bta-np-existing", onClick: onExisting }, "…or add them to a tag you already have"),
        h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · ")),
      ];
    }
    const nextPic = next && (next.samples || [])[0];
    return h(React.Fragment, null,
      h("div", {
        className: "card bta-fr-card bta-st-card" + (drag ? " bta-fr-dragging" : ""),
        style: drag ? { transform: `translateX(${drag.dx}px) rotate(${drag.dx / 25}deg)` } : null,
        ...handlers,
      },
        h("div", { className: "bta-st-top" }, top,
          h("span", { className: "bta-fr-stamp bta-fr-yes", style: { opacity: Math.max(0, tint) } }, labels[3]),
          h("span", { className: "bta-fr-stamp bta-fr-no", style: { opacity: Math.max(0, -tint) } }, labels[2])),
        h("div", { className: "bta-fr-who" },
          t === "tagnew" && h("span", { className: "bta-np-new", "aria-hidden": true }, "+"),
          h("div", { className: "bta-fr-text" }, ...body))),
      nextPic && h("link", { rel: "preload", as: "image", href: nextPic.picture }),
      h("div", { className: "bta-fr-actions" },
        h("button", { type: "button", className: "btn btn-danger bta-fr-btn bta-fr-btn-no", disabled: busy, onClick: () => answer("no") }, labels[0]),
        h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", disabled: busy, onClick: () => answer("skip") }, "Skip"),
        h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: busy, onClick: () => answer("yes") }, labels[1])),
      h("div", { className: "bta-fr-hint" }, "Swipe right for yes, left for no."));
  }

  // "New tag for these?" → "…or add them to a tag you already have"
  function PickTag({ it, using, onCancel, onPick, title, nearLabel }) {
    const [q, setQ] = React.useState("");
    const [list, setList] = React.useState([]);
    const [chosen, setChosen] = React.useState(null);
    const box = React.useRef(null);
    React.useEffect(() => {
      const t = setTimeout(() => box.current && box.current.focus(), 50);
      const onKey = (e) => e.key === "Escape" && onCancel();
      window.addEventListener("keydown", onKey);
      return () => { clearTimeout(t); window.removeEventListener("keydown", onKey); };
    }, []);
    React.useEffect(() => {
      const term = q.trim();
      if (term.length < 2) { setList([]); return undefined; }
      let live = true;
      const t = setTimeout(() => {
        gql(`query ($q: String) { findTags(filter: { q: $q, per_page: 12, sort: "scenes_count", direction: DESC }) { tags { id name aliases scene_count image_count } } }`, { q: term })
          .then((d) => live && setList(d.findTags.tags.map((x) => ({ ...x, n: (x.scene_count || 0) + (x.image_count || 0) }))))
          .catch(() => live && setList([]));
      }, 250);
      return () => { live = false; clearTimeout(t); };
    }, [q]);
    const row = (x) => h("button", { key: x.id, type: "button", className: "bta-pick-row", onClick: () => setChosen(x) },
      h("img", { className: "bta-pick-logo", src: `/tag/${x.id}/image`, alt: "", loading: "lazy" }),
      h("span", { className: "bta-pick-text" },
        h("span", { className: "bta-pick-name" }, x.name),
        h("span", { className: "bta-pick-sub" }, x.count != null ? `on ${x.count} of these` : x.n ? `${x.n} items` : "")));
    return h("div", { className: "bta-confirm", onClick: (e) => e.target === e.currentTarget && onCancel() },
      h(DialogBox, { className: "bta-confirm-box bta-cf bta-pick", role: "dialog", "aria-modal": true, "aria-label": "Add them to a tag you already have" },
        h("div", { className: "bta-cf-scroll" },
          h("div", { className: "bta-confirm-title" }, chosen ? `Tag ${using === 1 ? "it" : "them"} ${chosen.name}?` : title || "Add them to a tag you already have"),
          chosen
            ? h("div", { className: "bta-confirm-text" }, `Adds ${chosen.name} to ${using === 1 ? "this one" : `these ${using} items`}${using === 1 ? "." : " (the ones that don't have it yet)."}`)
            : h(React.Fragment, null,
                h("input", { ref: box, className: "bta-np-name", type: "search", value: q, placeholder: "Search your tags…", onChange: (e) => setQ(e.target.value) }),
                q.trim().length >= 2 && h("div", { className: "bta-pick-list" },
                  list.length === 0 && h("div", { className: "bta-confirm-text" }, "No tag by that name"), list.map(row)),
                h("div", { className: "bta-cf-label" }, nearLabel || "Already on some of them"),
                h("div", { className: "bta-pick-list" },
                  (it.near || []).length === 0 && h("div", { className: "bta-confirm-text" }, "None"),
                  (it.near || []).map(row)))),
        h("div", { className: "bta-confirm-actions" },
          h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", onClick: () => (chosen ? setChosen(null) : onCancel()) }, chosen ? "Back" : "Cancel"),
          h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: !chosen, onClick: () => onPick(chosen) },
            chosen ? `✓ Tag ${using === 1 ? "it" : "them"} ${chosen.name}` : "Pick a tag"))));
  }

  // Galleries tab: add photos to a gallery, add the performers / studio most
  // of its photos have, or make a new gallery from a folder
  function GalleryCard({ it, next, drag, tint, busy, out, toggle, name, setName, onAll, onPage, answer, handlers }) {
    const t = it.type;
    const total = (it.all || []).length || it.count || 0;
    const using = total - [...out].filter((k) => !k.startsWith("x:")).length;
    const typed = name != null ? name : it.name || "";
    const chips = [...(it.performers || []).map((p) => ({ key: "x:p:" + p.id, label: p.name, kind: "performer" })),
      ...(it.studio ? [{ key: "x:s:" + it.studio.id, label: it.studio.name, kind: "studio" }] : [])];
    const chipRow = chips.length > 0 && h("div", { className: "bta-np-ideas" }, chips.map((c) => h("button", {
      key: c.key, type: "button", className: "bta-np-idea" + (out.has(c.key) ? "" : " active"),
      title: out.has(c.key) ? "Left out - tap to add it" : "Tap to leave it out", onClick: () => toggle(c.key),
    }, (out.has(c.key) ? "" : "✓ ") + (c.kind === "studio" ? "Studio: " : "") + c.label)));
    const cover = it.gallery && h("a", {
      href: `/galleries/${it.gallery.id}`, className: "bta-fr-avatar-btn", title: `See ${it.gallery.name}`, draggable: false,
      onPointerDown: (e) => e.stopPropagation(), onClick: (e) => plainClick(e) && onPage(`/galleries/${it.gallery.id}`),
    }, h("img", { className: "bta-fr-avatar bta-st-logo bta-gal-cover", src: `/gallery/${it.gallery.id}/cover`, alt: "", draggable: false }),
      h("span", { className: "bta-fr-avatar-hint" }, "View"));
    const labels = {
      gjoin: ["✕ No", `✓ Add ${using}`, "NO", "ADD"],
      gdetails: ["✕ No", "✓ Add", "NO", "ADD"],
      gnew: ["✕ No", "✓ Create", "NO", "CREATE"],
      gseries: ["✕ No", `✓ Combine ${using}`, "NO", "COMBINE"],
    }[t];
    const body = t === "gjoin"
      ? [h("div", { key: "q", className: "bta-fr-q" }, "Add ", using === 1 ? "it" : `these ${using}`, " to ", h("b", { key: "b" }, it.gallery.name), "?"),
         h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · "))]
      : t === "gdetails"
      ? [h("div", { key: "q", className: "bta-fr-q" }, "Add to the gallery ", h("b", { key: "b" }, it.gallery.name), "?"),
         chipRow,
         h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · ") + " (tap one to leave it out)")]
      : t === "gseries"
      ? [h("div", { key: "q", className: "bta-fr-q" }, "Combine into one gallery, a chapter per part?"),
         h("input", { key: "n", className: "bta-np-name", type: "text", value: typed, placeholder: "Series name",
           onChange: (e) => setName(e.target.value), onKeyDown: (e) => { if (e.key === "Enter") answer("yes"); } }),
         h("ol", { key: "c", className: "bta-series-chapters" }, (it.parts || []).filter((x) => !out.has("gallery:" + x.id)).map((x) =>
           h("li", { key: x.id, title: x.title }, x.chapter, h("span", { className: "bta-fr-meta" }, ` · ${x.count} pages`)))),
         chipRow,
         h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · ")
           + ". The parts stay as they are, tagged \"Combined into a series\"" + (chips.length ? " · tap a name to leave it out" : "") + ".")]
      : [h("div", { key: "q", className: "bta-fr-q" }, "New gallery?"),
         h("input", { key: "n", className: "bta-np-name", type: "text", value: typed, placeholder: "Gallery name",
           onChange: (e) => setName(e.target.value), onKeyDown: (e) => { if (e.key === "Enter") answer("yes"); } }),
         chipRow,
         h("div", { key: "m", className: "bta-fr-meta" }, it.reasons[0] + `. Adds ${using === total ? `all ${total}` : `${using} of the ${total}`}.`)];
    const nextPic = next && (next.samples || [])[0];
    return h(React.Fragment, null,
      h("div", {
        className: "card bta-fr-card bta-st-card" + (drag ? " bta-fr-dragging" : ""),
        style: drag ? { transform: `translateX(${drag.dx}px) rotate(${drag.dx / 25}deg)` } : null,
        ...handlers,
      },
        h("div", { className: "bta-st-top" },
          h("div", { className: "bta-fr-pic bta-np-pics n" + Math.min(it.samples.length, 6) },
            it.samples.map((smp) => h("button", { key: smp.key, type: "button", className: "bta-np-pic", title: "See all of them", onClick: onAll },
              h("img", { src: smp.picture, alt: "", draggable: false, loading: "lazy" }))),
            h("button", { type: "button", className: "bta-np-seeall", onClick: onAll },
              t === "gdetails" ? `See all ${total}` : t === "gseries" ? (using < total ? `Using ${using} of ${total} parts · change` : `See all ${total} parts`)
                : out.size && using < total ? `Using ${using} of ${total} · change` : `See all ${total}`)),
          h("span", { className: "bta-fr-stamp bta-fr-yes", style: { opacity: Math.max(0, tint) } }, labels[3]),
          h("span", { className: "bta-fr-stamp bta-fr-no", style: { opacity: Math.max(0, -tint) } }, labels[2])),
        h("div", { className: "bta-fr-who" },
          cover || h("span", { className: "bta-np-new", "aria-hidden": true }, "+"),
          h("div", { className: "bta-fr-text" }, ...body))),
      nextPic && h("link", { rel: "preload", as: "image", href: nextPic.picture }),
      h("div", { className: "bta-fr-actions" },
        h("button", { type: "button", className: "btn btn-danger bta-fr-btn bta-fr-btn-no", disabled: busy, onClick: () => answer("no") }, labels[0]),
        h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", disabled: busy, onClick: () => answer("skip") }, "Skip"),
        h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: busy, onClick: () => answer("yes") }, labels[1])),
      h("div", { className: "bta-fr-hint" }, "Swipe right for yes, left for no."));
  }

  // Studios tab: one suggestion - merge studios, delete one, add items to one
  // (or a new one)
  function StudioCard({ it, next, drag, tint, busy, out, pick, name, setName, setPick, onAll, onExisting, onZoom, onPage, answer, handlers }) {
    const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    const what = (s) => [s.scenes ? plural(s.scenes, "scene") : "", s.photos ? plural(s.photos, "photo") : "",
      s.count - s.scenes - s.photos > 0 ? plural(s.count - s.scenes - s.photos, "gallery").replace("gallerys", "galleries") : ""]
      .filter(Boolean).join(", ") || "nothing in it";
    const t = it.type;
    const logo = (s) => h("a", {
      href: `/studios/${s.id}`, className: "bta-fr-avatar-btn", title: `See ${s.name}'s page`, draggable: false,
      onPointerDown: (e) => e.stopPropagation(), onClick: (e) => plainClick(e) && onPage(`/studios/${s.id}`),
    }, h("img", { className: "bta-fr-avatar bta-st-logo", src: `/studio/${s.id}/image`, alt: "", draggable: false }),
      h("span", { className: "bta-fr-avatar-hint" }, "View"));
    const thumbs = (list) => h("div", { className: "bta-st-thumbs" + (t === "delete" ? " big" : "") },
      list.map((x) => h("button", { key: x.key, type: "button", className: "bta-st-thumb", title: "See it big", onClick: () => onZoom(x, list) },
        h("img", { src: x.picture, alt: "", loading: "lazy", draggable: false }),
        x.kind === "scene" && h("span", { className: "bta-fr-tile-kind" }, "▶"))));
    const total = (it.all || []).length || it.count || 0;
    const using = total - out.size;
    const keep = pick.keep || it.keep;
    const off = pick.off || new Set();
    const keepName = t === "merge" ? (it.studios.find((x) => x.id === keep) || {}).name : "";
    const typed = name != null ? name : t === "merge" ? keepName : it.name || "";
    const labels = {
      merge: ["✕ Not the same", "✓ Merge", "NOT SAME", "MERGE"],
      delete: ["✕ Keep it", "🗑 Delete", "KEEP", "DELETE"],
      join: ["✕ No", `✓ Add ${using}`, "NO", "ADD"],
      add: ["✕ No", "✓ Create", "NO", "CREATE"],
    }[t];
    let top, body;
    if (t === "merge") {
      const merging = it.studios.filter((x) => x.id === keep || !off.has(x.id)).length;
      top = h("div", { className: "bta-st-list" }, it.studios.map((s) => {
        const isKeep = s.id === keep, isOff = !isKeep && off.has(s.id);
        return h("div", { key: s.id, className: "bta-st-row" + (isKeep ? " keep" : "") + (isOff ? " off" : "") },
          logo(s),
          h("div", { className: "bta-st-info" },
            h("div", { className: "bta-st-name" }, s.name, s.parent && h("span", { className: "bta-st-parent" }, " · " + s.parent)),
            h("div", { className: "bta-fr-meta" }, what(s) + (s.aliases.length ? ` · also ${s.aliases.slice(0, 3).join(", ")}` : ""))),
          h("div", { className: "bta-st-choose" },
            h("button", { type: "button", className: "bta-st-opt" + (isKeep ? " on" : ""), disabled: isKeep,
              onClick: () => { setPick({ keep: s.id, off: new Set([...off].filter((x) => x !== s.id)) }); setName(null); } },
              isKeep ? "✓ Keeping" : "Keep this"),
            !isKeep && h("button", { type: "button", className: "bta-st-opt" + (isOff ? " on" : ""),
              onClick: () => { const o = new Set(off); if (o.has(s.id)) o.delete(s.id); else o.add(s.id); setPick({ keep, off: o }); } },
              isOff ? "Left out" : "Leave out")),
          s.samples.length > 0 && thumbs(s.samples));
      }));
      body = [
        h("div", { key: "q", className: "bta-fr-q" }, `Merge ${merging === 2 ? "these two" : `these ${merging}`} into one studio?`),
        h("input", { key: "n", className: "bta-np-name", type: "text", value: typed, placeholder: "Name to keep",
          onChange: (e) => setName(e.target.value), onKeyDown: (e) => { if (e.key === "Enter") answer("yes"); } }),
        h("div", { key: "i", className: "bta-np-ideas" }, it.studios.map((s) => h("button", {
          key: s.id, type: "button", className: "bta-np-idea" + (typed === s.name ? " active" : ""), onClick: () => setName(s.name),
        }, s.name))),
        h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · ")),
        h("div", { key: "m2", className: "bta-fr-meta bta-st-wide" }, "Everything moves to the one you keep; the other names become its aliases."),
      ];
    } else if (t === "delete") {
      const s = it.studios[0];
      top = h("div", { className: "bta-st-list" }, h("div", { className: "bta-st-row" }, logo(s),
        h("div", { className: "bta-st-info" },
          h("div", { className: "bta-st-name" }, s.name, s.parent && h("span", { className: "bta-st-parent" }, " · " + s.parent)),
          h("div", { className: "bta-fr-meta" }, what(s))),
        s.samples.length > 0 && thumbs(s.samples)));
      body = [
        h("div", { key: "q", className: "bta-fr-q" }, "Delete ", h("b", { key: "b" }, s.name), "?"),
        h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · ")),
        h("div", { key: "m2", className: "bta-fr-meta" }, s.count ? `Its ${plural(s.count, "item")} are left without a studio (nothing else is deleted).` : "Nothing is in it."),
      ];
    } else {
      top = h("div", { className: "bta-fr-pic bta-np-pics n" + Math.min(it.samples.length, 6) },
        it.samples.map((smp) => h("button", { key: smp.key, type: "button", className: "bta-np-pic", title: "See all of them", onClick: onAll },
          h("img", { src: smp.picture, alt: "", draggable: false, loading: "lazy" }),
          smp.kind === "scene" && h("span", { className: "bta-fr-tile-kind" }, "▶"))),
        h("button", { type: "button", className: "bta-np-seeall", onClick: onAll }, out.size ? `Using ${using} of ${total} · change` : `See all ${total}`));
      body = t === "join"
        ? [h("div", { key: "q", className: "bta-fr-q" }, "Add ", using === 1 ? "it" : "these", " to ", h("b", { key: "b" }, it.studio.name), "?"),
           h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · ")),
           it.places && it.places.length > 1 && h("div", { key: "p", className: "bta-fr-meta bta-st-places" },
             it.places.map((pl) => `${pl.name} (${pl.missing})`).join(" · "))]
        : [h("div", { key: "q", className: "bta-fr-q" }, "New studio?"),
           h("input", { key: "n", className: "bta-np-name", type: "text", value: typed, placeholder: "Studio name",
             onChange: (e) => setName(e.target.value), onKeyDown: (e) => { if (e.key === "Enter") answer("yes"); } }),
           h("button", { key: "x", type: "button", className: "bta-np-existing", onClick: onExisting }, "…or add to a studio you already have"),
           h("div", { key: "m", className: "bta-fr-meta" }, it.reasons.join(" · ")),
           h("div", { key: "m2", className: "bta-fr-meta" }, `Makes it${it.platform ? " under " + it.platform.replace(/^./, (c) => c.toUpperCase()).replace("Onlyfans", "OnlyFans").replace("Tiktok", "TikTok") : ""} and adds ${using === 1 ? "it" : `these ${using}`}. The AI read the name: check its spelling.`)];
    }
    const nextPic = next && (next.samples || (next.studios && next.studios[0].samples) || [])[0];
    return h(React.Fragment, null,
      h("div", {
        className: "card bta-fr-card bta-st-card" + (drag ? " bta-fr-dragging" : ""),
        style: drag ? { transform: `translateX(${drag.dx}px) rotate(${drag.dx / 25}deg)` } : null,
        ...handlers,
      },
        h("div", { className: "bta-st-top" }, top,
          h("span", { className: "bta-fr-stamp bta-fr-yes", style: { opacity: Math.max(0, tint) } }, labels[3]),
          h("span", { className: "bta-fr-stamp bta-fr-no", style: { opacity: Math.max(0, -tint) } }, labels[2])),
        h("div", { className: "bta-fr-who" },
          t === "join" ? logo(it.studio) : t === "add" ? h("span", { className: "bta-np-new", "aria-hidden": true }, "+") : null,
          h("div", { className: "bta-fr-text" }, ...body))),
      nextPic && h("link", { rel: "preload", as: "image", href: nextPic.picture }),
      h("div", { className: "bta-fr-actions" },
        h("button", { type: "button", className: "btn btn-danger bta-fr-btn bta-fr-btn-no", disabled: busy, onClick: () => answer("no") }, labels[0]),
        h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", disabled: busy, onClick: () => answer("skip") }, "Skip"),
        h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: busy, onClick: () => answer("yes") }, labels[1])),
      h("div", { className: "bta-fr-hint" }, "Swipe right for yes, left for no."));
  }

  // Review waits for the first word on what's installed (a moment, once per
  // browser), so it doesn't start loading a tab it then switches away from
  // Review → Tags → Suggested: which first (the setting "Review: order of tag suggestions")
  // a nightly job's name, short enough for a tile ("Tags: tag … (look-alikes)" -> "look-alikes")
  const shortJob = (j) => { const m = String(j).match(/\(([^()]+)\)\s*(\([^()]*\))?$/); return (m ? m[1] : String(j)).slice(0, 24); };
  let tagOrder = null; // (the order picked on the page: sent with each load, so it applies at once)
  let semanticOrder = null;
  let semanticCheckOrder = null;
  let semanticPairOrder = null;
  const TAG_ORDERS = [["best", "Surest first"], ["most", "Tags with the most items first"], ["untagged", "Items with no tags first"],
    ["few", "Tags with few items first"]];
  const SEMANTIC_ORDERS = [["sure", "Most sure first"], ["least", "Least sure first"],
    ["most", "Tags suggested most often first"], ["untagged", "Items with no tags first"],
    ["few", "Tags on fewest items first"]];
  const SEMANTIC_CHECK_ORDERS = [["bad", "Most out of place first"], ["good", "Least out of place first"],
    ["most", "Tags with the most suggestions first"], ["few", "Tags with the fewest suggestions first"], ["az", "A to Z"]];
  const SEMANTIC_PAIR_ORDERS = [["sure", "Most similar first"], ["least", "Least similar first"],
    ["most", "Tags with the most examples first"], ["few", "Tags with the fewest examples first"], ["az", "A to Z"]];
  // the sort the Tags → Suggested list uses (the setting "Review: order of tag suggestions")
  // "Review: most pictures Batch view shows at once" (default 50): a group with more shows them 50 at a time
  let batchMaxCache = null;
  function useBatchMax() {
    const [v, setV] = React.useState(batchMaxCache || 50);
    React.useEffect(() => {
      if (batchMaxCache) return;
      gql("{ configuration { plugins } }").then((d) => {
        const n = parseInt(((d.configuration.plugins || {})[PLUGIN_ID] || {}).reviewBatchMax, 10);
        batchMaxCache = n >= 5 ? Math.min(n, 400) : 50;
        setV(batchMaxCache);
      }).catch(() => {});
    }, []);
    return v;
  }

  // Batch view: which tag / performer comes next (kept per browser)
  const BATCH_SORTS = [["most", "Most suggestions first"], ["few", "Fewest suggestions first"], ["az", "A to Z"]];
  const sortGroups = (gs, how) => (gs ? [...gs].sort(how === "az" ? (a, b) => String(a.name).localeCompare(String(b.name))
    : how === "few" ? (a, b) => (a.count || 0) - (b.count || 0) : (a, b) => (b.count || 0) - (a.count || 0)) : gs);

  function useTagOrder() {
    const [v, setV] = React.useState(tagOrder);
    React.useEffect(() => {
      if (v) return;
      gql("{ configuration { plugins } }").then((d) => {
        const raw = String(((d.configuration.plugins || {})[PLUGIN_ID] || {}).reviewTagOrder || "best").toLowerCase();
        setV((TAG_ORDERS.find(([k]) => raw.startsWith(k)) || TAG_ORDERS[0])[0]);
      }).catch(() => setV("best"));
    }, []);
    const pick = async (nv, after) => {
      setV(nv);
      tagOrder = nv;
      try { await changeSetting(PLUGIN_ID, "reviewTagOrder", () => nv); } catch (err) { /* (applies from the next load) */ }
      after && after();
    };
    return [v || "best", pick];
  }

  function useSemanticOrder() {
    const [v, setV] = React.useState(semanticOrder);
    React.useEffect(() => {
      if (v) return;
      gql("{ configuration { plugins } }").then((d) => {
        const raw = String(((d.configuration.plugins || {})[PLUGIN_ID] || {}).reviewSemanticOrder || "sure").toLowerCase();
        semanticOrder = (SEMANTIC_ORDERS.find(([k]) => raw.startsWith(k)) || SEMANTIC_ORDERS[0])[0];
        setV(semanticOrder);
      }).catch(() => { semanticOrder = "sure"; setV("sure"); });
    }, []);
    const pick = async (nv, after) => {
      setV(nv);
      semanticOrder = nv;
      try { await changeSetting(PLUGIN_ID, "reviewSemanticOrder", () => nv); } catch (err) { /* (applies from the next load) */ }
      after && after();
    };
    return [v || "sure", pick];
  }

  function useReviewSort(storageKey, initial, assign) {
    const [v, setV] = React.useState(() => {
      try { return localStorage.getItem(storageKey) || initial; } catch (e) { return initial; }
    });
    const pick = (nv, after) => {
      setV(nv);
      assign(nv);
      try { localStorage.setItem(storageKey, nv); } catch (e) { /* this visit only */ }
      after && after();
    };
    return [v, pick];
  }

  // A button that opens a menu: under the button on a computer, a sheet from the bottom on a phone.
  // children(close) renders the menu's rows.
  const viewIcon = (v) => {
    const sv = (...kids) => h("svg", { viewBox: "0 0 20 20", width: 20, height: 20, fill: "none", stroke: "currentColor", strokeWidth: 1.8,
      strokeLinecap: "round", strokeLinejoin: "round", focusable: "false" }, ...kids);
    if (v === "list") return sv(h("rect", { x: 2.5, y: 3, width: 4, height: 4, rx: 1 }), h("path", { d: "M9.5 5h8" }),
      h("rect", { x: 2.5, y: 8, width: 4, height: 4, rx: 1 }), h("path", { d: "M9.5 10h8" }),
      h("rect", { x: 2.5, y: 13, width: 4, height: 4, rx: 1 }), h("path", { d: "M9.5 15h8" }));  // (list: everything, row by row)
    if (v === "batch") return sv(h("rect", { x: 3, y: 3, width: 5.5, height: 5.5, rx: 1.2 }), h("rect", { x: 11.5, y: 3, width: 5.5, height: 5.5, rx: 1.2 }),
      h("rect", { x: 3, y: 11.5, width: 5.5, height: 5.5, rx: 1.2 }), h("path", { d: "M11.5 14.5l2 2 3.5-4" }));
    return sv(h("rect", { x: 6.5, y: 3.5, width: 7, height: 13, rx: 1.6 }), h("path", { d: "M4 7.5l-2.2 2.5L4 12.5" }),
      h("path", { d: "M16 7.5l2.2 2.5L16 12.5" }));  // (swipe: one card at a time, left or right)
  };

  function ReviewMenu({ label, title, className, children }) {
    const [open, setOpen] = React.useState(false);
    const box = React.useRef(null);
    React.useEffect(() => {
      if (!open) return undefined;
      const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
      const key = (e) => { if (e.key === "Escape") setOpen(false); };
      document.addEventListener("pointerdown", away);
      document.addEventListener("keydown", key);
      return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
    }, [open]);
    const close = () => setOpen(false);
    // (a menu that opens under its button - not the sheet from the bottom - is moved back onto the screen when it
    //  would stick out: "More" on a picture in the left column of a phone opened half off the left edge)
    const panel = React.useRef(null);
    React.useLayoutEffect(() => {
      const el = panel.current;
      if (!open || !el) return;
      el.style.transform = "";
      if (getComputedStyle(el).position === "fixed") return;
      const r = el.getBoundingClientRect(), pad = 8;
      const dx = r.left < pad ? pad - r.left : r.right > innerWidth - pad ? Math.max(pad - r.left, innerWidth - pad - r.right) : 0;
      if (dx) el.style.transform = `translateX(${Math.round(dx)}px)`;
    }, [open]);
    return h("div", { className: "bta-rm" + (className ? " " + className : ""), ref: box },
      h("button", { type: "button", className: "bta-rm-btn", "aria-haspopup": "menu", "aria-expanded": open, onClick: () => setOpen(!open) },
        label, h("span", { className: "bta-rm-caret", "aria-hidden": "true" }, "▾")),
      open && h("div", { className: "bta-rm-backdrop", onClick: close }),
      open && h("div", { className: "dropdown-menu show bta-rm-panel", role: "menu", ref: panel },
        title && h("div", { className: "bta-rm-title" }, title, h("button", { type: "button", className: "bta-rm-close", onClick: close }, "Done")),
        children(close)));
  }
  const menuRow = (key, label, on, onClick, extra) => h("button", { key, type: "button", role: "menuitemradio", "aria-checked": !!on,
    className: "dropdown-item bta-rm-row" + (on ? " on" : ""), onClick },
    h("span", { className: "bta-rm-check", "aria-hidden": "true" }, on ? "✓" : ""), h("span", { className: "bta-rm-label" }, label), extra || null);

  function HelpLink({ page, anchor, label }) {
    return React.createElement("a", { className: "bta-help-link", href: docsUrl(page, anchor), target: "_blank", rel: "noopener",
      title: "Open the help for this page (in a new tab)" }, label || "? Help");
  }
  const helpH2 = (title, page, anchor) => React.createElement("h2", { className: "bta-h2-help" }, title,
    React.createElement(HelpLink, { page, anchor }));

  function FaceReview() {
    const cz = useCaps();
    if (!caps.data) return h("div", { className: "bta-fr" }, h("div", { className: "bta-fr-empty" }, "Loading…"));
    return h(FaceReviewPage, { cz });
  }

  function FaceReviewPage({ cz }) {
    const rGroups = reviewGroups(cz);
    const allowed = rGroups.flatMap((g) => g.actions);
    const params = new URLSearchParams(window.location.search);
    const asked0 = OLD_MODES[params.get("mode")] || params.get("mode");
    const asked = window.location.pathname === REVIEW_PATH ? "faces" : asked0;
    const tabKey = ACTIONS[asked] && allowed.includes(asked) ? asked : (allowed[0] || "studios_add");
    const M = ACTIONS[tabKey];
    const tab = M.base; // what kind of cards (faces, tags, check, new, studios)
    REVIEW_MODES._checkOnly = M.checkOnly || null;
    REVIEW_MODES._studioKinds = M.studioKinds || null;
    REVIEW_MODES._galleryKinds = M.galleryKinds || null;
    REVIEW_MODES._tidyMode = M.tidyMode || null;
    const grp = rGroups.find((g) => g.actions.includes(tabKey)) || groupOf(tabKey);
    // (Review moved on here by itself from these lists, which ran out: "faces,faces_check")
    const movedFrom = (params.get("from") || "").split(",").filter((k) => ACTIONS[k]).join(",") || null;
    const [movedGone, setMovedGone] = React.useState(false);
    React.useEffect(() => {  // (it fades by itself after a few seconds)
      if (!movedFrom) return undefined;
      const t = setTimeout(() => setMovedGone(true), 4500);
      return () => clearTimeout(t);
    }, [movedFrom]);
    React.useEffect(() => {
      if (movedFrom) return;  // (moved on by itself: tapping the kind again starts from the list you last chose)
      try { localStorage.setItem("bta-review-" + grp.key, tabKey); } catch (e) { /* fine */ }
    }, [tabKey]);
    const only = params.get(M.param) || "";
    const favOnly = tab === "faces" && params.get("fav") === "1"; // Faces: favourite performers only
    const [queue, setQueue] = React.useState([]);
    const [state, setState] = React.useState({ loading: true });
    const [total, setTotal] = React.useState(0);
    const [counts, setCounts] = React.useState({ yes: 0, no: 0, skip: 0 });
    // Lots of No answers to tags: a short note pointing to Healthy tags (it fades by itself, at most once a day,
    // and "Don't show again" ends it)
    const noTally = React.useRef({});  // tag name -> No answers here
    const [nudge, setNudge] = React.useState(null);
    const [undo, setUndo] = React.useState([]);
    const [drag, setDrag] = React.useState(null); // { dx } while swiping
    const [busy, setBusy] = React.useState(false);
    const [zoom, setZoom] = React.useState(null);
    // Faces: each card's picture is the frame where the face was seen best,
    // cut around it (a scene's cover may not show them at all) - made by the
    // add-on for the card on top and the next ones, then kept
    const [cardPics, setCardPics] = React.useState({});
    const picAsked = React.useRef(new Set());
    // Swipe (one at a time) or List (all of them as a grid); remembered
    const [view, setViewState] = React.useState(() => {
      try { const v = localStorage.getItem("bta-review-view"); return v === "list" || v === "batch" ? v : "swipe"; } catch (e) { return "swipe"; }
    });
    const setView = (v) => {
      setViewState(v);
      try { localStorage.setItem("bta-review-view", v); } catch (e) { /* fine */ }
    };
    const [working, setWorking] = React.useState(() => new Set()); // list cards being saved
    const [names, setNames] = React.useState({}); // New tab: the name typed for each suggestion
    // Batch view: one performer's / tag's suggestions at a time
    const [groups, setGroups] = React.useState(null);  // [{id, name, count}]
    const [group, setGroup] = React.useState(null);    // the group's id
    const [batch, setBatch] = React.useState(null);    // {state, items}
    const [batchOff, setBatchOff] = React.useState(() => new Set()); // keys unticked
    const [batchKey, setBatchKey] = React.useState(0); // reload
    const batchMax = useBatchMax();
    const [batchSort, setBatchSort] = React.useState(() => { try { return localStorage.getItem("bta-batch-sort") || "most"; } catch (e) { return "most"; } });
    const pickBatchSort = (v) => {
      setBatchSort(v);
      try { localStorage.setItem("bta-batch-sort", v); } catch (e) { /* (just this visit) */ }
      // (re-sorted where it is - no reload - and on to the first one in the new order)
      const gs1 = sortGroups(groups, v);
      setGroups(gs1);
      if (gs1 && gs1.length) { setBatch({ state: "loading" }); setGroup(gs1[0].id); }
    };
    const inBatch = view === "batch" && !M.card;
    const pendingLoad = React.useRef(false);  // (the one-at-a-time list, not loaded while in Batch view)
    const batchFirst = React.useRef(null);    // (Batch: the groups' answer, whose pictures can be used as they are)
    // Batch on a phone: the pictures scroll in a box that ends above the
    // buttons (and Modern UI's tab bar), so the buttons never cover them
    const batchBox = React.useRef(null);
    const batchFit = React.useRef(null);
    // after an answer in Batch view: back to the top of the pictures (the next 50, or the next tag / performer)
    const batchToTop = () => {
      const go = () => {
        const box = batchBox.current;
        const grid = box && box.querySelector(".bta-batch-grid");
        if (grid) grid.scrollTop = 0;
        if (box) {
          const top = box.getBoundingClientRect().top + window.scrollY - 70;
          if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        }
      };
      requestAnimationFrame(go);
      setTimeout(go, 400);  // (the next tag's pictures load a moment later)
    };
    // Batch on a phone: swiping up through the pictures hides the menus and the hints so the pictures get
    // the room (like a browser's bars); back at the top, a swipe down brings them back. A swipe up / down on
    // the "Tag them …?" line does the same.
    const [batchBig, setBatchBig] = React.useState(false);
    const pickBatchBig = setBatchBig;
    const gridTouch = React.useRef(null);
    const gridEvents = {
      onScroll: (e) => { if (!batchBig && e.currentTarget.scrollTop > 40) setBatchBig(true); },
      onTouchStart: (e) => { gridTouch.current = { y: e.touches[0].clientY, x: e.touches[0].clientX, top: e.currentTarget.scrollTop <= 0 }; },
      onTouchEnd: (e) => {
        const g0 = gridTouch.current; gridTouch.current = null;
        if (!g0) return;
        const dy = e.changedTouches[0].clientY - g0.y, dx = e.changedTouches[0].clientX - g0.x;
        if (batchBig && g0.top && dy > 40 && dy > 2 * Math.abs(dx)) setBatchBig(false);
      },
    };
    const bigSwipe = React.useRef(null);
    const bigTouch = {
      onTouchStart: (e) => { bigSwipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; },
      onTouchEnd: (e) => {
        const s0 = bigSwipe.current; bigSwipe.current = null;
        if (!s0 || (e.target.closest && e.target.closest("select, input"))) return;
        const dx = e.changedTouches[0].clientX - s0.x, dy = e.changedTouches[0].clientY - s0.y;
        if (Math.abs(dy) > 30 && Math.abs(dy) > 2 * Math.abs(dx)) pickBatchBig(dy < 0);
      },
    };
    const batchRoot = React.useRef(null);
    React.useLayoutEffect(() => {
      const el = batchBox.current;
      if (!el) {
        // (left Batch view: the page goes back to its own height)
        if (batchRoot.current) { batchRoot.current.style.height = ""; batchRoot.current = null; }
        return undefined;
      }
      // (the whole Review page gets the screen's height and the pictures' box fills what the header leaves -
      // in CSS, so it follows the header exactly while it slides away or back)
      const root = el.parentElement;
      batchRoot.current = root;
      let lastW = null;
      const fit = (e) => {
        // (Safari's address bar shrinking and growing while you scroll changes the height, not the width: only a
        // turned phone or a resized window re-fits, so the pictures don't jump mid-scroll)
        if (e && e.type === "resize" && lastW === window.innerWidth && root.style.height) return;
        lastW = window.innerWidth;
        if (window.innerWidth > 576) { root.style.height = ""; return; }
        const nav = document.querySelector(".mui-bottom-nav");
        const navH = nav && getComputedStyle(nav).display !== "none" ? nav.getBoundingClientRect().height : 0;
        const top = root.getBoundingClientRect().top + window.scrollY;
        root.style.height = Math.max(480, window.innerHeight - top - navH - 8) + "px";
      };
      batchFit.current = fit;
      fit();
      window.addEventListener("resize", fit);
      // (not cleared here: this runs after every change, and clearing the height even for a moment
      // made the pictures' box unscrollable, which sent it back to the top - e.g. when you tapped one)
      return () => window.removeEventListener("resize", fit);
    });
    const [studioPick, setStudioPick] = React.useState({}); // Studios tab: sig -> {keep, off: Set of studio ids}
    const [pickStudio, setPickStudio] = React.useState(null); // "New studio?" card: add to one you have instead
    const [pickTag, setPickTag] = React.useState(null); // "New tag?" card: add to a tag you have instead
    // Markers: after No, "What is it instead?" - the marker you said No to, and its picker (asked on the forum,
    // 2026-12-10: the tag you give it is what the next suggestions learn from)
    const [instead, setInstead] = React.useState(null);
    const [pickInstead, setPickInstead] = React.useState(false);
    const [tagOrd, pickTagOrd] = useTagOrder();
    const [semanticOrd, pickSemanticOrder] = useSemanticOrder();
    const [semanticCheckOrd, pickSemanticCheckOrder] = useReviewSort("bta-semantic-check-sort", "bad", (v) => { semanticCheckOrder = v; });
    const [semanticPairOrd, pickSemanticPairOrder] = useReviewSort("bta-semantic-pair-sort", "sure", (v) => { semanticPairOrder = v; });
    semanticCheckOrder = semanticCheckOrd;
    semanticPairOrder = semanticPairOrd;
    const batchFresh = React.useRef(false);
    const groupsFor = React.useRef(""); // which tab (and filter) the groups belong to
    const [confirmNew, setConfirmNew] = React.useState(null); // { it, name }: "Create a new performer?"
    const [pickExisting, setPickExisting] = React.useState(null); // the suggestion to add someone you have to
    const [leftOut, setLeftOut] = React.useState({}); // New tab: sig -> Set of item keys left out
    const [allOf, setAllOf] = React.useState(null);   // the suggestion whose items are being looked through
    // New tab: names the AI read in a suggestion's pictures (sig -> {state, names})
    const [aiNames, setAiNames] = React.useState({});
    const reading = React.useRef(false);
    const [readTick, setReadTick] = React.useState(0); // a read finished: the next card can start
    const ideasOf = (it) => {
      const out = [...(it.names || [])];
      ((aiNames[it.sig] || {}).names || []).forEach((n) => {
        if (!out.some((x) => x.name.toLowerCase() === n.name.toLowerCase())) out.push(n);
      });
      return out;
    };
    const seen = React.useRef(new Set());
    const semanticHandled = React.useRef(new Map()); // pair key -> answered / skipped
    const semanticPending = React.useRef([]); // list-view feedback held until the visible set is classified
    const semanticCommitted = React.useRef(new Set()); // feedback pairs already applied, for correct Undo
    const semanticFlush = React.useRef(null);
    const semanticListAction = React.useRef(false);
    const [semanticPendingCount, setSemanticPendingCount] = React.useState(0);
    const loadingMore = React.useRef(false);
    const start = React.useRef(null);
    const keyOf = M.keyOf;
    // the add-on asks Stash at localhost, so its links say localhost: use
    // the same path on whatever address this page was opened with (phone)
    const here = (link, kind, id) => {
      try {
        const u = new URL(link, window.location.origin);
        return u.pathname + u.search;
      } catch (e) {
        return kind === "scene" ? `/scene/${id}/screenshot` : `/image/${id}/image`;
      }
    };

    const queueOf = React.useRef(null); // which tab (and filter) the cards in the queue are for
    const loadGen = React.useRef(0);    // bumped on a tab switch: a load still running for the last tab is ignored
    React.useEffect(() => () => { loadGen.current += 1; }, []); // (leaving Review: no more looking again)
    function rememberSemanticBatch() {
      const key = memoryKey("tags_semantics", only, favOnly);
      const previous = reviewMemory.get(key);
      if (previous) reviewMemory.set(key, { ...previous,
        semanticPending: semanticPending.current,
        semanticCommitted: [...semanticCommitted.current], at: Date.now() });
    }
    async function flushSemanticPending() {
      if (semanticFlush.current) return semanticFlush.current;
      const pending = semanticPending.current.slice();
      if (!pending.length) return;
      const task = (async () => {
        await ask({ mode: "text_semantics_feedback", decisions: pending.map(({ image_id, tag_id, action }) => ({ image_id, tag_id, action })) });
        const completed = new Set(pending);
        semanticPending.current = semanticPending.current.filter((entry) => !completed.has(entry));
        pending.forEach((entry) => semanticCommitted.current.add(entry.key));
        setSemanticPendingCount(semanticPending.current.length);
        rememberSemanticBatch();
      })();
      semanticFlush.current = task;
      try { await task; }
      finally { if (semanticFlush.current === task) semanticFlush.current = null; }
    }
    const load = React.useCallback(async (fresh, recompute) => {
      if (loadingMore.current) return;
      loadingMore.current = true;
      const my = loadGen.current;
      setState((st) => ({ ...st, loading: true }));
      try {
        if (semanticPending.current.length && tabKey === "tags_semantics" &&
            (view !== "list" || fresh)) await flushSemanticPending();
        const skipKeys = tabKey === "tags_semantics"
          ? [...new Set([...semanticHandled.current.keys(), ...(fresh ? [] : seen.current)])]
          : [...seen.current];
        const r = await M.load(only, skipKeys, recompute, recompute);
        if (my !== loadGen.current) return; // (you've moved to another tab since)
        if (r.working != null && !(r.items || []).length) {
          // (a big library's suggestions are being worked out in the background: show how far along, look again soon)
          setState({ loading: true, progress: r.note || `Working out suggestions: ${r.working}% done…` });
          setTimeout(() => { if (my === loadGen.current) load(true); }, 5000);
          return;
        }
        const items = (r.items || []).filter((it) => !seen.current.has(keyOf(it)))
          .map((it) => ({ ...it, picture: here(it.picture, it.kind, it.id) }));
        items.forEach((it) => seen.current.add(keyOf(it)));
        setQueue((q) => (fresh ? items : [...q, ...items]));
        queueOf.current = memoryKey(tabKey, only, favOnly);
        // r.total counts what's left apart from the ones already shown - but
        // when none of them came back (e.g. their scenes were deleted), say so
        // instead of showing "N left" over an empty page
        const stuck = !items.length && (r.total || 0) > 0;
        setTotal(stuck ? 0 : Math.max(0, (r.total || 0) - items.length));
        setState({ loading: false, note: stuck
          ? `${r.total} more suggestion${r.total === 1 ? "" : "s"} couldn't be loaded (their scenes or images may have been deleted from Stash). Leave and come back to check again.`
          : r.note || "" });
      } catch (e) {
        if (my === loadGen.current) setState({ loading: false, error: e.message });
      } finally {
        if (my === loadGen.current) loadingMore.current = false;
      }
    }, [only, tabKey, favOnly, view]);

    React.useEffect(() => {
      const mem = reviewMemory.get(memoryKey(tabKey, only, favOnly));
      loadGen.current += 1;          // (a load for the last tab no longer counts...)
      loadingMore.current = false;   // (...and doesn't hold this one up)
      queueOf.current = null;
      if (mem && Date.now() - mem.at < REVIEW_MEMORY_MS) {
        queueOf.current = memoryKey(tabKey, only, favOnly);
        seen.current = new Set(mem.seen);
        semanticHandled.current = new Map(mem.semanticHandled || []);
        setQueue(mem.queue);
        setCounts(mem.counts);
        setUndo(mem.undo);
        setTotal(mem.total);
        semanticPending.current = mem.semanticPending || [];
        setSemanticPendingCount(semanticPending.current.length);
        semanticCommitted.current = new Set(mem.semanticCommitted || (mem.undo || [])
          .filter((entry) => entry.kind === "yes" || entry.kind === "no")
          .map((entry) => keyOf(entry.it)));
        setState({ loading: false });
        return;
      }
      seen.current = new Set();
      semanticHandled.current = new Map();
      setQueue([]);
      setCounts({ yes: 0, no: 0, skip: 0 });
      setUndo([]);
      semanticCommitted.current.clear();
      // (Batch view has its own lists: the one-at-a-time list waits until you switch to Swipe or List - loading
      //  both at once made Batch slower)
      if (inBatch) { pendingLoad.current = true; setState({ loading: false }); return; }
      pendingLoad.current = false;
      setState({ loading: true }); // (not the last tab's progress line)
      load(true);
    }, [only, tabKey, favOnly]);
    React.useEffect(() => {
      if (tabKey !== "tags_semantics") return undefined;
      let live = true, timer = null;
      const check = async () => {
        try {
          const state = await ask({ mode: "semantic_refresh_request" });
          if (!live) return;
          const elapsed = Date.now() - Number(state.last_batch || 0) * 1000;
          const delay = state.running ? 60_000 : Math.max(1000, 60_000 - elapsed);
          timer = setTimeout(check, delay);
        } catch (e) {
          if (live) timer = setTimeout(check, 60_000);
        }
      };
      check();
      return () => { live = false; clearTimeout(timer); };
    }, [tabKey]);
    React.useEffect(() => {
      if (inBatch || !pendingLoad.current) return;
      pendingLoad.current = false;
      setState({ loading: true });
      load(true);
    }, [inBatch]);

    // remember where you are (for coming back from a performer's / tag's page)
    React.useEffect(() => {
      // (only once this tab's own cards are in: not the last tab's, or an empty list mid-load)
      if (state.loading || pendingLoad.current || queueOf.current !== memoryKey(tabKey, only, favOnly)) return;
      reviewMemory.set(memoryKey(tabKey, only, favOnly), { queue, counts, undo, total, seen: [...seen.current],
        semanticHandled: [...semanticHandled.current.entries()], semanticPending: semanticPending.current,
        semanticCommitted: [...semanticCommitted.current], at: Date.now() });
    }, [queue, counts, undo, total, state.loading, semanticPendingCount]);

    // (for a moment after switching tabs the old tab's cards are still here)
    const shown = queue.filter((it) => (tab === "tags" ? it.tag != null && (tabKey === "tags_poses" ? !!it.pose : !it.pose && (tabKey === "tags_markers") === (it.kind === "marker" && !it.for_scene)) : tab === "new" ? it.sig != null && !it.st && !it.gal && !it.tp && !it.tg
      : tab === "studios" ? !!it.st : tab === "galleries" ? !!it.gal : tab === "tagtidy" ? !!(it.tp || it.tg)
      : tab === "check" ? it.what != null : it.kind != null && it.performer != null));
    const cur = shown[0];
    const next = shown[1];
    React.useEffect(() => {
      if (tabKey === "tags_semantics" && view === "list") return;
      if (!state.loading && queue.length < 6 && total > 0) load(false);
    }, [queue.length, tabKey, view]);
    const faceCard = (it) => tab === "faces" && it && it.performer != null && (it.kind === "scene" || it.kind === "image");
    const picOf = (it) => (faceCard(it) && cardPics[keyOf(it)]) || it.picture;
    React.useEffect(() => {
      // the card on top and the next two (Swipe), or what's shown (List)
      const want = (view === "swipe" ? shown.slice(0, 3) : shown.slice(0, 40)).filter((it) => faceCard(it) && !picAsked.current.has(keyOf(it)));
      let live = true;
      (async () => {
        for (const it of want) {
          if (!live) return;
          const k = keyOf(it);
          if (picAsked.current.has(k)) continue;
          picAsked.current.add(k);
          try {
            const r = await ask({ mode: "face_card_picture", kind: it.kind, id: it.id, at: it.best_at, emb: it.emb });
            if (r && r.image) setCardPics((m) => ({ ...m, [k]: "data:image/jpeg;base64," + r.image }));
          } catch (e) { /* the card keeps its picture */ }
        }
      })();
      return () => { live = false; };
    }, [tab, view, cur && keyOf(cur), shown.length]);

    // answer the card on top (Swipe), or any card (List)
    async function answer(kind, it, confirmed) {
      let one = it || cur;
      if (!one) return;
      if (tab === "new") {
        const out = leftOut[one.sig];
        if (out && out.size) {
          one = { ...one, keys: one.keys.filter((k) => !out.has(k)), missing: (one.missing || []).filter((k) => !out.has(k)) };
          one.count = one.type === "assign" ? one.missing.length : one.keys.length;
        }
        if (kind === "yes" && one.count === 0) {
          setState((st) => ({ ...st, note: "Every item is left out - nothing to add." }));
          setDrag(null);
          return;
        }
      }
      if (tab === "studios") {
        const out = leftOut[one.sig];
        const fail = (msg) => { setState((st) => ({ ...st, note: msg })); setDrag(null); };
        if (one.type === "join" || one.type === "add") {
          if (out && out.size) one = { ...one, keys: one.keys.filter((k) => !out.has(k)) };
          if (kind === "yes" && !one.keys.some((k) => !k.startsWith("gallery:"))) return fail("Every item is left out - nothing to add.");
        }
        if (one.type === "add" && confirmed && confirmed.studio) {
          // "…or add to a studio you already have": those items go to it,
          // and the name read in the watermark becomes one of its aliases
          one = { ...one, type: "join", studio: confirmed.studio, _alias: one.name, _orig: one };
        } else if (one.type === "add") {
          one = { ...one, _name: String(names[one.sig] != null ? names[one.sig] : one.name || "").trim() };
          if (kind === "yes" && !one._name) return fail("Give the studio a name first.");
        }
        if (one.type === "merge") {
          const pk = studioPick[one.sig] || {};
          const keep = pk.keep || one.keep;
          const off = pk.off || new Set();
          const others = one.studios.filter((x) => x.id !== keep && !off.has(x.id)).map((x) => x.id);
          const keepName = (one.studios.find((x) => x.id === keep) || {}).name || "";
          one = { ...one, _keep: keep, _others: others, _name: String(names[one.sig] != null ? names[one.sig] : keepName).trim() || keepName };
          if (kind === "yes" && !others.length) return fail("Everything else is left out - nothing to merge.");
        }
      }
      if (tab === "tagtidy") {
        const fail = (msg) => { setState((st) => ({ ...st, note: msg })); setDrag(null); };
        if (one.type === "tagnew") {
          const out = leftOut[one.sig] || new Set();
          one = { ...one, keys: one.keys.filter((k) => !out.has(k)) };
          if (kind === "yes" && !one.keys.length) return fail("Every picture is left out - nothing to tag.");
          if (confirmed && confirmed.tag) one = { ...one, type: "tagjoin", _tag: confirmed.tag, _orig: one };
          else {
            one = { ...one, _name: String(names[one.sig] || "").trim() };
            if (kind === "yes" && !one._name) return fail("Give the new tag a name first (or add them to a tag you have).");
          }
        }
        if (one.type === "tagsub" && (studioPick[one.sig] || {}).swap) {
          one = { ...one, child: one.parent, parent: one.child, _orig: one._orig || one };
        }
        if (one.type === "tagsub" && confirmed && confirmed.merge) {
          // "…or merge instead": the child becomes an alias of the parent
          one = { ...one, type: "tagmerge", tags: [one.parent, one.child], keep: one.parent.id, _orig: one._orig || one };
        }
        if (one.type === "perfmerge") {
          const keep = (studioPick[one.sig] || {}).keep || one.keep;
          const keepName = ((one.perfs.find((x) => x.id === keep) || {}).name || "").replace(/ \(.*\)$/, "");
          const others = one.perfs.filter((x) => x.id !== keep);
          one = { ...one, _keep: keep, _others: others.map((x) => x.id),
                  _name: String(names[one.sig] != null ? names[one.sig] : keepName).trim() || keepName };
          // (Stash can't undo it, so it always asks)
          if (kind === "yes" && !window.confirm(`Merge ${others.map((x) => `"${x.name}"`).join(", ")} into "${one._name}"?\n\n`
              + "Their scenes, images and galleries move over, their names become aliases, and they're deleted. This can't be undone.")) {
            setDrag(null);
            return;
          }
        }
        if (one.type === "tagmerge") {
          const keep = (studioPick[one.sig] || {}).keep || one.keep;
          const keepName = (one.tags.find((t) => t.id === keep) || {}).name || "";
          one = { ...one, _keep: keep, _others: one.tags.filter((t) => t.id !== keep).map((t) => t.id),
                  _name: String(names[one.sig] != null ? names[one.sig] : keepName).trim() || keepName };
        }
      }
      if (tab === "galleries") {
        const out = leftOut[one.sig] || new Set();
        const fail = (msg) => { setState((st) => ({ ...st, note: msg })); setDrag(null); };
        if (one.type === "gjoin" || one.type === "gnew" || one.type === "gseries") {
          one = { ...one, keys: one.keys.filter((k) => !out.has(k)) };
          if (kind === "yes" && !one.keys.length) return fail("Every photo is left out - nothing to add.");
          if (kind === "yes" && one.type === "gseries" && one.keys.length < 2) return fail("Keep at least two parts to combine.");
        }
        // details: the performers / studio not tapped off ("x:p:ID")
        const perf = (one.performers || []).filter((p) => !out.has("x:p:" + p.id)).map((p) => p.id);
        const studio = one.studio && !out.has("x:s:" + one.studio.id) ? one.studio.id : null;
        one = { ...one, _performers: perf, _studio: studio };
        if (one.type === "gdetails" && kind === "yes" && !perf.length && !studio) return fail("Everything is tapped off - nothing to add.");
        if (one.type === "gnew" || one.type === "gseries") {
          one = { ...one, _name: String(names[one.sig] != null ? names[one.sig] : one.name || "").trim() };
          if (kind === "yes" && !one._name) return fail(one.type === "gseries" ? "Give the series a name first." : "Give the gallery a name first.");
        }
      }
      if (tab === "new" && one.type === "new" && confirmed && confirmed.existing) {
        one = { ...one, _existing: confirmed.existing };
      } else if (tab === "new" && one.type === "new") {
        one = { ...one, names: ideasOf(one) };
        one = { ...one, _name: confirmed != null ? confirmed.name : names[one.sig] != null ? names[one.sig] : one.name || "",
                _details: confirmed != null ? confirmed.details : null };
        // making a performer always asks first, with the name to check
        if (kind === "yes" && confirmed == null) {
          setConfirmNew({ it: one, name: one._name });
          setDrag(null);
          return;
        }
      }
      const k = keyOf(one);
      const deferSemanticList = tabKey === "tags_semantics" && view === "list";
      if ((it && working.has(k)) || (!it && busy) || (deferSemanticList && (busy || semanticListAction.current))) return;
      if (it) setWorking((w) => new Set(w).add(k));
      if (!it || deferSemanticList) setBusy(true);
      if (deferSemanticList) semanticListAction.current = true;
      try {
        if (deferSemanticList) {
          if (kind === "yes") await M.listYes(one);
          if (kind === "yes" || kind === "no") {
            semanticPending.current.push({ image_id: String(one.id), tag_id: String(one.tag), action: kind, key: k, item: one });
            setSemanticPendingCount(semanticPending.current.length);
            rememberSemanticBatch();
          }
        } else {
          if (tabKey === "tags_semantics") await flushSemanticPending();
          if (kind === "yes") await M.yes(one);
          else if (kind === "no") await M.no(one);
        }
        if (tabKey === "tags_semantics") {
          semanticHandled.current.set(k, kind === "skip" ? "skipped" : "answered");
          if (!deferSemanticList) seen.current = new Set(semanticHandled.current.keys());
        }
        if (kind === "no" && one.kind === "marker" && tabKey === "tags_markers") setInstead(one);
        else if (instead && one.kind === "marker" && one.id === instead.id) setInstead(null);
        setUndo((u) => [...u.slice(-19), { kind, it: one }]);
        setCounts((c) => ({ ...c, [kind]: c[kind] + 1 }));
        if (kind === "no" && String(tabKey).startsWith("tags") && one.name) noTally.current[one.name] = (noTally.current[one.name] || 0) + 1;
        if (deferSemanticList) {
          const remaining = queue.filter((x) => keyOf(x) !== k);
          setQueue(remaining);
          if (!remaining.length) {
            await flushSemanticPending();
            for (const handledKey of semanticHandled.current.keys()) semanticCommitted.current.add(handledKey);
            seen.current = new Set(semanticHandled.current.keys());
            await load(true);
          }
        } else {
          setQueue((q) => q.filter((x) => keyOf(x) !== k));
        }
        if (tabKey === "tags_semantics" && !deferSemanticList && kind !== "skip") {
          seen.current = new Set(semanticHandled.current.keys());
          setQueue([]);
          await load(true);
        }
      } catch (e) {
        setState((st) => ({ ...st, note: "Couldn't save that: " + e.message }));
      } finally {
        if (it) setWorking((w) => { const n = new Set(w); n.delete(k); return n; });
        if (!it || deferSemanticList) setBusy(false);
        if (deferSemanticList) semanticListAction.current = false;
        setDrag(null);
      }
    }

    async function excludeSemanticTag(it, batchMode = inBatch) {
      if (!it || tabKey !== "tags_semantics" || busy) return;
      setBusy(true);
      try {
        if (batchMode && semanticPending.current.length) await flushSemanticPending();
        const result = await M.excludeTag(it);
        const dropped = batchMode ? [] : queue.filter((item) => String(item.tag) === String(it.tag));
        const droppedKeys = dropped.map(keyOf);
        if (!batchMode) {
          droppedKeys.forEach((key) => semanticHandled.current.set(key, "excluded"));
          const remaining = queue.filter((item) => String(item.tag) !== String(it.tag));
          seen.current = new Set([...semanticHandled.current.keys(), ...remaining.map(keyOf)]);
          setQueue(remaining);
        }
        setUndo((u) => [...u.slice(-19), { kind: "semantic_exclude", it: { ...it },
          name: (result && result.name) || it.name, tagId: String(it.tag),
          previousChoice: (result && result.previous_choice) || "automatic",
          dropped, droppedKeys, batch: batchMode }]);
        setState((st) => ({ ...st, note: `${it.name} was added to the Text Semantics exclusions. Its other suggestions were removed.` }));
        if (batchMode) {
          groupsFor.current = "";
          setGroups(null);
          setGroup(null);
          setBatchKey((n) => n + 1);
          batchToTop();
        } else if (!queue.some((item) => String(item.tag) !== String(it.tag))) {
          await flushSemanticPending();
          for (const handledKey of semanticHandled.current.keys()) semanticCommitted.current.add(handledKey);
          seen.current = new Set(semanticHandled.current.keys());
          await load(true);
        }
      } catch (e) {
        setState((st) => ({ ...st, note: "Couldn't exclude that tag from Text Semantics: " + e.message }));
      } finally {
        setBusy(false);
        setDrag(null);
      }
    }

    async function retrySemanticListBatch() {
      if (busy) return;
      setBusy(true);
      try {
        await flushSemanticPending();
        for (const handledKey of semanticHandled.current.keys()) semanticCommitted.current.add(handledKey);
        seen.current = new Set(semanticHandled.current.keys());
        await load(true);
      } catch (e) {
        setState((st) => ({ ...st, note: "Couldn't save the pending Text Semantics decisions: " + e.message }));
      } finally { setBusy(false); }
    }

    // at the end: work everything out again (new scans, tags, performers),
    // or bring back what was skipped
    function startOver(recompute) {
      seen.current = new Set();
      if (tabKey === "tags_semantics") {
        if (recompute) semanticHandled.current.clear();
        else for (const [key, value] of semanticHandled.current) if (value === "skipped") semanticHandled.current.delete(key);
        seen.current = new Set(semanticHandled.current.keys());
      }
      setQueue([]);
      setCounts((c) => ({ ...c, skip: 0 }));
      if (inBatch) {
        setGroups(null);
        setGroup(null);
        batchFresh.current = !!recompute;
        setBatchKey((k) => k + 1);
      }
      load(true, recompute);
    }
    const endButtons = () => h("div", { className: "bta-fr-again" },
      h("button", { type: "button", className: "btn btn-primary", onClick: () => startOver(true) }, "↻ Check for new suggestions"),
      (counts.skip > 0 || (inBatch && (groups || []).length > 0)) &&
        h("button", { type: "button", className: "btn btn-secondary", onClick: () => startOver(false) }, "Show the skipped ones again"));

    async function tagInstead(t) {
      const one = instead;
      setPickInstead(false);
      if (!one) return;
      try {
        await setOnKeys([`marker:${one.id}`], "tag_ids", t.id, "ADD");
        // you've said what it is: no more suggestions for that marker (forum, 2026-12-14)
        await ask({ mode: "tag_review_answer", key: `marker:${one.id}`, tag: MARKER_TOLD, no: true });
        const dropped = queue.filter((x) => x.kind === "marker" && x.id === one.id);
        setUndo((u) => [...u.slice(-19), { kind: "instead", it: one, tag: t, dropped }]);
        setCounts((c) => ({ ...c, yes: c.yes + 1 }));
        setQueue((q) => q.filter((x) => !(x.kind === "marker" && x.id === one.id)));
        setInstead(null);
        const others = dropped.filter((x) => String(x.tag) !== String(t.id)).length;
        setState((st) => ({ ...st, note: `✓ Tagged that marker ${t.name}${others ? ` - its other ${others} suggestion${others === 1 ? " is" : "s are"} gone` : ""}, and it won't get more. The next suggestions learn from it.` }));
      } catch (e) {
        setState((st) => ({ ...st, note: "Couldn't tag it: " + e.message }));
      }
    }

    const undoSize = (last) => {
      const b0 = last && last.batch;
      if (!b0) return 1;
      if (b0.own) return (b0.own.counts.yes || 0) + (b0.own.counts.no || 0);
      if (b0.check) return b0.removed.length + b0.pairs.length;
      return b0.added.length + b0.rejected.length;
    };
    const undoLabel = () => {
      const last = undo[undo.length - 1];
      return last && last.kind === "batch" && last.batch.name ? `↶ Undo ${last.batch.name} (${undoSize(last)})` : "↶ Undo";
    };
    async function takeBack() {
      const last = undo[undo.length - 1];
      if (!last || busy) return;
      // (a Batch round can be dozens of answers: one stray tap on Undo mustn't take them all back)
      if (last.kind === "batch") {
        const b0 = last.batch, n = undoSize(last);
        if (n > 1 && !window.confirm(`Undo your last Batch answer${b0.name ? ` for ${b0.name}` : ""}?\n\n` +
            (b0.own || b0.check ? `${n} answers will be taken back.` :
              [b0.added.length ? `Takes ${b0.name || "it"} back off ${b0.added.length} picture${b0.added.length === 1 ? "" : "s"}` : "",
               b0.rejected.length ? `forgets ${b0.rejected.length} No${b0.rejected.length === 1 ? "" : "'s"} (they'll be asked again)` : ""].filter(Boolean).join(", and ") + "."))) return;
      }
      setBusy(true);
      try {
        if (last.kind === "batch" && last.batch.own) {
          await M.batchUndo(last.batch.own);
          if (tabKey === "tags_semantics") {
            for (const it of [...(last.batch.own.added || []), ...(last.batch.own.rejected || [])]) {
              semanticHandled.current.delete(`image:${it.image_id}:${it.tag_id}`);
            }
            seen.current = new Set(semanticHandled.current.keys());
          }
          setUndo((u) => u.slice(0, -1));
          setCounts((c) => ({ ...c, no: c.no - last.batch.own.counts.no, yes: c.yes - last.batch.own.counts.yes }));
          setBatchKey((k) => k + 1);
          return;
        }
        if (last.kind === "batch" && last.batch.check) {
          const b0 = last.batch;
          if (b0.removed.length) await setOnKeys(b0.removed, b0.field, b0.id, "ADD");
          if (tabKey === "tags_semantics_check" && b0.removed.length) {
            await ask({ mode: "text_semantics_feedback", decisions: b0.removed.map((key) => ({
              image_id: key.split(":")[1], tag_id: b0.id, action: "undo_no",
            })) });
          }
          if (b0.pairs.length) await ask({ mode: "check_keep_many", pairs: b0.pairs, keep: false });
          setUndo((u) => u.slice(0, -1));
          setCounts((c) => ({ ...c, no: c.no - b0.removed.length, yes: c.yes - b0.pairs.length }));
          setBatchKey((k) => k + 1);
          return;
        }
        if (last.kind === "batch") {
          const b0 = last.batch;
          if (b0.added.length) await setOnKeys(b0.added, b0.field, b0.id, "REMOVE");
          if (b0.rejected.length) {
            await ask({ mode: "review_no_many", kind: tab, no: false,
              pairs: b0.rejected.map((it) => [`${it.kind}:${it.id}`, tab === "faces" ? it.performer : it.tag]) });
          }
          setUndo((u) => u.slice(0, -1));
          setCounts((c) => ({ ...c, yes: c.yes - b0.added.length, no: c.no - b0.rejected.length }));
          setBatchKey((k) => k + 1); // load that group again
          return;
        }
        if (last.kind === "instead") {   // (the tag given after No comes off the marker again)
          await setOnKeys([`marker:${last.it.id}`], "tag_ids", last.tag.id, "REMOVE");
          await ask({ mode: "tag_review_answer", key: `marker:${last.it.id}`, tag: MARKER_TOLD, no: false });
          setUndo((u) => u.slice(0, -1));
          setCounts((c) => ({ ...c, yes: c.yes - 1 }));
          if (last.dropped && last.dropped.length) setQueue((q) => [...last.dropped, ...q]);
          setInstead(last.it);
          return;
        }
        if (last.kind === "semantic_exclude") {
          await ask({ mode: "semantic_tag_state", tag_id: last.tagId, name: last.name,
            choice: last.previousChoice || "automatic" });
          if (last.batch) {
            groupsFor.current = "";
            setGroups(null);
            setGroup(String(last.tagId));
            setBatchKey((n) => n + 1);
          } else {
            for (const key of last.droppedKeys || []) {
              if (semanticHandled.current.get(key) === "excluded") semanticHandled.current.delete(key);
              semanticCommitted.current.delete(key);
            }
            const dropped = last.dropped || [];
            seen.current = new Set([...semanticHandled.current.keys(), ...queue.map((x) => keyOf(x)), ...dropped.map(keyOf)]);
            setQueue((q) => {
              const present = new Set(q.map(keyOf));
              return [...dropped.filter((item) => !present.has(keyOf(item))), ...q];
            });
          }
          setUndo((u) => u.slice(0, -1));
          setState((st) => ({ ...st, note: `${last.name} was removed from the Text Semantics exclusions.` }));
          return;
        }
        const it = last.it;
        if (tabKey === "tags_semantics") {
          const semanticKey = keyOf(it);
          const pendingIndex = semanticPending.current.findIndex((entry) => entry.key === semanticKey);
          const canUndoLocally = view === "list" && !semanticCommitted.current.has(semanticKey);
          if (canUndoLocally) {
            if (last.kind === "yes") await setOnItem(it, "tag_ids", it.tag, "REMOVE");
            if (pendingIndex >= 0) {
              semanticPending.current.splice(pendingIndex, 1);
              setSemanticPendingCount(semanticPending.current.length);
              rememberSemanticBatch();
            }
            semanticHandled.current.delete(semanticKey);
            seen.current = new Set([...semanticHandled.current.keys(), ...queue.map((x) => keyOf(x)), semanticKey]);
            setUndo((u) => u.slice(0, -1));
            setCounts((c) => ({ ...c, [last.kind]: c[last.kind] - 1 }));
            setQueue((q) => q.some((x) => keyOf(x) === semanticKey) ? q : [it, ...q]);
            return;
          }
        }
        if (last.kind === "yes") await M.undoYes(it);
        else if (last.kind === "no") await M.undoNo(it);
        setUndo((u) => u.slice(0, -1));
        setCounts((c) => ({ ...c, [last.kind]: c[last.kind] - 1 }));
        if (tabKey === "tags_semantics") {
          semanticHandled.current.delete(keyOf(it));
          semanticCommitted.current.delete(keyOf(it));
          seen.current = new Set(semanticHandled.current.keys());
          setQueue([]);
          await load(true);
        } else setQueue((q) => [it._orig || it, ...q]); // (the card as it was shown)
      } catch (e) {
        setState((st) => ({ ...st, note: "Couldn't undo: " + e.message }));
      } finally {
        setBusy(false);
      }
    }

    // Batch view: the groups, then the chosen group's suggestions (all of them)
    const batchLoad = async (gid, fresh) => {
      const result = await (M.batchLoad ? M.batchLoad(gid, fresh,
        tab === "tags_semantics" ? [...semanticHandled.current.keys()] : undefined, fresh) : tab === "faces"
        ? ask({ mode: "face_review", performer: gid, limit: 400, favourites: (new URLSearchParams(location.search).get("fav") === "1") })
        : tab === "check" ? ask({ mode: "check", group: gid, limit: gid ? 400 : 1, fresh: !!fresh, only: M.checkOnly })
        : ask({ mode: "tag_review", tag: gid, limit: 400, fresh: !!fresh }));
      return result;
    };
    React.useEffect(() => {
      if (!inBatch) return undefined;
      let live = true;
      setBatch({ state: "loading" });
      (async () => {
        try {
          // the groups are per tab: Tags' groups are tags, Faces' performers
          let gs = groupsFor.current === tabKey + "|" + only ? groups : null;
          let first = null;  // (the groups' answer: it has the pictures too, when they all came back in it)
          if (!gs || batchKey) {
            first = await batchLoad(only || null, batchFresh.current);
            batchFresh.current = false;
            // (all of them came back - fewer than the 400 asked for - so each group's pictures are all in it)
            batchFirst.current = { sig: tabKey + "|" + only, items: first.items || [], all: (first.items || []).length < 400 };
            gs = sortGroups((first.groups || []).filter((g) => !only || String(g.id) === String(only)), batchSort);
            if (live) { groupsFor.current = tabKey + "|" + only; setGroups(gs); }
          }
          const gid = gs.some((g) => String(g.id) === String(group)) ? group : (gs[0] || {}).id;
          if (!gid) { live && setBatch({ state: "done", items: [] }); return; }
          if (live && gid !== group) { setGroup(gid); return; }  // (picking it runs this again, for that group)
          const gOf = (it) => String(tab === "faces" ? it.performer : tab === "check" ? null : it.tag);
          const pool = batchFirst.current && batchFirst.current.sig === tabKey + "|" + only && tab !== "check" && !M.batchLoad
            ? batchFirst.current : null;
          const mine = pool ? pool.items.filter((it) => gOf(it) === String(gid)) : [];
          const g0 = gs.find((g) => String(g.id) === String(gid));
          const reuse = mine.length && g0 && (pool.all || mine.length >= g0.count);
          if (reuse) pool.items = pool.items.filter((it) => gOf(it) !== String(gid));  // (once: after an answer it's asked again)
          const r = reuse ? { items: mine } : await batchLoad(gid);
          const items = (r.items || []).map((it) => ({ ...it, picture: here(it.picture, it.kind, it.id) }));
          if (!items.length && live) {
            // (a group that turns out empty - answered or changed since it was counted: on to the next one, not stuck)
            const rest = gs.filter((g0) => String(g0.id) !== String(gid));
            setGroups(rest);
            if (rest.length) setGroup(rest[0].id);
            else setBatch({ state: "done", items: [] });
            return;
          }
          // (Check: everything starts as kept - you pick what to remove)
          if (live) { setBatch({ state: "done", items }); setBatchOff(tab === "check" ? new Set(items.map(keyOf)) : new Set()); }
        } catch (e) {
          live && setBatch({ state: "error", message: e.message });
        }
      })();
      return () => { live = false; };
    }, [inBatch, tabKey, group, batchKey, only]);

    React.useEffect(() => {
      if (groupsFor.current && groupsFor.current !== tabKey + "|" + only) {
        setGroups(null);
        setGroup(null);
        setBatch({ state: "loading" });
      }
    }, [tabKey, only, favOnly]);

    async function checkBatchAnswer(kind) {
      const items = batch.items.slice(0, batchMax);
      const field = CHECK_FIELD[String(group)[0]];
      const id = String(group).slice(2);
      // (on Check, an item in batchOff is one you marked "it fits")
      const remove = kind === "yes" ? items.filter((it) => !batchOff.has(keyOf(it))) : [];
      const fits = kind === "yes" ? items.filter((it) => batchOff.has(keyOf(it))) : kind === "none" ? items : [];
      const removed = remove.map((it) => `${it.kind}:${it.id}`);
      const pairs = fits.map((it) => [`${it.kind}:${it.id}`, String(group)]);
      if (removed.length) await setOnKeys(removed, field, id, "REMOVE");
      if (tabKey === "tags_semantics_check" && removed.length) {
        await ask({ mode: "text_semantics_feedback", decisions: removed.map((key) => ({
          image_id: key.split(":")[1], tag_id: id, action: "no",
        })) });
      }
      if (pairs.length) await ask({ mode: "check_keep_many", pairs, keep: true });
      if (removed.length || pairs.length) {
        setUndo((u) => [...u.slice(-19), { kind: "batch", batch: { check: true, field, id, removed, pairs } }]);
        setCounts((c) => ({ ...c, no: c.no + removed.length, yes: c.yes + pairs.length }));
      }
    }

    async function batchAnswer(kind) {
      if (!batch || !batch.items || busy) return;
      setBusy(true);
      const items = batch.items.slice(0, batchMax);
      const later = batch.items.slice(batchMax); // (the rest of this group, shown next)
      const field = tab === "faces" ? "performer_ids" : "tag_ids";
      const yes = tab === "check" ? [] : kind === "yes" ? items.filter((it) => !batchOff.has(keyOf(it))) : [];
      const no = tab === "check" ? [] : kind === "yes" ? items.filter((it) => batchOff.has(keyOf(it))) : kind === "none" ? items : [];
      try {
        if (M.batchAnswer) {  // (a tab with its own batch answer: Last night)
          if (tabKey === "tags_semantics") await flushSemanticPending();
          const r = await M.batchAnswer(kind, items, batchOff, keyOf);
          if (tabKey === "tags_semantics") {
            for (const it of items) semanticHandled.current.set(keyOf(it), kind === "skip" ? "skipped" : "answered");
            seen.current = new Set(semanticHandled.current.keys());
          }
          if (r && (r.removed.length || r.kept.length)) {
            setUndo((u) => [...u.slice(-19), { kind: "batch", batch: { own: r } }]);
            setCounts((c) => ({ ...c, no: c.no + r.counts.no, yes: c.yes + r.counts.yes }));
          }
        } else if (tab === "check") await checkBatchAnswer(kind);
        if (yes.length && !M.handlesBatch) {
          await setOnKeys(yes.map((it) => `${it.kind}:${it.id}`), field, group, "ADD");
          if (tab === "faces") yes.slice(0, 8).forEach((it) => ask({ mode: "face_confirm", performer: it.performer, emb: it.emb }).catch(() => {}));
        }
        if (no.length && !M.handlesBatch) {
          const pairs = no.map((it) => [`${it.kind}:${it.id}`, tab === "faces" ? it.performer : it.tag]);
          await ask({ mode: "review_no_many", kind: tab, pairs, no: true });
        }
        const gname = ((groups || []).find((g0) => String(g0.id) === String(group)) || {}).name;
        if ((yes.length || no.length) && !M.handlesBatch) {
          setUndo((u) => [...u.slice(-19), { kind: "batch", batch: { field, id: group, name: gname, added: yes.map((it) => `${it.kind}:${it.id}`), rejected: no } }]);
          setCounts((c) => ({ ...c, yes: c.yes + yes.length, no: c.no + no.length }));
          if (tab === "tags" && no.length && gname) noTally.current[gname] = (noTally.current[gname] || 0) + no.length;
        }
        if (tab === "tags_semantics" && (yes.length || no.length)) {
          groupsFor.current = "";
          setGroups(null);
          setGroup(null);
          setBatchKey((k) => k + 1);
          batchToTop();
          return;
        }
        // more in this group: the next ones, same group
        if (later.length && kind !== "skip") {
          setGroups((gs0) => (gs0 || []).map((g) => (String(g.id) === String(group) ? { ...g, count: Math.max(later.length, (g.count || 0) - items.length) } : g)));
          setBatch({ state: "done", items: later });
          batchToTop();
          return;
        }
        // on to the next group (answered ones leave the list; a skipped one stays)
        const gs = groups || [];
        const i = gs.findIndex((g) => String(g.id) === String(group));
        const rest = kind === "skip" ? gs : gs.filter((g) => String(g.id) !== String(group));
        const next = kind === "skip" ? gs[(i + 1) % gs.length] : rest[Math.min(Math.max(i, 0), rest.length - 1)];
        setGroups(rest);
        setBatch({ state: "loading" });
        setGroup(next ? next.id : null);
        if (!next) setBatch({ state: "done", items: [] });
        batchToTop();
      } catch (e) {
        setState((st) => ({ ...st, note: "Couldn't save that: " + e.message }));
      } finally {
        setBusy(false);
      }
    }

    // New tab: have the AI read the text in the current card's pictures for
    // account names - one card at a time, once it's been showing a moment
    const curSig = tab === "new" && cur && cur.type === "new" ? cur.sig : null;
    React.useEffect(() => {
      if (!curSig || aiNames[curSig] || reading.current) return undefined;
      const it = cur;
      const t = setTimeout(() => {
        if (reading.current) return;
        reading.current = true;
        setAiNames((a) => ({ ...a, [it.sig]: { state: "reading" } }));
        ask({ mode: "new_perf_read", keys: it.keys.slice(0, 12) })
          .then((r) => {
            const found = (r && r.names) || [];
            setAiNames((a) => ({ ...a, [it.sig]: { state: "done", names: found } }));
            // nothing typed or guessed yet: take the AI's best
            if (found.length && !it.name) setNames((n) => (n[it.sig] ? n : { ...n, [it.sig]: found[0].name }));
          })
          .catch((e) => setAiNames((a) => ({ ...a, [it.sig]: { state: "error", message: e.message } })))
          .finally(() => { reading.current = false; setReadTick((n) => n + 1); });
      }, 1200);
      return () => clearTimeout(t);
    }, [curSig, aiNames[curSig || ""], readTick]);

    // keyboard: right = yes, left = not them, down = skip, Z / Backspace = undo
    React.useEffect(() => {
      const onKey = (e) => {
        if (zoom || confirmNew || allOf || pickExisting || (view !== "swipe" && !M.card)) return;
        if (inBatch) return;
        if (e.target.closest && e.target.closest("input, textarea, select")) return;
        if (e.key === "ArrowRight") answer("yes");
        else if (e.key === "ArrowLeft") answer("no");
        else if (e.key === "ArrowDown") { e.preventDefault(); answer("skip"); }
        else if (e.key === "z" || e.key === "Backspace") takeBack();
        else return;
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    });

    React.useEffect(() => {
      if (!String(tabKey).startsWith("tags") || nudge) return;
      const answered = counts.yes + counts.no;
      if (counts.no < NUDGE_MIN_NO || counts.no < answered * NUDGE_SHARE) return;
      const today = new Date().toDateString();
      try {
        if (localStorage.getItem("bta-health-nudge-off") === "1" || localStorage.getItem("bta-health-nudge-day") === today) return;
        localStorage.setItem("bta-health-nudge-day", today);
      } catch (e) { /* (no storage: at most once this visit) */ }
      const top = Object.entries(noTally.current).sort((a, b) => b[1] - a[1]).filter(([, n]) => n >= 5).slice(0, 2);
      setNudge({ no: counts.no, top });
    }, [counts.no]);
    React.useEffect(() => {
      if (!nudge || nudge.gone) return undefined;
      const t = setTimeout(() => setNudge((n0) => (n0 ? { ...n0, gone: true } : n0)), NUDGE_SECS * 1000);
      return () => clearTimeout(t);
    }, [nudge]);

    // swipe the card sideways (up and down still scrolls the page)
    const onDown = (e) => {
      if (busy || e.button > 0) return;
      if (e.target.closest && e.target.closest("input, button, a")) return;
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    };
    const onMove = (e) => {
      const s0 = start.current;
      if (!s0 || s0.id !== e.pointerId) return;
      const dx = e.clientX - s0.x, dy = e.clientY - s0.y;
      if (!s0.moved) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { start.current = null; return; }
        if (Math.abs(dx) < 10) return;
        s0.moved = true;
        e.currentTarget.setPointerCapture && e.currentTarget.setPointerCapture(e.pointerId);
      }
      setDrag({ dx });
    };
    const onUp = (e) => {
      const s0 = start.current;
      start.current = null;
      if (s0 && !s0.moved && cur && e.target.closest && e.target.closest(".bta-fr-pic")) {
        // a card of several pictures (new performer, studio) has no one picture to show big - show all of them
        if (!picOf(cur) && (cur.samples || cur.all)) setAllOf(cur);
        else setZoom({ ...cur, picture: picOf(cur) });
        return;
      }
      if (!s0 || !s0.moved) return;
      const dx = e.clientX - s0.x;
      const w = e.currentTarget.offsetWidth || 300;
      if (dx > Math.min(120, w * 0.3)) answer("yes");
      else if (dx < -Math.min(120, w * 0.3)) answer("no");
      else setDrag(null);
    };

    const pct = (n) => Math.min(tab === "faces" ? 99 : 100, n) + "%";
    const done = counts.yes + counts.no + counts.skip;
    const left = queue.length + total; // on screen + not fetched yet
    const tint = drag ? Math.max(-1, Math.min(1, drag.dx / 140)) : 0;

    // When a list runs out (or has nothing), Review moves on to the next list of the same row - Faces: Suggested,
    // Check, Similar, New - skipping empty ones, until the row's last. Not when you picked this list from the menu
    // yourself, or are looking at one performer / tag (or favourites only).
    const emptyNow = inBatch
      ? !!(groups && groupsFor.current === tabKey + "|" + only && groups.length === 0 && batch && batch.state === "done")
      : !state.loading && !state.error && !cur && left <= 0 && queueOf.current === memoryKey(tabKey, only, favOnly);
    const nextList = grp.actions[grp.actions.indexOf(tabKey) + 1];
    const autoTo = emptyNow && nextList && !only && !favOnly && params.get("picked") !== "1" ? nextList : null;
    React.useEffect(() => {
      if (!autoTo) return undefined;
      const t = setTimeout(() => goTo(`${REVIEW_PAGE}?mode=${autoTo}&from=${movedFrom ? movedFrom + "," + tabKey : tabKey}`), 1100);
      return () => clearTimeout(t);
    }, [autoTo]);
    const movingOn = autoTo && h("div", { className: "bta-fr-movingon", role: "status" },
      `Nothing left here - moving on to ${ACTIONS[autoTo].label}…`);

    let bodyEl;
    if (state.loading && !cur) {
      bodyEl = h("div", { className: "bta-fr-empty" }, state.progress || M.loading || (tab === "faces" ? "Looking for strong matches…" : "Looking for confident tags…"));
    } else if (state.error && !cur) {
      bodyEl = h("div", { className: "bta-fr-empty" }, "Couldn't load matches: " + state.error,
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => load(true) }, "Try again"));
    } else if (!cur && !inBatch) {  // (Batch view has its own lists, below)
      bodyEl = h("div", { className: "bta-fr-empty" },
        h("div", { className: "bta-fr-done" }, done ? "All done 🎉" : "Nothing to review"),
        movingOn || h("div", null, done
          ? `${counts.yes} added · ${counts.no} not them · ${counts.skip} skipped`
          : M.empty),
        tabKey === "tags_semantics" && semanticPendingCount > 0 && h("div", null, `${semanticPendingCount} Text Semantics decision${semanticPendingCount === 1 ? "" : "s"} waiting to be saved.`),
        tabKey === "tags_semantics" && semanticPendingCount > 0 && h("button", { type: "button", className: "btn btn-secondary btn-sm",
          disabled: busy, onClick: retrySemanticListBatch }, busy ? "Saving…" : "Retry updating suggestions"),
        undo.length > 0 && h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: takeBack }, "↶ Undo last"),
        endButtons());
    } else if (tab === "new") {
      const typed = names[cur.sig] != null ? names[cur.sig] : cur.name || "";
      const assign = cur.type === "assign";
      const out = leftOut[cur.sig] || new Set();
      const total = (cur.all || []).length || cur.count;
      const using = total - out.size;
      bodyEl = h(React.Fragment, null,
        h("div", {
          className: "card bta-fr-card" + (drag ? " bta-fr-dragging" : ""),
          style: drag ? { transform: `translateX(${drag.dx}px) rotate(${drag.dx / 25}deg)` } : null,
          onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: () => { start.current = null; setDrag(null); },
        },
          h("div", { className: "bta-fr-pic bta-np-pics n" + Math.min(cur.samples.length, 6) },
            cur.samples.map((smp) => h("button", {
              key: smp.kind + smp.id, type: "button", className: "bta-np-pic", title: "See all of them",
              onClick: () => setAllOf(cur),
            }, h("img", { src: smp.picture, alt: "", draggable: false, loading: "lazy" }),
              smp.kind === "scene" && h("span", { className: "bta-fr-tile-kind" }, "▶"))),
            h("button", { type: "button", className: "bta-np-seeall", onClick: () => setAllOf(cur) },
              out.size ? `Using ${using} of ${total} · change` : `See all ${total}`),
            h("span", { className: "bta-fr-stamp bta-fr-yes", style: { opacity: Math.max(0, tint) } }, assign ? "YES" : "CREATE"),
            h("span", { className: "bta-fr-stamp bta-fr-no", style: { opacity: Math.max(0, -tint) } }, "NO")),
          h("div", { className: "bta-fr-who" },
            assign
              ? h("a", { href: `/performers/${cur.performer.id}`, className: "bta-fr-avatar-btn", title: `See ${cur.performer.name}'s page`, draggable: false,
                  onPointerDown: (e) => e.stopPropagation(),
                  onClick: (e) => { if (plainClick(e)) { reviewReturn = `/performers/${cur.performer.id}`; goTo(`/performers/${cur.performer.id}`); } } },
                  h("img", { className: "bta-fr-avatar", src: `/performer/${cur.performer.id}/image`, alt: "", draggable: false }),
                  h("span", { className: "bta-fr-avatar-hint" }, "View"))
              : h("span", { className: "bta-np-new", "aria-hidden": true }, "+"),
            h("div", { className: "bta-fr-text" },
              assign
                ? h("div", { className: "bta-fr-q" }, "Is this ", h("b", null, cur.performer.name), "?")
                : h("div", { className: "bta-fr-q" }, "New performer?"),
              !assign && h("input", {
                className: "bta-np-name", type: "text", value: typed, placeholder: "Their name",
                onChange: (e) => setNames((n) => ({ ...n, [cur.sig]: e.target.value })),
                onKeyDown: (e) => { if (e.key === "Enter") answer("yes"); },
              }),
              !assign && (ideasOf(cur).length > 0 || (aiNames[cur.sig] || {}).state === "reading") && h("div", { className: "bta-np-ideas" },
                ideasOf(cur).map((nm) => h("button", {
                  key: nm.name, type: "button", title: nm.why,
                  className: "bta-np-idea" + (typed === nm.name ? " active" : ""),
                  onClick: () => setNames((n) => ({ ...n, [cur.sig]: nm.name })),
                }, (/AI read/.test(nm.why) ? "🔍 " : "") + nm.name)),
                (aiNames[cur.sig] || {}).state === "reading" && h("span", { className: "bta-np-reading" }, "🔍 Reading the pictures' text…")),
              !assign && h("button", { type: "button", className: "bta-np-existing", onClick: () => setPickExisting(cur) },
                "…or add to a performer you already have"),
              h("div", { className: "bta-fr-meta" }, cur.reasons.join(" · ")),
              h("div", { className: "bta-fr-meta" }, assign
                ? `Yes adds them to ${using === total ? (total === 1 ? "the one" : `all ${total}`) : `${using} of the ${total}`} without a performer and learns this face.`
                : `Adds them to ${using === total ? `all ${total}` : `${using} of the ${total}`}; the first picture becomes their profile picture.`)))),
        next && next.samples && next.samples[0] && h("link", { rel: "preload", as: "image", href: next.samples[0].picture }),
        h("div", { className: "bta-fr-actions" },
          h("button", { type: "button", className: "btn btn-danger bta-fr-btn bta-fr-btn-no", disabled: busy, onClick: () => answer("no") },
            assign ? "✕ Not them" : "✕ No"),
          h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", disabled: busy, onClick: () => answer("skip") }, "Skip"),
          h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: busy, onClick: () => answer("yes") },
            assign ? "✓ Yes, add" : "✓ Create")));
    } else if (tab === "tagtidy") {
      bodyEl = h(TagTidyCard, {
        it: cur, next, drag, tint, busy,
        out: leftOut[cur.sig] || new Set(),
        keep: (studioPick[cur.sig] || {}).keep || cur.keep,
        swapped: !!(studioPick[cur.sig] || {}).swap,
        onSwap: () => setStudioPick((sp) => ({ ...sp, [cur.sig]: { ...(sp[cur.sig] || {}), swap: !(sp[cur.sig] || {}).swap } })),
        setKeep: (id) => { setStudioPick((sp) => ({ ...sp, [cur.sig]: { keep: id } })); setNames((n) => { const c0 = { ...n }; delete c0[cur.sig]; return c0; }); },
        name: names[cur.sig],
        setName: (v) => setNames((n) => ({ ...n, [cur.sig]: v })),
        onAll: () => setAllOf(cur),
        onExisting: () => setPickTag(cur),
        onPage: (path) => { reviewReturn = path; goTo(path); },
        answer,
        handlers: { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: () => { start.current = null; setDrag(null); } },
      });
    } else if (tab === "galleries") {
      bodyEl = h(GalleryCard, {
        it: cur, next, drag, tint, busy,
        out: leftOut[cur.sig] || new Set(),
        toggle: (key) => setLeftOut((lo) => { const s0 = new Set(lo[cur.sig] || []); if (s0.has(key)) s0.delete(key); else s0.add(key); return { ...lo, [cur.sig]: s0 }; }),
        name: names[cur.sig],
        setName: (v) => setNames((n) => ({ ...n, [cur.sig]: v })),
        onAll: () => setAllOf(cur),
        onPage: (path) => { reviewReturn = path; goTo(path); },
        answer,
        handlers: { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: () => { start.current = null; setDrag(null); } },
      });
    } else if (tab === "studios") {
      bodyEl = h(StudioCard, {
        it: cur, next, drag, tint, busy,
        out: leftOut[cur.sig] || new Set(),
        pick: studioPick[cur.sig] || {},
        name: names[cur.sig],
        setName: (v) => setNames((n) => { const c0 = { ...n }; if (v == null) delete c0[cur.sig]; else c0[cur.sig] = v; return c0; }),
        setPick: (v) => setStudioPick((sp) => ({ ...sp, [cur.sig]: v })),
        onAll: () => setAllOf(cur),
        onExisting: () => setPickStudio(cur),
        onZoom: (x, list) => setZoom({ ...x, name: "", _list: list }),
        onPage: (path) => { reviewReturn = path; goTo(path); },
        answer,
        handlers: { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: () => { start.current = null; setDrag(null); } },
      });
    } else if (inBatch) {
      const mine = groupsFor.current === tabKey + "|" + only ? groups || [] : [];
      const g = mine.find((x) => String(x.id) === String(group));
      const allItems = (batch && batch.items) || [];
      const items = allItems.slice(0, batchMax);
      const total = Math.max(allItems.length, (g && g.count) || 0); // (the group's count: it loads up to 400 at a time)
      const moreAfter = total - items.length;
      const using = items.length - [...batchOff].filter((k) => items.some((it) => keyOf(it) === k)).length;
      const chk = tab === "check";
      const gTag = chk ? String(group).startsWith("t:") : tab === "tags";
      const gId = chk ? String(group).slice(2) : group;
      const avatar = g && (chk ? checkAvatar(String(group)[0], gId) : gTag ? `/tag/${gId}/image` : `/performer/${gId}/image`);
      const gWhat = chk ? String(group)[0] : gTag ? "t" : "p";
      const gPage = g && /^\d+$/.test(String(gId)) && (gWhat === "t" ? `/tags/${gId}` : gWhat === "g" ? `/galleries/${gId}` : gWhat === "p" ? `/performers/${gId}` : null);
      bodyEl = !g
        ? h("div", { className: "bta-fr-empty" }, batch && batch.state === "loading" ? "Loading…"
            : h(React.Fragment, null,
                h("div", { className: "bta-fr-done" }, counts.yes + counts.no ? "All done 🎉" : "Nothing to review"),
                movingOn || h("div", null, counts.yes + counts.no ? `${counts.yes} added · ${counts.no} no` : M.empty),
                endButtons()))
        : h("div", { className: "bta-batch" + (batchBig ? " big" : ""), ref: batchBox },
            h("div", { className: "bta-batch-head", ...bigTouch },
              gPage
                ? h("a", { href: gPage, className: "bta-fr-avatar-btn", title: `See ${g.name}'s page`, draggable: false,
                    onClick: (e) => { if (plainClick(e)) { reviewReturn = gPage; goTo(gPage); } } },
                    h("img", { className: gTag ? "bta-fr-avatar bta-fr-avatar-tag" : "bta-fr-avatar", src: avatar, alt: "", draggable: false }),
                    h("span", { className: "bta-fr-avatar-hint" }, "View"))
                : h("img", { className: gTag ? "bta-fr-avatar bta-fr-avatar-tag" : "bta-fr-avatar", src: avatar, alt: "" }),
              h("div", { className: "bta-batch-title" },
                h("div", { className: "bta-fr-q" }, ...linkName(chk ? ["Remove ", h("b", { key: "n" }, g.name), " from these?"]
                  : tab === "faces" ? ["Is this ", h("b", { key: "n" }, g.name), "?"] : ["Tag them ", h("b", { key: "n" }, g.name), "?"], gPage)),
                h("select", { className: "bta-batch-pick", value: String(group), onChange: (e) => setGroup(e.target.value), "aria-label": "Which group" },
                  (groups || []).map((x) => h("option", { key: x.id, value: String(x.id) }, `${x.name} (${x.count})`))))),
            items.length > 1 && h("div", { className: "bta-batch-all", ...bigTouch },
              h("button", { type: "button", className: "bta-fr-chip", onClick: () => setBatchOff(chk ? new Set() : new Set()) },
                chk ? "Mark all to remove" : "Select all"),
              h("button", { type: "button", className: "bta-fr-chip", onClick: () => setBatchOff(new Set(items.map(keyOf))) },
                chk ? "Keep all" : "Deselect all")),
            moreAfter > 0 && h("div", { className: "bta-all-hint bta-batch-more" }, `Showing ${items.length} of ${total.toLocaleString()} - the next ${Math.min(batchMax, moreAfter)} come after you answer these (setting: "Review: most pictures Batch view shows at once").`),
            h("div", { className: "bta-all-hint bta-batch-hint" }, batch && batch.state === "loading" ? "Loading them…"
              : chk && tabKey === "tags_night" ? "Added last night. They're all kept until you tap the ones that don't fit (they turn grey with ✕: taken off). ⤢ to see one big."
              : chk ? `These look out of place, but they're all kept until you tap the ones that ${gTag ? "really don't fit" : "aren't them"} (they turn grey with ✕: taken off). ⤢ to see one big.`
              : `Tap the ones that ${tab === "faces" ? "aren't them" : "don't fit"} - they turn grey with ✕ and are marked no. ⤢ to see one big.`),
            h("div", { className: "bta-all-grid bta-batch-grid" + (chk ? " chk" : ""), ...gridEvents },
              items.map((it) => {
                const k = keyOf(it);
                // (one look everywhere: grey with ✕ is a No - left out, or taken off - and a normal picture with ✓ is
                //  a yes - added, or kept. On Check / Last night batchOff holds the kept ones.)
                const no = chk ? !batchOff.has(k) : batchOff.has(k);
                return h("div", { key: k, className: "bta-all-tile" + (no ? " off" : "") },
                  h("button", { type: "button", className: "bta-all-pick", "aria-pressed": !no,
                    title: chk ? (no ? "Taken off - tap to keep it" : "Kept - tap to take it off") : no ? "Left out - tap to put it back" : "Tap to leave it out",
                    onClick: () => setBatchOff((s0) => { const n0 = new Set(s0); if (n0.has(k)) n0.delete(k); else n0.add(k); return n0; }) },
                    h("img", { src: it.picture, alt: "", loading: "lazy", draggable: false }),
                    h("span", { className: "bta-all-mark" }, no ? "✕" : "✓"),
                    (it.kind === "scene" || it.kind === "marker") && h("span", { className: "bta-fr-tile-kind" }, it.kind === "marker" ? "▶ Marker " + clock(it.start) : "▶ Scene"),
                    h("span", { className: "bta-batch-score" }, it.job ? shortJob(it.job) : chk ? (it.what === "p" ? "no face" : `${it.score}%`) : tab === "faces" ? (it.score == null && it.look != null ? `look ${it.look}%` : `${Math.min(99, it.score)}%`) : `${it.score}%`)),
                  h("button", { type: "button", className: "bta-all-view", title: "See it big", "aria-label": "See it big",
                    onClick: () => setZoom({ ...it, _list: items, _ctx: "batch" }) }, "⤢"));
              })),
            chk
              ? h("div", { className: "bta-batch-foot" },
                  h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: busy || !items.length || using > 0,
                    title: "Keep them all and don't ask about them again", onClick: () => batchAnswer("none") }, "✓ All fit"),
                  h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", disabled: busy, onClick: () => batchAnswer("skip") }, "Skip"),
                  h("button", { type: "button", className: "btn btn-danger bta-fr-btn bta-fr-btn-no", disabled: busy || !using, onClick: () => batchAnswer("yes") },
                    using ? `✕ Remove from ${using}` + (items.length - using ? ` · ${items.length - using} fit` : "") : "Tap the ones to remove"))
              : h("div", { className: "bta-batch-foot" },
                  h("button", { type: "button", className: "btn btn-danger bta-fr-btn bta-fr-btn-no", disabled: busy || !items.length, onClick: () => batchAnswer("none") }, "✕ None"),
                  h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", disabled: busy, onClick: () => batchAnswer("skip") }, "Skip"),
                  h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: busy || !using, onClick: () => batchAnswer("yes") },
                    `✓ Add to ${using}` + (items.length - using ? ` · ${items.length - using} no` : ""))),
            tabKey === "tags_semantics" && h("div", { className: "bta-fr-extra-actions" },
              h("button", { type: "button", className: "btn btn-outline-danger btn-sm bta-fr-exclude-tag",
                disabled: busy, onClick: () => excludeSemanticTag({ tag: group, name: g.name }, true) },
                "Add tag to exclusions list")));
    } else if (view === "list") {
      const more = total;
      bodyEl = h(React.Fragment, null,
        tabKey === "tags_semantics" && semanticPendingCount > 0 && h("div", { className: "bta-fr-meta" },
          `${semanticPendingCount} Yes/No decision${semanticPendingCount === 1 ? "" : "s"} queued; suggestions refresh when this visible set is classified.`),
        h("div", { className: "bta-fr-grid" },
          shown.map((it) => {
            const k = keyOf(it);
            const saving = working.has(k);
            return h("div", { key: k, className: "bta-fr-tile" + (saving ? " saving" : "") },
              h("button", { type: "button", className: "bta-fr-tile-pic", title: "See it big", onClick: () => setZoom({ ...it, picture: picOf(it) }) },
                h("img", { src: picOf(it), alt: "", loading: "lazy", draggable: false }),
                (it.kind === "scene" || it.kind === "marker") && h("span", { className: "bta-fr-tile-kind" }, it.kind === "marker" ? "▶ Marker " + clock(it.start) : "▶ Scene")),
              h("a", { href: M.page(it), className: "bta-fr-tile-who", title: `See ${it.name}'s page`, draggable: false,
                onClick: (e) => { if (plainClick(e)) { reviewReturn = M.page(it); goTo(M.page(it)); } } },
                h("img", { className: tab === "tags" || (tab === "check" && it.what !== "p") ? "bta-fr-avatar-tag" : "", src: M.avatar(it), alt: "", loading: "lazy" }),
                h("span", { className: "bta-fr-tile-name" }, it.name)),
              h("div", { className: "bta-fr-tile-meta" },
                M.tileMeta ? M.tileMeta(it, pct)
                : tab === "faces"
                  ? (it.score == null && it.look != null ? `no face · ${it.look}% of look-alikes are them` : `${pct(it.score)} alike`) + (it.times && it.times.length ? ` · ${it.times.map(clock).join(", ")}` : "")
                  : tab === "check" ? (it.what === "p" ? "Face not found" : `${it.score}% of look-alikes`)
                  : `${pct(it.score)} · ${it.near}/20 look-alikes`),
              h("div", { className: "bta-fr-tile-actions" + (M.excludeTag ? " semantic" : "") },
                h("button", { type: "button", className: "bta-fr-tile-btn no", disabled: saving || (tabKey === "tags_semantics" && view === "list" && busy), onClick: () => answer("no", it) },
                  M.listNo || (tab === "faces" ? "✕ Not them" : "✕ No")),
                h("button", { type: "button", className: "bta-fr-tile-btn yes", disabled: saving || (tabKey === "tags_semantics" && view === "list" && busy), onClick: () => answer("yes", it) },
                  M.listYes || "✓ Add"),
                M.excludeTag && h("button", { type: "button", className: "btn btn-outline-danger btn-sm bta-fr-exclude-tag",
                  disabled: saving || busy, onClick: () => excludeSemanticTag(it, false) }, "Add tag to exclusions list")));
          })),
        more > 0 && h("button", { type: "button", className: "bta-fr-more", disabled: state.loading || busy,
          onClick: () => load(false) }, state.loading ? "Loading…" : `Show more (${more} left)`),
        more === 0 && h("div", { className: "bta-fr-empty bta-fr-endlist" }, "That's all of them for now.", endButtons()));
    } else {
      bodyEl = h(React.Fragment, null,
        h("div", {
          className: "card bta-fr-card" + (drag ? " bta-fr-dragging" : ""),
          style: drag ? { transform: `translateX(${drag.dx}px) rotate(${drag.dx / 25}deg)` } : null,
          onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: () => { start.current = null; setDrag(null); },
        },
          h("div", { className: "bta-fr-pic" },
            h("img", { src: picOf(cur), alt: "", draggable: false, key: keyOf(cur) }),
            h("span", { className: "bta-fr-stamp bta-fr-yes", style: { opacity: Math.max(0, tint) } }, M.yesStamp || "YES"),
            h("span", { className: "bta-fr-stamp bta-fr-no", style: { opacity: Math.max(0, -tint) } }, M.noStamp)),
          h("div", { className: "bta-fr-who" },
            h("a", {
              href: M.page(cur), className: "bta-fr-avatar-btn", title: `See ${cur.name}'s page`, draggable: false,
              onPointerDown: (e) => e.stopPropagation(),
              onClick: (e) => { if (plainClick(e)) { reviewReturn = M.page(cur); goTo(M.page(cur)); } },
            },
              h("img", { className: "bta-fr-avatar" + (tab === "tags" || (tab === "check" && cur.what !== "p") ? " bta-fr-avatar-tag" : ""), src: M.avatar(cur), alt: "", draggable: false }),
              h("span", { className: "bta-fr-avatar-hint" }, "View")),
            h("div", { className: "bta-fr-text" },
              h("div", { className: "bta-fr-q" }, ...linkName(M.question(cur), M.page && M.page(cur))),
              h("div", { className: "bta-fr-meta" }, M.meta(cur, pct)),
              h("div", { className: "bta-fr-meta" },
                h("a", { href: cur.kind === "marker" ? `/scenes/${cur.scene}?t=${Math.round(cur.start || 0)}` : `/${cur.kind}s/${cur.id}`,
                  target: "_blank", rel: "noopener", onPointerDown: (e) => e.stopPropagation() },
                  (cur.kind === "marker" ? "Marker" : cur.kind === "scene" ? "Scene" : "Photo") + ": " + (cur.title || cur.id) + " ↗"),
                M.extra(cur))))),
        next && h("link", { rel: "preload", as: "image", href: next.picture }),
        h("div", { className: "bta-fr-actions" },
          h("button", { type: "button", className: "btn btn-danger bta-fr-btn bta-fr-btn-no", disabled: busy, onClick: () => answer("no") }, M.noLabel),
          h("button", { type: "button", className: "btn btn-secondary bta-fr-btn bta-fr-btn-skip", disabled: busy, onClick: () => answer("skip") }, "Skip"),
          h("button", { type: "button", className: "btn btn-success bta-fr-btn bta-fr-btn-yes", disabled: busy, onClick: () => answer("yes") }, M.yesLabel)),
        M.excludeTag && h("div", { className: "bta-fr-extra-actions" },
          h("button", { type: "button", className: "btn btn-outline-danger btn-sm bta-fr-exclude-tag",
            disabled: busy, onClick: () => excludeSemanticTag(cur, false) }, "Add tag to exclusions list")),
        h("div", { className: "bta-fr-hint" }, "Swipe right for yes, left for no.",
          h("span", { className: "bta-fr-keys" }, " Keys: → yes, ← no, ↓ skip, Z undo.")));
    }

    return h("div", { className: "bta-fr" },
      movedFrom && !autoTo && !movedGone && h("div", { className: "bta-fr-moved", role: "status" },
        h("span", null, (() => {
          const names = movedFrom.split(",").map((k) => ACTIONS[k].label);
          const list = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0];
          return `${list} had nothing left, so here's ${M.label}.`;
        })()),
        h("button", { type: "button", className: "bta-fr-moved-x", "aria-label": "Hide", onClick: () => setMovedGone(true) }, "✕")),
      nudge && !nudge.gone && h("div", { className: "bta-nudge", role: "status" },
        h("div", { className: "bta-nudge-text" },
          h("b", null, `That's a lot of No's (${nudge.no}).`), " ",
          nudge.top.length
            ? `${nudge.top.map(([n, c]) => `${n} (${c})`).join(" and ")} keep${nudge.top.length > 1 ? "" : "s"} coming up wrong. `
            : "",
          "Healthy tags shows which tags cast too wide a net and how to narrow them - or how to make suggestions stricter."),
        h("div", { className: "bta-nudge-acts" },
          h("button", { type: "button", className: "btn btn-primary btn-sm", onClick: () => goTo(HEALTH_PAGE) }, "🏷 Open Healthy tags"),
          h("button", { type: "button", className: "bta-nudge-link", onClick: () => setNudge({ ...nudge, gone: true }) }, "Not now"),
          h("button", { type: "button", className: "bta-nudge-link", onClick: () => {
            try { localStorage.setItem("bta-health-nudge-off", "1"); } catch (e) { /* (this visit only) */ }
            setNudge({ ...nudge, gone: true });
          } }, "Don't show again"))),
      h("div", { className: "bta-fr-head bta-fr-head2" },
        // row 1: the page, where you are in it, and Undo
        h("div", { className: "bta-fr-top" },
          helpH2("Review", "review.md", REVIEW_HELP[tabKey] || (String(tabKey).startsWith("studios") || String(tabKey).startsWith("galleries") ? "studios-and-galleries" : "")),
          h("span", { className: "bta-fr-sub2" },
            only && cur ? `${cur.name}: ` : only ? M.filterLabel : "",
            inBatch ? (groups && groupsFor.current === tabKey + "|" + only ? `${groups.length} group${groups.length === 1 ? "" : "s"}` : "") : cur || done ? `${Number(left).toLocaleString()} left` : "",
            done ? ` · ${counts.yes} added, ${counts.no} no` : ""),
          undo.length > 0 && h("button", { type: "button", className: "bta-fr-chip bta-fr-undo", disabled: busy, onClick: takeBack, title: "Take back your last answer" }, undoLabel())),
        // row 2: what to review (tabs), what to do (menu), and the view / sort / filter options (menu)
        h("div", { className: "bta-fr-bar" },
          h("div", { className: "bta-fr-tabs bta-fr-kinds", role: "tablist", "aria-label": "What to review" },
            rGroups.map((g) =>
              h("button", { key: g.key, type: "button", role: "tab", "aria-selected": grp.key === g.key,
                className: "bta-fr-tab" + (grp.key === g.key ? " active" : ""),
                onClick: () => grp.key !== g.key && goTo(`${REVIEW_PAGE}?mode=${lastAction(g)}`) }, g.label))),
          h(ReviewMenu, { className: "bta-rm-act", title: `${grp.label}: what to review`,
            label: h(React.Fragment, null, h("span", { className: "bta-rm-main" }, ACTIONS[tabKey].label),
              (() => {
                // a short count, like the mockup: 13k (the full number is in the line above and on hover)
                const n = inBatch ? (groups && groupsFor.current === tabKey + "|" + only ? groups.length : null) : cur || done ? Number(left) : null;
                if (n == null) return null;
                const short = n >= 10000 ? Math.round(n / 1000) + "k" : n >= 1000 ? (Math.round(n / 100) / 10) + "k" : String(n);
                return h("span", { className: "bta-rm-count", title: n.toLocaleString() + (inBatch ? " groups" : " left") }, short);
              })()) },
            (close) => grp.actions.map((k) => menuRow(k, ACTIONS[k].label, tabKey === k, () => { close(); if (tabKey !== k) goTo(`${REVIEW_PAGE}?mode=${k}&picked=1`); }))),
          h(ReviewMenu, { className: "bta-rm-opts bta-rm-iconbtn", title: "Options",
            label: h(React.Fragment, null, h("span", { className: "bta-rm-ico", "aria-hidden": "true" }, M.card ? "☰" : viewIcon(view)),
              h("span", { className: "bta-rm-main bta-rm-sr" },
                !M.card ? ({ swipe: "Swipe", list: "List", batch: "Batch" })[view] : "Options",
                // (the rest of the summary shows on a computer; a phone keeps the button small)
                h("span", { className: "bta-rm-more" }, [
                  inBatch ? (BATCH_SORTS.find(([k]) => k === batchSort) || BATCH_SORTS[0])[1] : "",
                  tabKey === "tags" && !inBatch ? (TAG_ORDERS.find(([k]) => k === tagOrd) || TAG_ORDERS[0])[1] : "",
                  tabKey === "tags_semantics" && !inBatch ? (SEMANTIC_ORDERS.find(([k]) => k === semanticOrd) || SEMANTIC_ORDERS[0])[1] : "",
                  tabKey === "tags_semantics_check" && !inBatch ? (SEMANTIC_CHECK_ORDERS.find(([k]) => k === semanticCheckOrd) || SEMANTIC_CHECK_ORDERS[0])[1] : "",
                  tabKey === "tags_semantics_similar" ? (SEMANTIC_PAIR_ORDERS.find(([k]) => k === semanticPairOrd) || SEMANTIC_PAIR_ORDERS[0])[1] : "",
                  favOnly ? "Favourites" : "",
                  only ? "Filtered" : ""].filter(Boolean).map((t) => " · " + t).join("")))) },
            (close) => [
              !M.card && h("div", { key: "vh", className: "dropdown-header bta-rm-head" }, "View"),
              ...(!M.card ? [["swipe", "Swipe", "one at a time"], ["list", "List", "all of them in a grid"], ["batch", "Batch", "one tag / performer at a time"]]
                .map(([v, label, hint]) => menuRow("v" + v, h(React.Fragment, null, h("span", { className: "bta-rm-vico", "aria-hidden": "true" }, viewIcon(v)), label),
                  view === v, () => { close(); setView(v); }, h("small", { className: "bta-rm-hint" }, hint))) : []),
              inBatch && h("div", { key: "bsh", className: "dropdown-header bta-rm-head" }, "Sort"),
              ...(inBatch ? BATCH_SORTS.map(([k, label]) => menuRow("b" + k, label, batchSort === k, () => { close(); if (batchSort !== k) pickBatchSort(k); })) : []),
              tabKey === "tags" && !inBatch && h("div", { key: "sh", className: "dropdown-header bta-rm-head" }, "Sort"),
              ...(tabKey === "tags" && !inBatch ? TAG_ORDERS.map(([k, label]) => menuRow("s" + k, label, tagOrd === k,
                () => { close(); if (tagOrd !== k) pickTagOrd(k, () => startOver(false)); })) : []),
              tabKey === "tags_semantics" && !inBatch && h("div", { key: "ssh", className: "dropdown-header bta-rm-head" }, "Sort"),
              ...(tabKey === "tags_semantics" && !inBatch ? SEMANTIC_ORDERS.map(([k, label]) => menuRow("ss" + k, label, semanticOrd === k,
                () => { close(); if (semanticOrd !== k) pickSemanticOrder(k, () => startOver(false)); })) : []),
              tabKey === "tags_semantics_check" && !inBatch && h("div", { key: "sch", className: "dropdown-header bta-rm-head" }, "Sort"),
              ...(tabKey === "tags_semantics_check" && !inBatch ? SEMANTIC_CHECK_ORDERS.map(([k, label]) => menuRow("sc" + k, label, semanticCheckOrd === k,
                () => { close(); if (semanticCheckOrd !== k) pickSemanticCheckOrder(k, () => startOver(false)); })) : []),
              tabKey === "tags_semantics_similar" && h("div", { key: "sph", className: "dropdown-header bta-rm-head" }, "Sort"),
              ...(tabKey === "tags_semantics_similar" ? SEMANTIC_PAIR_ORDERS.map(([k, label]) => menuRow("sp" + k, label, semanticPairOrd === k,
                () => { close(); if (semanticPairOrd !== k) pickSemanticPairOrder(k, () => startOver(false)); })) : []),
              (tab === "faces" || only) && h("div", { key: "fh", className: "dropdown-header bta-rm-head" }, "Filter"),
              tab === "faces" && menuRow("fav", "Favourite performers only", favOnly, () => {
                close();
                const q = new URLSearchParams(location.search);
                if (favOnly) q.delete("fav"); else q.set("fav", "1");
                goTo(`${location.pathname}?${q.toString()}`);
              }),
              only && menuRow("all", tab === "faces" ? "Show all performers" : "Show all tags", false,
                () => { close(); goTo(`${REVIEW_PAGE}?mode=${tabKey}` + (favOnly ? "&fav=1" : "")); }),
            ].filter(Boolean)))),
      state.note && h("div", { className: "bta-fr-note" }, state.note),
      instead && tabKey === "tags_markers" && h("div", { className: "bta-instead" },
        h("img", { src: instead.picture, alt: "", className: "bta-instead-pic" }),
        h("span", { className: "bta-instead-text" }, "Not ", h("b", null, instead.name), " - what is it?"),
        h("button", { type: "button", className: "btn btn-primary btn-sm", onClick: () => setPickInstead(true) }, "Pick a tag"),
        h("button", { type: "button", className: "bta-fr-chip", "aria-label": "Never mind", title: "Never mind", onClick: () => setInstead(null) }, "✕")),
      bodyEl,
      allOf && h(AllItems, {
        it: allOf, out: leftOut[allOf.sig] || new Set(),
        onToggle: (key) => setLeftOut((lo) => {
          const s0 = new Set(lo[allOf.sig] || []);
          if (s0.has(key)) s0.delete(key); else s0.add(key);
          return { ...lo, [allOf.sig]: s0 };
        }),
        onAll: (keep) => setLeftOut((lo) => ({ ...lo, [allOf.sig]: keep ? new Set() : new Set((allOf.all || []).map((x) => x.key)) })),
        onView: (x) => setZoom({ ...x, name: allOf.type === "assign" ? allOf.performer.name : "", _list: allOf.all, _ctx: "all", _sig: allOf.sig }),
        onClose: () => setAllOf(null),
        ...(allOf.st || allOf.tg || (allOf.gal && allOf.type !== "gdetails") ? {
          doLabel: (n) => (allOf.type === "gseries" ? `✓ Combine ${n} parts` : allOf.type === "add" || allOf.type === "gnew" || allOf.type === "tagnew" ? `✓ Create · ${n}` : `✓ Add ${n}`),
          onDo: () => { const one = allOf; setAllOf(null); answer("yes", one); },
        } : {}),
      }),
      zoom && h(ZoomView, {
        it: asScene(zoom), onClose: () => setZoom(null), list: zoom._list && zoom._list.map(asScene),
        onNav: (x) => setZoom((z) => ({ ...x, name: z.name, _list: z._list, _ctx: z._ctx, _sig: z._sig })),
        pick: zoom._ctx === "batch"
          ? { off: batchOff.has(keyOf(zoom)), check: tab === "check",
              toggle: () => setBatchOff((s0) => { const k = keyOf(zoom); const n0 = new Set(s0); if (n0.has(k)) n0.delete(k); else n0.add(k); return n0; }) }
          : zoom._ctx === "all"
          ? { off: (leftOut[zoom._sig] || new Set()).has(zoom.key),
              toggle: () => setLeftOut((lo) => { const n0 = new Set(lo[zoom._sig] || []); if (n0.has(zoom.key)) n0.delete(zoom.key); else n0.add(zoom.key); return { ...lo, [zoom._sig]: n0 }; }) }
          : null,
      }),
      pickInstead && instead && h(PickTag, {
        it: { near: queue.filter((x) => x.kind === "marker" && x.id === instead.id && String(x.tag) !== String(instead.tag))
          .map((x) => ({ id: x.tag, name: x.name })) },
        using: 1,
        title: "What is this marker?",
        nearLabel: "Also suggested for it",
        onCancel: () => setPickInstead(false),
        onPick: tagInstead,
      }),
      pickTag && h(PickTag, {
        it: pickTag,
        using: (() => { const o = leftOut[pickTag.sig]; return pickTag.keys.filter((k) => !(o && o.has(k))).length; })(),
        onCancel: () => setPickTag(null),
        onPick: (t) => { const one = pickTag; setPickTag(null); answer("yes", one, { tag: t }); },
      }),
      pickStudio && h(PickStudio, {
        it: pickStudio,
        using: (() => { const o = leftOut[pickStudio.sig]; return pickStudio.keys.filter((k) => !(o && o.has(k))).length; })(),
        onCancel: () => setPickStudio(null),
        onPick: (st) => { const one = pickStudio; setPickStudio(null); answer("yes", one, { studio: st }); },
      }),
      pickExisting && h(PickExisting, {
        it: (() => {  // only the ticked items
          const out0 = leftOut[pickExisting.sig];
          return out0 && out0.size ? { ...pickExisting, keys: pickExisting.keys.filter((k) => !out0.has(k)) } : pickExisting;
        })(),
        ideas: ideasOf(pickExisting),
        onCancel: () => setPickExisting(null),
        onPick: (p) => { setPickExisting(null); answer("yes", null, { existing: p }); },
      }),
      confirmNew && h(ConfirmNew, {
        it: confirmNew.it, name: confirmNew.name,
        onCancel: () => setConfirmNew(null),
        picture: (() => {
          const kept = new Set(confirmNew.it.keys);
          const p0 = confirmNew.it.samples.find((x) => kept.has(`${x.kind}:${x.id}`)) || (confirmNew.it.all || []).find((x) => kept.has(x.key));
          return p0 ? (p0.kind === "image" ? `/image/${p0.id}/image` : p0.picture) : null;
        })(),
        onCreate: (name, details) => {
          setNames((n) => ({ ...n, [confirmNew.it.sig]: name }));
          setConfirmNew(null);
          answer("yes", null, { name, details });
        },
      }));
  }

  // ---- Setup & troubleshooting page (/ai-setup) ----------------------------
  const SETUP_PAGE = "/ai-setup";
  const COMMON = [
    ["\"Can't reach Ollama\"", "Ollama isn't running, or Stash can't see it. On a Mac: brew services start ollama (or open the Ollama app); on Windows: start Ollama from the Start menu (it sits by the clock). Stash in Docker Desktop reaches it at http://host.docker.internal:11434; Stash installed directly at http://localhost:11434; Stash in Docker on Linux needs network_mode: host and http://127.0.0.1:11434. Set it under Setup: Ollama address."],
    ["Ollama or the face helper is on another computer (no SSH tunnel needed)", "By default each only answers the computer it runs on. On that computer, make Ollama listen on the network: Windows: setx OLLAMA_HOST 0.0.0.0, then quit Ollama by the clock and open it again; Mac app: launchctl setenv OLLAMA_HOST 0.0.0.0, then quit and reopen Ollama; Linux: sudo systemctl edit ollama, add [Service] and Environment=\"OLLAMA_HOST=0.0.0.0\", then sudo systemctl restart ollama. For the face helper run setup again with --listen-all (Windows: setup.ps1 -ListenAll). Let ports 11434 and 11535 through its firewall, then set Setup: Ollama address to http://<its IP>:11434 and the face helper address to http://<its IP>:11535. Neither has a password: only on a home network you trust (or a VPN like Tailscale)."],
    ["\"Ollama doesn't have the model\"", "On the computer running Ollama: ollama pull gemma3:4b (about 3.3 GB). If you set Setup: AI model (in Ollama) to something else, pull that one, and make sure it can see pictures."],
    ["\"Can't reach the face helper\" / faces and look-alikes do nothing", "Install it: from the add-on's folder run sh face-helper/setup.sh (on Windows, in PowerShell: powershell -ExecutionPolicy Bypass -File face-helper\\setup.ps1, with -ListenAll when Stash runs in Docker Desktop). It starts at login; check it with curl http://127.0.0.1:11535/health. Keep it out of Documents, Desktop and Downloads on a Mac (programs started at login can't read those)."],
    ["setup.sh / setup.ps1 fails installing onnxruntime", "Your newest Python is too new for ONNX Runtime. Install an older one (brew install python@3.13) and run PYTHON=python3.13 sh face-helper/setup.sh. On Windows: winget install Python.Python.3.12, then .\\setup.ps1 -Python \"py -3.12\"."],
    ["\"The face helper is too old\"", "A newer add-on needs a newer helper: run sh face-helper/setup.sh again (on Windows, face-helper\\setup.ps1). It updates in place and keeps nothing you'd lose."],
    ["Tasks stop working after about an hour, or say \"Done\" having skipped everything", "The task's login runs out. Generate an API key under Settings → Security; the add-on uses it from then on."],
    ["Full-size pictures or videos won't open, but thumbnails do", "Stash lost its link to your library drive (often a network drive after it disconnected or the computer slept). Reconnect the drive, then restart Stash (in Docker: docker restart stash; on Windows: quit Stash from its tray icon and start it again)."],
    ["Look-alike tags, Similar galleries or Review → Tags show nothing", "Run \"Tags: scan scenes and images for look-alikes (do this first)\" under Settings → Tasks. New items get their fingerprint as they're scanned; cancel and rerun to carry on."],
    ["No face matches", "Run \"Faces: learn performers' faces\" (it uses their profile pictures - give performers a clear, front-facing one), then \"Faces: scan scenes and images\"."],
    ["The AI is slow, or other tasks wait for hours", "Stash runs one task at a time and the AI takes seconds per item. Turn on New items: wait until night for the AI model steps so the slow steps run once at night; the first request after a while is slower while the model loads."],
    ["AI tags are wrong", "A small model guesses; the add-on only keeps its picks that your look-alikes agree with. Tag more items yourself (the add-on learns from them), use Review to accept or turn down suggestions, and use the previews before the tasks."],
    ["New items aren't done at night", "The night timer runs inside Stash and stops when Stash restarts; the next scan starts it again. Or run \"Schedules: run tonight's waiting steps for new items now\"."],
  ];
  const STATUS = { ok: ["✓", "OK"], warn: ["!", "Check"], fail: ["✕", "Problem"], info: ["i", "Info"] };
  // buttons under a common problem: what narrows it down (by the problem's
  // first words). "group:" re-checks one section, "ids:" a few checks,
  // "task:" runs a task (only previews and harmless ones), "log" opens the log.
  const FAQ_ACTIONS = [
    [/^"Can't reach Ollama/, [["Find Ollama", "findollama"], ["Test the connection", "group:AI model (Ollama)"], ["Test the AI on a picture", "ai"]]],
    [/^Ollama or the face helper is on another/, [["Test the connection", "group:AI model (Ollama)"], ["Check the face helper", "group:Face helper"]]],
    [/^"Ollama doesn't have/, [["List the installed models", "models"], ["Test the connection", "group:AI model (Ollama)"]]],
    [/^"Can't reach the face helper/, [["Check the face helper", "group:Face helper"]]],
    [/^"The face helper is too old/, [["Check what the helper can do", "group:Face helper"]]],
    [/^Tasks stop working/, [["Check picture access", "ids:pictures-can-be-fetched"], ["Open Stash's log", "log"]]],
    [/^Full-size pictures/, [["Check the library files", "files"], ["Check picture access", "ids:pictures-can-be-fetched,library-files-reachable"]]],
    [/^Look-alike tags, Similar/, [["Check the look-alike scan", "ids:look-alike-scan,picture-fingerprints-clip"],
      ["Preview look-alike tags on 10 items", "task:Tags: preview on 10 (look-alikes, no changes)"], ["Run the look-alike scan", "task:Tags: scan scenes and images for look-alikes (do this first)"]]],
    [/^No face matches/, [["Check the face scans", "group:Scans"], ["Preview faces on 10 items", "task:Faces: preview on 10 (no changes)"],
      ["Learn performers' faces", "task:Faces: learn performers' faces"]]],
    [/^The AI is slow/, [["Time the AI on a picture", "ai"], ["Show what's running", "jobs"]]],
    [/^AI tags are wrong/, [["Preview AI tags on 10 items", "task:Tags: preview on 10 (AI model, no changes)"], ["Open Stash's log", "log"]]],
    [/^New items aren't done/, [["Check tonight's run", "ids:tonight-s-run,after-a-scan,time-zone"], ["Run tonight's items now", "task:Schedules: run tonight's waiting steps for new items now"]]],
  ];

  // "Find Ollama": where Stash runs, and every usual address tried from there
  function FindOllama({ r, row, redo }) {
    const [saved, setSaved] = React.useState("");
    async function use(url) {
      const d = await gql("{ configuration { plugins } }");
      const cur = (d.configuration.plugins || {})[PLUGIN_ID] || {};
      await gql("mutation ($id: ID!, $i: Map!) { configurePlugin(plugin_id: $id, input: $i) }", { id: PLUGIN_ID, i: { ...cur, aiOllamaUrl: url } });
      setSaved(url);
      setTimeout(redo, 300);
    }
    const ok = r.tried.filter((t) => t.ok);
    return h(React.Fragment, null,
      row("info", "Stash runs " + r.env.where, (r.env.docker ? `Inside the container: ${r.env.os}` : r.env.os) +
        (r.env.docker ? (r.env.hdi ? " · host.docker.internal works" : " · host.docker.internal doesn't exist here") : "")),
      r.tried.map((t) => h("div", { key: t.url, className: "bta-setup-check " + (t.ok ? "ok" : "fail") },
        h("span", { className: "bta-setup-icon" }, t.ok ? "✓" : "✕"),
        h("div", null,
          h("div", { className: "bta-setup-title" }, t.url, t.current ? "  (your setting)" : ""),
          h("div", { className: "bta-setup-detail" }, t.ok ? `Ollama ${t.version || ""} answers here · ${t.models.length} model(s): ${t.models.join(", ") || "none"}` : t.error),
          t.ok && !t.current && h("div", { className: "bta-setup-do" },
            h("button", { type: "button", className: "btn btn-sm btn-primary", disabled: saved === t.url, onClick: () => use(t.url) },
              saved === t.url ? "✓ Saved" : "Use this address"))))),
      !ok.length && row("fail", "Ollama didn't answer at any of these", "", r.advice),
      ok.length > 0 && !ok.some((t) => t.current) && row("warn", "Your setting is the one that doesn't work", `Setup: Ollama address is ${r.setting}.`, "Press \"Use this address\" on one that answers."));
  }

  function FaqItem({ q, a }) {
    const acts = (FAQ_ACTIONS.find(([re]) => re.test(q)) || [null, []])[1];
    const [out, setOut] = React.useState(null); // {label, state, ...}
    async function go(label, what) {
      setOut({ label, state: "loading" });
      try {
        if (what === "log") { goTo("/settings?tab=logs"); return; }
        if (what === "jobs") { setOut({ label, state: "jobs" }); return; }
        if (what === "ai") { setOut({ label, state: "ai", ...(await ask({ mode: "diagnose_ai" })) }); return; }
        if (what === "models") { setOut({ label, state: "models", ...(await ask({ mode: "diagnose_models" })) }); return; }
        if (what === "findollama") { setOut({ label, state: "findollama", ...(await ask({ mode: "find_ollama" })) }); return; }
        if (what === "files") { setOut({ label, state: "files", ...(await ask({ mode: "diagnose_files" })) }); return; }
        if (what.startsWith("task:")) { await runTask(what.slice(5)); setOut({ label, state: "task", task: what.slice(5) }); return; }
        const r = await ask({ mode: "diagnose" });
        const ids = what.startsWith("ids:") ? what.slice(4).split(",") : null;
        const group = what.startsWith("group:") ? what.slice(6) : null;
        setOut({ label, state: "checks", checks: r.checks.filter((c) => (ids ? ids.includes(c.id) : c.group === group)) });
      } catch (e) {
        setOut({ label, state: "error", message: e.message });
      }
    }
    const row = (st, title, detail, fix) => h("div", { className: "bta-setup-check " + st },
      h("span", { className: "bta-setup-icon" }, STATUS[st][0]),
      h("div", null, h("div", { className: "bta-setup-title" }, title),
        detail && h("div", { className: "bta-setup-detail" }, detail), fix && h("div", { className: "bta-setup-fix" }, fix)));
    let res = null;
    if (out) {
      if (out.state === "loading") res = h("div", { className: "bta-setup-detail" }, "Working…");
      else if (out.state === "error") res = row("fail", "That didn't work", out.message);
      else if (out.state === "checks") res = out.checks.length ? out.checks.map((c) => h(React.Fragment, { key: c.id }, row(c.status, c.title, c.detail, c.fix)))
        : h("div", { className: "bta-setup-detail" }, "Nothing to show.");
      else if (out.state === "ai") res = row(out.seconds > 60 ? "warn" : "ok", `The AI answered in ${out.seconds} s`, `"${out.answer}"`,
        out.seconds > 60 ? "Slow: try again (the first request loads the model), or check nothing else is running." : "");
      else if (out.state === "models") res = h(React.Fragment, null,
        out.models.length ? out.models.map((m) => h(React.Fragment, { key: m.name },
          row(m.vision === false ? "warn" : m.chosen ? "ok" : "info", m.name + (m.chosen ? "  (the one in use)" : ""),
            `${m.size_gb} GB · ${m.vision === false ? "text only - can't see pictures" : m.vision ? "can see pictures" : "couldn't tell if it sees pictures"}`)))
          : row("fail", "No models installed", `Ollama at ${out.url} has none.`, `Run: ollama pull ${out.setting}`),
        !out.models.some((m) => m.chosen) && row("fail", `Setup: AI model (in Ollama) is "${out.setting}"`, "That one isn't installed.",
          `Run ollama pull ${out.setting}, or set Setup: AI model (in Ollama) to one of the models above that can see pictures.`));
      else if (out.state === "files") res = h(React.Fragment, null,
        out.roots.map((r) => h(React.Fragment, { key: r.root },
          row(r.ok === r.checked ? "ok" : r.ok ? "warn" : "fail", r.root, `${r.ok} of ${r.checked} files checked could be opened.`,
            r.ok < r.checked ? (r.ok ? "Some files under here are missing - moved or deleted since the last scan? A scan cleans them up." :
              "Nothing under here can be opened: the drive isn't connected (or Stash's view of it went stale). Reconnect it, then restart Stash.") : ""))),
        out.libraries.map((l) => h(React.Fragment, { key: l.path },
          row(l.ok ? "ok" : "fail", "Library folder " + l.path, l.ok ? "Stash can see it." : "Stash can't see anything in it.",
            l.ok ? "" : "Check the drive is connected (and, in Docker, mounted into the container), then restart Stash."))));
      else if (out.state === "findollama") res = h(FindOllama, { r: out, row, redo: () => go(out.label, "findollama") });
      else if (out.state === "task") res = h(React.Fragment, null,
        h("div", { className: "bta-setup-detail" }, `Started "${out.task}". ` + (/preview/i.test(out.task) ? "Its results go to Stash's log (Settings → Logs)." : "")),
        h(Jobs, { tick: 1 }));
      else if (out.state === "jobs") res = h(Jobs, { tick: 1 });
    }
    return h("details", { className: "bta-setup-faq" },
      h("summary", null, q),
      h("p", null, a),
      acts.length > 0 && h("div", { className: "bta-setup-faq-do" },
        h("span", { className: "bta-setup-detail" }, "Narrow it down:"),
        acts.map(([label, what]) => h("button", { key: label, type: "button",
          className: "btn btn-sm " + (what.startsWith("task:") && !/preview/i.test(what) ? "btn-primary" : "btn-secondary"),
          disabled: out && out.state === "loading", onClick: () => go(label, what) },
          (what.startsWith("task:") ? "▶ " : "") + label))),
      out && h("div", { className: "bta-setup-faq-out" }, h("div", { className: "bta-setup-faq-label" }, out.label), res));
  }
  // a check that a task fixes: its button (only shown when it isn't OK)
  const FIX_TASKS = {
    "look-alike-scan": "Tags: scan scenes and images for look-alikes (do this first)",
    "face-scan": "Faces: scan scenes and images",
    "performers-faces-learned": "Faces: learn performers' faces",
    "tonight-s-run": "Schedules: run tonight's waiting steps for new items now",
  };
  const ISSUES_URL = "https://github.com/OpenSourceLuffy/stash-plugins/issues/new";

  // run one of the add-on's tasks; the page shows Stash's job list
  const runTask = (name, plugin) => gql(`mutation ($p: ID!, $t: String!) { runPluginTask(plugin_id: $p, task_name: $t) }`, { p: plugin || PLUGIN_ID, t: name });

  function Jobs({ tick }) {
    const [jobs, setJobs] = React.useState([]);
    React.useEffect(() => {
      let live = true;
      const load = () => gql("{ jobQueue { id description status progress } }").then((d) => live && setJobs(d.jobQueue || [])).catch(() => {});
      load();
      const t = setInterval(load, 2000);
      return () => { live = false; clearInterval(t); };
    }, [tick]);
    if (!jobs.length) return h("div", { className: "bta-setup-detail" }, "Nothing running right now.");
    return h("div", null, jobs.map((j) => h("div", { key: j.id, className: "bta-setup-job" },
      h("div", { className: "bta-setup-title" }, j.description),
      h("div", { className: "bta-setup-bar" }, h("span", { style: { width: `${Math.round((j.progress || 0) * 100)}%` } })),
      h("div", { className: "bta-setup-detail" }, `${j.status === "RUNNING" ? "Running" : j.status === "READY" ? "Waiting its turn" : j.status.toLowerCase()}` +
        (j.progress != null && j.progress >= 0 ? ` · ${Math.round(j.progress * 100)}%` : ""),
        h("button", { type: "button", className: "btn btn-link btn-sm", onClick: () => gql("mutation ($id: ID!) { stopJob(job_id: $id) }", { id: j.id }) }, "Stop")))));
  }

  // "Report a problem": a GitHub issue, filled in, for you to read and send
  function Report({ checks, res, test }) {
    const [what, setWhat] = React.useState("");
    const [withChecks, setWithChecks] = React.useState(true);
    const [plugins, setPlugins] = React.useState([]);
    React.useEffect(() => { gql("{ systemStatus { appSchema } version { version } plugins { id name version enabled } }").then((d) => setPlugins(d)).catch(() => {}); }, []);
    function open() {
      const vers = (plugins.plugins || []).filter((p) => /^(BetterTagging|ModernUI|StashSuggestions|PrivacyBlur|LibraryCleanup|vertical)/i.test(p.id))
        .map((p) => `${p.name} ${p.version || ""}${p.enabled ? "" : " (off)"}`).join(", ");
      const lines = ["**What happened**", what.trim() || "(describe what you did, what you expected and what happened)", "",
        "**Setup**", `- Stash ${(plugins.version || {}).version || "?"}${res && res.docker ? " (Docker)" : ""}`, `- Plugins: ${vers || "?"}`,
        `- AI model: ${(res && res.model) || "?"}`];
      if (withChecks && checks.length) {
        lines.push("", "**Setup check**");
        // no file paths or addresses: only what each check found
        checks.forEach((c) => lines.push(`- [${STATUS[c.status][1]}] ${c.group} - ${c.title}` +
          (c.id === "library-files-reachable" || /address|reachable/i.test(c.title) ? "" : `: ${c.detail.replace(/(\/[^\s,;:]+)+/g, "…")}`)));
        if (test && test.state === "done") lines.push(`- AI test: answered in ${test.seconds} s`);
        if (test && test.state === "error") lines.push(`- AI test failed: ${test.message}`);
      }
      const title = "[Better Organizing AI] " + (what.trim().split("\n")[0].slice(0, 80) || "Problem");
      const url = ISSUES_URL + "?" + new URLSearchParams({ title, body: lines.join("\n").slice(0, 6000), labels: "bug" }).toString();
      window.open(url, "_blank", "noopener");
    }
    return h("div", { className: "bta-setup-report" },
      h("textarea", { className: "form-control", rows: 4, value: what, placeholder: "What went wrong? What did you do, and what did you expect?",
        onChange: (e) => setWhat(e.target.value) }),
      h("label", { className: "bta-setup-detail bta-setup-cb" },
        h("input", { type: "checkbox", checked: withChecks, onChange: (e) => setWithChecks(e.target.checked) }),
        " Include the setup check (versions and what each check found - no file paths, addresses, names or pictures)"),
      h("button", { type: "button", className: "btn btn-primary", disabled: !what.trim(), onClick: open }, "Open a GitHub issue →"),
      h("div", { className: "bta-setup-detail" }, "Opens GitHub's new-issue page, filled in: read it over, then press Submit there (it needs a free GitHub account). Nothing is sent until you do."));
  }

  function SetupPage() {
    const [res, setRes] = React.useState({ state: "loading" });
    const [test, setTest] = React.useState({ state: "idle" });
    const [errs, setErrs] = React.useState(null);
    const [plugins, setPlugins] = React.useState(null);
    const [copied, setCopied] = React.useState(false);
    const [tasks, setTasks] = React.useState([]);
    const [pickTask, setPickTask] = React.useState("");
    const [started, setStarted] = React.useState({}); // task name -> "started" / error
    const [jobTick, setJobTick] = React.useState(0);
    React.useEffect(() => {
      gql("{ plugins { id tasks { name description } } }").then((d) =>
        setTasks(((d.plugins || []).find((p) => p.id === PLUGIN_ID) || {}).tasks || [])).catch(() => {});
    }, []);
    const start = (name) => runTask(name)
      .then(() => { setStarted((s0) => ({ ...s0, [name]: "Started" })); setJobTick((n) => n + 1); })
      .catch((e) => setStarted((s0) => ({ ...s0, [name]: "Couldn't start: " + e.message })));
    const run = React.useCallback(() => {
      setRes({ state: "loading" });
      ask({ mode: "diagnose" }).then((r) => setRes({ state: "done", ...r })).catch((e) => setRes({ state: "error", message: e.message }));
      gql("{ logs { time level message } }").then((d) => setErrs((d.logs || [])
        .filter((l) => /error|warn/i.test(l.level) && /Better (Organizing|Tagging)|BetterTaggingAI|face helper|Ollama|Plugin returned error/i.test(l.message)
          && !/\] \[(OK  |WARN|FAIL|INFO)\] /.test(l.message)) // (the setup check's own report)
        .slice(-12).reverse())).catch(() => setErrs([]));
      gql("{ plugins { id name version enabled } }").then((d) => setPlugins(d.plugins || [])).catch(() => setPlugins([]));
    }, []);
    React.useEffect(run, []);
    const checks = res.state === "done" ? res.checks : [];
    const bad = checks.filter((c) => c.status === "fail").length;
    const warn = checks.filter((c) => c.status === "warn").length;
    const groups = [...new Set(checks.map((c) => c.group))];
    function report() {
      const lines = [`Better Organizing AI setup check - model ${res.model}, Ollama ${res.ollama}, helper ${res.helper}${res.docker ? " (Stash in Docker)" : ""}`];
      checks.forEach((c) => lines.push(`[${STATUS[c.status][1]}] ${c.group} - ${c.title}: ${c.detail}`));
      if (test.state === "done") lines.push(`AI test: ${test.seconds}s - "${test.answer}"`);
      (errs || []).forEach((l) => lines.push(`log ${l.time}: ${l.message}`));
      navigator.clipboard?.writeText(lines.join("\n")).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
    }
    const other = (id) => (plugins || []).find((p) => p.id === id);
    return h("div", { className: "bta-setup" },
      helpH2("AI setup & troubleshooting", "troubleshooting.md"),
      h("p", { className: "bta-setup-sub" }, "Checks everything the Better Organizing AI Add-on needs. Nothing is changed. ",
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => { refreshCaps(true); tourBus.open && tourBus.open(); } }, "Show the welcome tour"), " ",
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => { refreshCaps(true); tourBus.setup && tourBus.setup(); } }, "Setup guide"), " ",
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => goTo(NIGHTLY_PAGE) }, "🌙 Nightly & after-scan jobs"), " ",
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => goTo("/ai-tag-health") }, "🏷 Healthy tags")),
      res.state === "loading" && h("div", { className: "bta-setup-banner" }, "Checking…"),
      res.state === "error" && h("div", { className: "bta-setup-banner fail" }, "The checks couldn't run: " + res.message),
      res.state === "done" && h("div", { className: "bta-setup-banner " + (bad ? "fail" : warn ? "warn" : "ok") },
        bad ? `${bad} problem${bad > 1 ? "s" : ""} to fix` + (warn ? `, ${warn} to check` : "") : warn ? `All working - ${warn} thing${warn > 1 ? "s" : ""} worth a look` : "Everything's working",
        h("small", null, `Model ${res.model} · Ollama ${res.ollama} · face helper ${res.helper}`)),
      h("div", { className: "bta-setup-tools" },
        h("button", { type: "button", className: "btn btn-secondary", onClick: run, disabled: res.state === "loading" }, "↻ Check again"),
        h("button", { type: "button", className: "btn btn-secondary", disabled: test.state === "loading",
          onClick: () => { setTest({ state: "loading" }); ask({ mode: "diagnose_ai" }).then((r) => setTest({ state: "done", ...r })).catch((e) => setTest({ state: "error", message: e.message })); } },
          test.state === "loading" ? "Asking the AI…" : "Test the AI on a picture"),
        res.state === "done" && h("button", { type: "button", className: "btn btn-secondary", onClick: report }, copied ? "✓ Copied" : "Copy report")),
      test.state !== "idle" && test.state !== "loading" && h("div", { className: "bta-setup-check " + (test.state === "done" ? (test.seconds > 60 ? "warn" : "ok") : "fail") },
        h("span", { className: "bta-setup-icon" }, test.state === "done" ? (test.seconds > 60 ? "!" : "✓") : "✕"),
        h("div", null,
          h("div", { className: "bta-setup-title" }, test.state === "done" ? `The AI answered in ${test.seconds} s` : "The AI test failed"),
          h("div", { className: "bta-setup-detail" }, test.state === "done" ? `About a random photo: "${test.answer}"` : test.message),
          test.state === "done" && test.seconds > 60 && h("div", { className: "bta-setup-fix" }, "That's slow: the first request loads the model (try again), or another AI task is running. A smaller model or turning on AI: wait until night helps."))),
      groups.map((g) => h("section", { key: g, className: "bta-setup-group" },
        h("h3", null, g),
        checks.filter((c) => c.group === g).map((c) => h("div", { key: c.id, className: "bta-setup-check " + c.status },
          h("span", { className: "bta-setup-icon", title: STATUS[c.status][1] }, STATUS[c.status][0]),
          h("div", null,
            h("div", { className: "bta-setup-title" }, c.title),
            c.detail && h("div", { className: "bta-setup-detail" }, c.detail),
            c.fix && h("div", { className: "bta-setup-fix" }, c.fix),
            c.status !== "ok" && FIX_TASKS[c.id] && (c.status !== "info" || c.id === "tonight-s-run") && h("div", { className: "bta-setup-do" },
              h("button", { type: "button", className: "btn btn-sm btn-primary", disabled: !!started[FIX_TASKS[c.id]],
                onClick: () => start(FIX_TASKS[c.id]) }, "▶ " + FIX_TASKS[c.id]),
              started[FIX_TASKS[c.id]] && h("span", { className: "bta-setup-detail" }, " " + started[FIX_TASKS[c.id]] + " - progress below")),
            c.id === "ollama-is-reachable" && c.status === "fail" && h("div", { className: "bta-setup-do" },
              h("span", { className: "bta-setup-detail" }, "Open \"Can't reach Ollama\" under Common problems and press Find Ollama: it tries every usual address from where Stash runs.")),
            c.id === "model-in-memory" && c.status !== "ok" && h("div", { className: "bta-setup-do" },
              h("button", { type: "button", className: "btn btn-sm btn-secondary", disabled: test.state === "loading",
                onClick: () => { setTest({ state: "loading" }); ask({ mode: "diagnose_ai" }).then((r) => { setTest({ state: "done", ...r }); run(); }).catch((e) => setTest({ state: "error", message: e.message })); } },
                "Load it now (tests it on a picture)"))))))),
      h("section", { className: "bta-setup-group" },
        h("h3", null, "Run a task"),
        h("div", { className: "bta-setup-run" },
          h("select", { className: "form-control", value: pickTask, onChange: (e) => setPickTask(e.target.value), "aria-label": "Task" },
            h("option", { value: "" }, "Pick one of the add-on's tasks…"),
            tasks.map((t) => h("option", { key: t.name, value: t.name }, t.name))),
          h("button", { type: "button", className: "btn btn-primary", disabled: !pickTask, onClick: () => start(pickTask) }, "▶ Run")),
        pickTask && h("div", { className: "bta-setup-detail" }, ((tasks.find((t) => t.name === pickTask) || {}).description || "") +
          (started[pickTask] ? " - " + started[pickTask] : "")),
        h("div", { className: "bta-setup-detail" }, "Previews (\"no changes\") are safe to try. Stash runs one task at a time; the rest wait their turn."),
        h("h3", null, "Running now"),
        h(Jobs, { tick: jobTick })),
      plugins && h("section", { className: "bta-setup-group" },
        h("h3", null, "Other plugins"),
        [["BetterTaggingTools", "Better Organizing Tools", "Recommended: the add-on then uses its Tags to ignore, special spellings and gallery-name tags."],
         ["StashSuggestions", "Stash Suggestions", "Optional: its rows use the add-on's faces and look-alikes."],
         ["ModernUI", "Modern UI", "Optional: puts Review in the phone's More menu."]].map(([id, name, why]) => {
          const p0 = other(id);
          const st = p0 && p0.enabled ? "ok" : "info";
          return h("div", { key: id, className: "bta-setup-check " + st },
            h("span", { className: "bta-setup-icon" }, STATUS[st][0]),
            h("div", null, h("div", { className: "bta-setup-title" }, name + (p0 ? ` ${p0.version || ""}` : "")),
              h("div", { className: "bta-setup-detail" }, p0 ? (p0.enabled ? "Installed and on." : "Installed but turned off.") + " " + why : "Not installed. " + why),
              !p0 && id === TOOLS_ID ? h(InstallTools, { where: "setup" }) : null));
        })),
      h("section", { className: "bta-setup-group" },
        h("h3", null, "Recent errors in Stash's log"),
        errs === null ? h("div", { className: "bta-setup-detail" }, "Loading…")
          : errs.length === 0 ? h("div", { className: "bta-setup-detail" }, "None from the add-on in Stash's recent log.")
          : errs.map((l, i) => h("div", { key: i, className: "bta-setup-log" }, h("small", null, new Date(l.time).toLocaleString()), " ", l.message))),
      h("section", { className: "bta-setup-group" },
        h("h3", null, "Report a problem"),
        h(Report, { checks, res, test })),
      h("section", { className: "bta-setup-group" },
        h("h3", null, "Common problems"),
        COMMON.map(([q, a], i) => h(FaqItem, { key: i, q, a }))),
      h("p", { className: "bta-setup-sub" }, "More in the add-on's README (setup is at the end). A copy of these checks can also be written to the log with the task \"Setup: check everything and write a report\"."));
  }

  // ---- "Install Better Organizing Tools" (welcome and setup page) ----------
  // The add-on works on its own but is better next to Better Organizing Tools (no AI): when that isn't
  // installed, one button installs it with Stash's own plugin installer, from the source this add-on came
  // from (else this repo's). Never by itself, and only offered in the welcome and on the setup page.
  const TOOLS_ID = "BetterTaggingTools";
  const TOOLS_SOURCE = "https://opensourceluffy.github.io/stash-plugins/main/index.yml";
  const NOT_INSTALLED = "Stash couldn't install it - see Stash's log, or install it under Settings → Plugins → Available plugins";
  async function installTools(onProgress) {
    let source = TOOLS_SOURCE;
    try {
      const d = await gql("{ installedPackages(type: Plugin) { package_id source_package { sourceURL } } }");
      const mine = (d.installedPackages || []).find((p) => p.package_id === PLUGIN_ID);
      if (mine && mine.source_package && mine.source_package.sourceURL) source = mine.source_package.sourceURL;
    } catch (e) { /* the default source */ }
    const job = (await gql("mutation($p: [PackageSpecInput!]!) { installPackages(type: Plugin, packages: $p) }",
      { p: [{ id: TOOLS_ID, sourceURL: source }] })).installPackages;
    for (;;) {
      await new Promise((r) => setTimeout(r, 1500));
      const j = (await gql("query($i: FindJobInput!) { findJob(input: $i) { status progress error } }", { i: { id: job } })).findJob;
      if (!j || j.status === "FINISHED") break;
      if (j.status === "FAILED" || j.status === "CANCELLED") throw new Error(j.error || NOT_INSTALLED);
      if (onProgress) onProgress(j.progress || 0);
    }
    // (Stash's job can finish without installing it, e.g. when the source can't be reached)
    const d = await gql("{ plugins { id } }");
    if (!(d.plugins || []).some((p) => p.id === TOOLS_ID)) throw new Error(NOT_INSTALLED);
  }
  function InstallTools({ where }) {
    const [state, setState] = React.useState(where === "setup" ? "missing" : "checking"); // checking | missing | has | installing | done | error
    const [msg, setMsg] = React.useState("");
    React.useEffect(() => {
      if (where === "setup") return;
      gql("{ plugins { id } }").then((d) => setState((d.plugins || []).some((p) => p.id === TOOLS_ID) ? "has" : "missing")).catch(() => setState("has"));
    }, []);
    if (state === "checking" || state === "has") return null;
    const go = () => {
      setState("installing"); setMsg("");
      installTools().then(() => setState("done")).catch((e) => { setState("error"); setMsg(e.message); });
    };
    const button = state === "done"
      ? h("button", { type: "button", className: "btn btn-sm btn-primary", onClick: () => window.location.reload() }, "Reload the page to start it")
      : h("button", { type: "button", className: "btn btn-sm btn-secondary", disabled: state === "installing", onClick: go },
        state === "installing" ? "Installing…" : state === "error" ? "Try again" : "Install it");
    const note = state === "done" ? h("span", { className: "bta-tools-note" }, "✓ Installed.")
      : state === "error" ? h("span", { className: "bta-tools-note bta-tools-err" }, msg) : null;
    if (where === "setup") return h("div", { className: "bta-setup-do" }, button, note);
    return h("div", { className: "bta-welcome-list bta-welcome-tools" },
      h("b", null, "Works best with Better Organizing Tools "),
      "(free, no AI): it adds the tags to ignore, special spellings and gallery-name tags the add-on uses, plus top tags, titles and dates from file names. ",
      h("div", { className: "bta-setup-do" }, button, note));
  }

  // ---- welcome and tour --------------------------------------------------
  // The first time the add-on runs: a welcome with what it does, then an
  // optional tour - one feature per slide (swipe, or Back / Next), each with a
  // screenshot. "Don't show again" is saved in the add-on's settings
  // ("Setup: hide the welcome and tour"); "Remind me later" asks again
  // the next day on this device. The Setup page can open the tour any time.
  const TOUR_IMG = (f) => `/plugin/${PLUGIN_ID}/assets/tour/${f}`;
  const LATER_KEY = "bta-welcome-later";
  const TOUR = [
    { k: "review", need: "looks", img: "review-swipe.jpg", title: "Review: tag suggestions",
      text: "Tags your photos and scenes are likely missing, one card at a time: swipe right (or ✓ Yes) to add, left (✕ No) to skip it for good. They come from the photos and scenes you've already tagged that look most alike, from what the video shows, and from body tags that were nearly sure - better-looking photos first.",
      where: "Review → Tags → Suggested", go: "/review?mode=tags" },
    { k: "batch", need: "looks", img: "review-batch.jpg", title: "Review: batch view",
      text: "The same suggestions, all at once for one tag: untick the ones that don't fit and add the rest in one go. List view shows them as rows instead.",
      where: "Review → any tab → Batch", go: "/review?mode=tags" },
    { k: "faces", need: "faces", img: "review-faces.jpg", title: "Review: faces",
      text: "Scenes and photos where a performer's face is found but they aren't added yet, and new people who turn up in several items. Faces are matched on your computer by the face helper.",
      where: "Review → Faces", go: "/review?mode=faces" },
    { k: "check", need: "looks", img: "review-check.jpg", title: "Review: check",
      text: "Tags and performers that look out of place on an item. ✓ It fits keeps it and never asks again; ✕ Remove takes it off, and no task ever adds it back to that item.",
      where: "Review → Tags → Check", go: "/review?mode=tags_check" },
    { k: "studios", need: "none", img: "review-studios.jpg", title: "Review: studios and galleries",
      text: "Studios for scenes and photos from their folders, galleries and the accounts in their names, studios to merge, and folders of photos that could be a gallery.",
      where: "Review → Studios / Galleries", go: "/review?mode=studios_add" },
    { k: "edit", need: "tags", img: "edit-tags.jpg", title: "Tags while you edit",
      text: "Under the Tags box of a scene or photo: Ask AI for tags (the local AI model) and Tags from look-alikes. Tap one to add it; ✓ marks the sure ones.",
      where: "A scene or photo → Edit → Tags", go: null },
    { k: "search", need: "search", img: "search.jpg", title: "Search by description",
      text: "Describe what you're looking for - \"red dress at the beach\", \"kneeling on a bed\", \"black and white photo\" - and it finds the photos, scenes and markers that look like it, even when no tag or title says so.",
      where: "Search (in the menu)", go: "/ai-search" },
    { k: "markers", need: "markers", img: "ai-markers.jpg", title: "AI markers",
      text: "Markers where a scene shifts, with a picture of each: tap one to watch from there, then + Add (or Add all). A task does it for every scene without markers.",
      where: "A scene → Markers → ✨ AI markers", go: null },
    { k: "quick", need: "none", img: "quick-marker.jpg", title: "Quick markers",
      text: "Create Marker starts at the video's current time, offers end times (the next marker, the next change the AI saw, +1 min) and fills in the name. The marker it falls inside can end where the new one starts - with Undo.",
      where: "A scene → Markers → Create Marker", go: null },
    { k: "chapters", need: "none", img: "chapters.jpg", title: "Gallery chapters",
      text: "Suggest chapters finds where a gallery's parts start - folders, file names, a change of look, and on a Mac the chapter headings printed in comics. Tap a chapter to pick its pages, then add them all.",
      where: "A gallery → Chapters → Suggest chapters", go: null },
    { k: "body", need: "body", img: "body-tags.jpg", title: "Body tags and clothing",
      text: "Tags for what's shown and worn - bare or covered, bras, panties, shoes, swimsuits, a butt sticking out - from a body-part detector and the picture's look. Ones it's nearly sure of wait in Review instead.",
      where: "Settings → Tasks → Body tags", go: "/settings?tab=tasks" },
    { k: "facts", need: "apple", img: "picture-facts.jpg", title: "Picture scores and labels",
      text: "Every photo gets an aesthetic score (0-100) and what's in it (beach, bedroom, swimsuit…), saved as custom fields you can filter by in Stash, and Review shows the better-looking photos first.",
      where: "Images → Filter → Custom fields", go: "/images" },
    { k: "screens", need: "helper", img: "screenshots.jpg", title: "Screenshot crop",
      text: "Phone screenshots of Instagram, OnlyFans or Reddit posts are cut down to the photo in them, so they look right and tag better. The originals are kept, and one task puts them all back.",
      where: "Settings → Tasks → Screenshots", go: "/settings?tab=tasks" },
    { k: "pictures", need: "none", img: "tag-pictures.jpg", title: "Tag pictures",
      text: "Every tag gets a picture of its own - the most typical photo for it, never one another tag has, skipping blurry or dark ones. Pick a new one from the Tags list's ••• menu.",
      where: "Tags → select → ••• → Most typical picture", go: "/tags" },
    { k: "setup", need: "none", img: "setup.jpg", title: "Setup and help",
      text: "The setup page checks the face helper, the AI model and the video model, says what to install for anything missing, and starts the tasks. Features show up as soon as what they need is installed.",
      where: "Settings → Plugins → Better Organizing AI → Setup", go: SETUP_PAGE },
  ];
  const tourBus = { open: null };

  async function welcomeOff() {
    const d = await gql("{ configuration { plugins } }");
    const cur = ((d.configuration || {}).plugins || {})[PLUGIN_ID] || {};
    await gql("mutation ($id: ID!, $i: Map!) { configurePlugin(plugin_id: $id, input: $i) }", { id: PLUGIN_ID, i: { ...cur, welcomeOff: true } });
  }

  function Tour({ onClose, slides }) {
    const [at, setAt] = React.useState(0);
    const track = React.useRef(null);
    const go = (i) => {
      const el = track.current;
      const n = Math.max(0, Math.min(slides.length - 1, i));
      if (el) el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
      setAt(n);
    };
    React.useEffect(() => {
      const key = (e) => {
        if (e.key === "ArrowRight") go(at + 1);
        else if (e.key === "ArrowLeft") go(at - 1);
        else if (e.key === "Escape") onClose();
      };
      window.addEventListener("keydown", key);
      return () => window.removeEventListener("keydown", key);
    }, [at]);
    const onScroll = () => {
      const el = track.current;
      if (el && el.clientWidth) setAt(Math.round(el.scrollLeft / el.clientWidth));
    };
    const last = at === slides.length - 1;
    return h("div", { className: "bta-tour" },
      h("div", { className: "bta-tour-head" },
        h("span", null, `Tour · ${at + 1} of ${slides.length}`),
        h("button", { type: "button", className: "bta-tour-x", "aria-label": "Close the tour", onClick: onClose }, "✕")),
      h("div", { className: "bta-tour-track", ref: track, onScroll },
        slides.map((sl) => h("div", { className: "bta-tour-slide", key: sl.k },
          // (pb-keep: Privacy Blur leaves these alone - they're made with it on)
          h("div", { className: "bta-tour-shot pb-keep" }, h("img", { src: TOUR_IMG(sl.img), alt: sl.title, loading: "lazy" })),
          h("h3", null, sl.title),
          h("p", null, sl.text),
          h("div", { className: "bta-tour-where" }, h("b", null, "Where: "), sl.where,
            sl.go && h("button", { type: "button", className: "btn btn-link btn-sm", onClick: () => { onClose(); goTo(sl.go); } }, "Open it →"))))),
      h("div", { className: "bta-tour-foot" },
        h("button", { type: "button", className: "btn btn-secondary", disabled: at === 0, onClick: () => go(at - 1) }, "‹ Back"),
        h("div", { className: "bta-tour-dots" }, slides.map((sl, i) =>
          h("button", { key: sl.k, type: "button", className: "bta-tour-dot" + (i === at ? " on" : ""), "aria-label": sl.title, title: sl.title, onClick: () => go(i) }))),
        last ? h("button", { type: "button", className: "btn btn-primary", onClick: onClose }, "Done")
          : h("button", { type: "button", className: "btn btn-primary", onClick: () => go(at + 1) }, "Next ›")));
  }

  // ---- setup guide: what's missing, step by step (instead of the tour) -----
  // Each step: what it's for, what to do (commands to copy), a screenshot, the
  // matching common problems, and "Check again" to tick it off.
  const tip = (start) => COMMON.find(([q]) => q.startsWith(start));
  function setupSteps(c) {
    const docker = c.docker;
    // the helper runs on the computer Stash runs on: Windows when Stash does,
    // or (Stash in Docker) when this browser is on Windows - usually the same PC
    const win = c.windows || (docker && /Windows/i.test(navigator.userAgent));
    const setupCmd = win ? "powershell -ExecutionPolicy Bypass -File face-helper\\setup.ps1" + (docker ? " -ListenAll" : "") : "sh face-helper/setup.sh";
    const steps = [];
    const working = "What the setup page shows once it's working.";
    if (!c.helper) steps.push({ k: "helper", img: "setup-helper.jpg", caption: working, title: "Install the face helper", done: (x) => x.helper,
      intro: "Faces, look-alikes, body tags, search and picture scores all use the face helper - a small program that runs on your own computer" +
        (docker ? " (outside Docker, on the computer Stash's container runs on)." : "."),
      todo: [
        [(win ? "Open PowerShell" : "Open Terminal") + " in the add-on's folder (plugins/BetterTaggingAI, in Stash's config folder) and run the setup - it takes a few minutes and downloads the models:", setupCmd],
        ["Check that it answers:", win ? "Invoke-RestMethod http://127.0.0.1:11535/health" : "curl http://127.0.0.1:11535/health"],
        [`The add-on looks for it at ${c.face_url || "http://localhost:11535"}` + (docker ? " (Stash in Docker Desktop reaches your computer at host.docker.internal)." : ".") +
          " If yours is somewhere else: Settings → Plugins → Better Organizing AI → Setup: face helper address.", null],
      ],
      tips: [tip("\"Can't reach the face helper"), tip("setup.sh / setup.ps1 fails")] });
    else if (!c.embed || !c.text) steps.push({ k: "update", img: "setup-helper.jpg", caption: working, title: "Update the face helper", done: (x) => x.embed && x.text,
      intro: "The face helper is running, but it's missing " + [!c.embed && "the picture model (look-alikes, search)", !c.text && "the text model (search by description)"].filter(Boolean).join(" and ") + ".",
      todo: [["Run the setup again in the add-on's folder - it updates in place:", setupCmd]],
      tips: [tip("\"The face helper is too old"), tip("setup.sh / setup.ps1 fails")] });
    if (c.helper && c.embed && !c.looks) steps.push({ k: "scan", img: "setup-scan.jpg", caption: "Settings → Tasks → Look-alike tags.", title: "Scan your library's looks", done: (x) => x.looks,
      intro: "Look-alike tags, Review's suggestions, Check and search compare pictures by their look. Each scene and photo needs its fingerprint once (well under a second each); new ones get it as they're scanned.",
      todo: [["Run the task (Settings → Tasks → Look-alike tags), or start it here:", null]],
      task: "Tags: scan scenes and images for look-alikes (do this first)",
      tips: [tip("Look-alike tags, Similar"), tip("No face matches")] });
    if (!c.ollama) steps.push({ k: "ollama", img: "setup-ollama.jpg", caption: working, title: "Install the AI model (Ollama)", done: (x) => x.ollama,
      intro: "Ask AI for tags, AI titles and performer details use a local AI model in Ollama. Everything else works without it.",
      todo: [
        ["Install Ollama from ollama.com (" + (win ? "the Windows installer; it starts by itself and sits by the clock" : "on a Mac: brew install ollama, then start it with brew services start ollama") +
          "), then get the model (about 3.3 GB)" + (win ? " - in PowerShell:" : ":"), `ollama pull ${c.model || "gemma3:4b"}`],
        [`The add-on looks for it at ${c.ollama_url || "http://localhost:11434"}.` + (docker ? " Stash in Docker Desktop: http://host.docker.internal:11434; in Docker on Linux use network_mode: host and http://127.0.0.1:11434." : "") +
          " Change it under Setup: Ollama address.", null],
      ],
      tips: [tip("\"Can't reach Ollama"), tip("\"Ollama doesn't have")] });
    if (!c.auto_seek) steps.push({ k: "autoseek", img: "setup-scan.jpg", caption: "Settings → Tasks → Markers & positions.", title: "Get the video model (for AI markers)", done: (x) => x.auto_seek, optional: true,
      intro: "AI markers and positions in videos use Auto Seek's video model - the add-on downloads it itself; the Auto Seek plugin isn't needed. Optional - only for those.",
      todo: [
        ["Settings → Tasks → Better Organizing AI → Markers & positions: run \"Markers: download the video model (needed first)\" once (about 100 MB).", null],
        ["Or, if you have the Auto Seek plugin, the add-on uses its model and keeps its own copy.", null],
      ],
      tips: [] });
    steps.push({ k: "check", img: "setup.jpg", title: "Check it all", last: true,
      intro: "The setup page checks everything the add-on needs, says what to do about anything still missing, shows recent errors and makes a report you can copy. Features show up by themselves once what they need is installed.",
      todo: [], tips: [tip("Tasks stop working"), tip("The AI is slow")] });
    return steps;
  }

  function CopyLine({ text }) {
    const [ok, setOk] = React.useState(false);
    return h("div", { className: "bta-guide-code" }, h("code", null, text),
      h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => {
        navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); });
      } }, ok ? "Copied" : "Copy"));
  }

  function SetupGuide({ onClose, onTour }) {
    const cz = useCaps();
    const [steps] = React.useState(() => setupSteps(capsNow())); // (the list stays put while you work through it)
    const [at, setAt] = React.useState(0);
    const [checking, setChecking] = React.useState(false);
    const [started, setStarted] = React.useState({});
    const track = React.useRef(null);
    const go = (i) => {
      const el = track.current;
      const n = Math.max(0, Math.min(steps.length - 1, i));
      if (el) el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
      setAt(n);
    };
    const onScroll = () => { const el = track.current; if (el && el.clientWidth) setAt(Math.round(el.scrollLeft / el.clientWidth)); };
    const recheck = () => { setChecking(true); refreshCaps(true); setTimeout(() => setChecking(false), 2500); };
    const todo = steps.filter((s) => s.done && !s.optional && !s.done(cz));
    const last = at === steps.length - 1;
    return h("div", { className: "bta-tour" },
      h("div", { className: "bta-tour-head" },
        h("span", null, `Setup · step ${at + 1} of ${steps.length}`),
        h("button", { type: "button", className: "bta-tour-x", "aria-label": "Close the setup guide", onClick: onClose }, "✕")),
      h("div", { className: "bta-tour-track", ref: track, onScroll },
        steps.map((s) => h("div", { className: "bta-tour-slide", key: s.k },
          h("div", { className: "bta-tour-shot bta-guide-shot pb-keep" }, h("img", { src: TOUR_IMG(s.img), alt: s.title, loading: "lazy" })),
          s.caption && h("div", { className: "bta-guide-caption" }, s.caption),
          h("h3", null, s.title, " ",
            s.done && h("span", { className: "bta-guide-state" + (s.done(cz) ? " ok" : "") }, s.done(cz) ? "✓ Done" : s.optional ? "Optional" : "To do")),
          h("p", null, s.intro),
          s.todo.length > 0 && h("ol", { className: "bta-guide-steps" }, s.todo.map(([say, cmd], i) =>
            h("li", { key: i }, say, cmd && h(CopyLine, { text: cmd })))),
          s.task && h("div", { className: "bta-guide-actions" },
            h("button", { type: "button", className: "btn btn-primary btn-sm", disabled: !!started[s.task],
              onClick: () => runTask(s.task).then(() => setStarted((x) => ({ ...x, [s.task]: "Started - it runs in Settings → Tasks." })))
                .catch((e) => setStarted((x) => ({ ...x, [s.task]: "Couldn't start: " + e.message }))) }, "▶ " + s.task),
            started[s.task] && h("span", { className: "bta-guide-note" }, started[s.task])),
          s.last && h("div", { className: "bta-guide-actions" },
            h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => { onClose(); goTo(SETUP_PAGE); } }, "Open the setup page"),
            todo.length === 0 && h("button", { type: "button", className: "btn btn-primary btn-sm", onClick: onTour }, "All set - take the tour"),
            todo.length > 0 && h("span", { className: "bta-guide-note" }, "Still to do: " + todo.map((x) => x.title).join(", "))),
          s.tips.filter(Boolean).length > 0 && h("div", { className: "bta-guide-tips" },
            h("div", { className: "bta-guide-tips-head" }, "If it doesn't work"),
            s.tips.filter(Boolean).map(([q, a]) => h("details", { key: q }, h("summary", null, q), h("p", null, a)))),
          s.done && h("div", { className: "bta-guide-actions" },
            h("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: checking, onClick: recheck }, checking ? "Checking…" : "↻ Check again"))))),
      h("div", { className: "bta-tour-foot" },
        h("button", { type: "button", className: "btn btn-secondary", disabled: at === 0, onClick: () => go(at - 1) }, "‹ Back"),
        h("div", { className: "bta-tour-dots" }, steps.map((s, i) =>
          h("button", { key: s.k, type: "button", className: "bta-tour-dot" + (i === at ? " on" : ""), "aria-label": s.title, title: s.title, onClick: () => go(i) }))),
        last ? h("button", { type: "button", className: "btn btn-primary", onClick: onClose }, "Close")
          : h("button", { type: "button", className: "btn btn-primary", onClick: () => go(at + 1) }, "Next ›")));
  }

  function Welcome() {
    const cz = useCaps();
    const [step, setStep] = React.useState(null); // null (hidden) | "hello" | "tour" | "setup"
    React.useEffect(() => {
      tourBus.open = () => setStep("tour");
      tourBus.setup = () => setStep("setup");
      if (/^\/login/.test(location.pathname)) return undefined;
      let live = true;
      const t = setTimeout(async () => {
        try { if (Number(localStorage.getItem(LATER_KEY) || 0) > Date.now()) return; } catch (e) { /* fine */ }
        try {
          const d = await gql("{ configuration { plugins } }");
          const cur = ((d.configuration || {}).plugins || {})[PLUGIN_ID] || {};
          if (cur.welcomeOff) return;
          // (after Stash's own windows, like the release notes on a new Stash, are closed)
          while (live && document.querySelector(".modal.show, .modal-backdrop")) await new Promise((r) => setTimeout(r, 1000));
          if (live) setStep((s0) => s0 || "hello");
        } catch (e) { /* fine */ }
      }, 1500);
      return () => { live = false; clearTimeout(t); };
    }, []);
    if (!step) return null;
    const known = cz.helper !== undefined;
    const ready = TOUR.filter((sl) => can(sl.need, cz));
    const missing = known ? TOUR.filter((sl) => !can(sl.need, cz)) : [];
    const needsSetup = known && setupSteps(cz).some((s) => s.done && !s.optional);
    const close = () => setStep(null);
    const off = () => { welcomeOff().catch(() => {}); close(); };
    const later = () => { try { localStorage.setItem(LATER_KEY, String(Date.now() + 24 * 3600 * 1000)); } catch (e) { /* fine */ } close(); };
    return h("div", { className: "bta-welcome-back", onClick: (e) => { if (e.target === e.currentTarget && step === "tour") off(); } },
      h("div", { className: "bta-welcome modal-content", role: "dialog", "aria-modal": "true", "aria-label": "Welcome to Better Organizing AI" },
       h("div", { className: "modal-body bta-welcome-in" },
        step === "hello" ? h(React.Fragment, null,
          h("h2", null, "Welcome to Better Organizing AI"),
          h("p", null, "It helps you tag and organize your library with AI that runs on your own computer - nothing is sent anywhere. It suggests tags, performers and studios, finds look-alikes and faces, makes markers and chapters, crops screenshots and lets you search by describing a picture. You decide: suggestions wait in Review until you say yes."),
          known && h("div", { className: "bta-welcome-list" },
            h("b", null, "Ready to use: "), ready.map((sl) => sl.title).join(" · ")),
          missing.length > 0 && h("div", { className: "bta-welcome-list bta-welcome-missing" },
            h("b", null, "Needs setting up: "), missing.map((sl) => sl.title).join(" · "), " ",
            h("a", { href: SETUP_PAGE, onClick: (e) => { e.preventDefault(); close(); goTo(SETUP_PAGE); } }, "Open the setup page")),
          h(InstallTools, { where: "welcome" }),
          h("p", { className: "bta-welcome-ask" }, needsSetup
            ? "A few things need setting up first. Want to go through them step by step?"
            : "Would you like a quick tour of what it can do?"),
          h("div", { className: "bta-welcome-btns" },
            needsSetup
              ? h("button", { type: "button", className: "btn btn-primary", onClick: () => setStep("setup") }, "Set it up with me")
              : h("button", { type: "button", className: "btn btn-primary", onClick: () => setStep("tour") }, "Show me around"),
            h("button", { type: "button", className: "btn btn-secondary", onClick: later }, "Remind me later"),
            h("button", { type: "button", className: "btn btn-link", onClick: off }, "Don't show again")))
          : step === "setup" ? h(SetupGuide, { onClose: later, onTour: () => setStep("tour") })
          : h(Tour, { slides: ready.length ? ready : TOUR, onClose: off }))));
  }
  {
    const host = document.createElement("div");
    host.className = "bta-welcome-host";
    document.body.appendChild(host);
    api.ReactDOM.render(h(Welcome), host);
  }

  // ---- "Describe it" search: find photos, scenes and markers by words ------
  const SEARCH_PAGE = "/ai-search";
  const SEARCH_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/><path d="M8.5 9.5l1 1 2-2" opacity=".6"/></svg>';
  const SEARCH_KINDS = [["image", "Photos"], ["scene", "Scenes"], ["marker", "Markers"]];
  const SEARCH_LOOKS = [[0, "Any look"], [55, "Decent+"], [65, "Good+"], [75, "Great+"]];

  // ---- Search by picture: which video a contact sheet (or a still) is from --
  // The sheet is split here into its pictures (the grid is found from the
  // background showing between them; an info bar on top is left out), and the
  // add-on compares each with the frames it keeps of every scene.
  const PIC_MAX = 1600;   // the picture is looked at this wide at most
  const TILE_SIDE = 320;  // each piece is sent this big at most
  function detectGrid(cv) {
    const W = cv.width, H = cv.height;
    if (W < 40 || H < 40) return null;
    const d = cv.getContext("2d").getImageData(0, 0, W, H).data;
    // the background: the commonest colour round the edge
    const cnt = new Map();
    const add = (x, y) => { const i = (y * W + x) * 4; const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4); cnt.set(k, (cnt.get(k) || 0) + 1); };
    for (let x = 0; x < W; x += 2) { add(x, 0); add(x, 1); add(x, H - 1); add(x, H - 2); }
    for (let y = 0; y < H; y += 2) { add(0, y); add(1, y); add(W - 1, y); add(W - 2, y); }
    let bg = 0, most = -1;
    cnt.forEach((v, k) => { if (v > most) { most = v; bg = k; } });
    const R = ((bg >> 8) & 15) * 16 + 8, G = ((bg >> 4) & 15) * 16 + 8, B = (bg & 15) * 16 + 8;
    const isBg = (x, y) => { const i = (y * W + x) * 4; return Math.abs(d[i] - R) + Math.abs(d[i + 1] - G) + Math.abs(d[i + 2] - B) < 60; };
    // runs of "not background" in a profile: [start, end)
    const runs = (frac, thr, minLen) => {
      const out = []; let a = -1;
      for (let i = 0; i <= frac.length; i++) {
        const on = i < frac.length && frac[i] < thr;
        if (on && a < 0) a = i;
        if (!on && a >= 0) { if (i - a >= minLen) out.push([a, i]); a = -1; }
      }
      return out;
    };
    const usual = (rs) => {   // only the pieces of the usual size (not an info bar or a logo)
      if (rs.length < 2) return rs;
      const sz = rs.map((r) => r[1] - r[0]).sort((a, b) => a - b);
      const med = sz[Math.floor(sz.length / 2)];
      return rs.filter((r) => Math.abs(r[1] - r[0] - med) <= med * 0.2);
    };
    const colFrac = new Float32Array(W);
    for (let x = 0; x < W; x++) { let n = 0, b = 0; for (let y = 0; y < H; y += 2) { n++; if (isBg(x, y)) b++; } colFrac[x] = b / n; }
    const cols = usual(runs(colFrac, 0.75, W * 0.04));
    if (cols.length < 1) return edgeGrid(d, W, H);
    const rowFrac = new Float32Array(H);
    for (let y = 0; y < H; y++) {
      let n = 0, b = 0;
      for (const [a, e] of cols) for (let x = a; x < e; x += 2) { n++; if (isBg(x, y)) b++; }
      rowFrac[y] = n ? b / n : 1;
    }
    const rows = usual(runs(rowFrac, 0.92, H * 0.03));
    if (cols.length * rows.length < 2) return edgeGrid(d, W, H);
    const cells = [];
    rows.forEach(([y0, y1]) => cols.forEach(([x0, x1]) => cells.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 })));
    return { cells, cols: cols.length, rows: rows.length, top: rows[0][0] / H };
  }
  // A sheet with no gaps between its pictures: the cuts are straight lines
  // where the picture jumps. Each possible number of columns (and of rows,
  // below an info bar) is scored by how much stronger the jump is on its cut
  // lines than elsewhere; the most pieces whose every cut is clear wins.
  function edgeGrid(d, W, H) {
    const lum = (x, y) => { const i = (y * W + x) * 4; return d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; };
    const ev = new Float32Array(W), eh = new Float32Array(H);
    for (let x = 1; x < W; x++) { let t = 0, n = 0; for (let y = 0; y < H; y += 3) { t += Math.abs(lum(x, y) - lum(x - 1, y)); n++; } ev[x] = t / n; }
    for (let y = 1; y < H; y++) { let t = 0, n = 0; for (let x = 0; x < W; x += 3) { t += Math.abs(lum(x, y) - lum(x, y - 1)); n++; } eh[y] = t / n; }
    const med = (a, lo, hi) => { const v = Array.from(a.slice(lo, hi)).sort((p, q) => p - q); return v[Math.floor(v.length / 2)] || 1e-6; };
    const at = (a, p) => Math.max(a[p - 1] || 0, a[p] || 0, a[p + 1] || 0);
    // the weakest cut of n pieces between lo and hi, against the usual jump
    const cutScore = (a, lo, hi, n) => {
      const m = med(a, lo, hi); let worst = Infinity;
      for (let k = 1; k < n; k++) worst = Math.min(worst, at(a, Math.round(lo + (hi - lo) * k / n)) / m);
      return worst;
    };
    const pick = (a, lo, hi, maxN) => {
      let best = 1;
      for (let n = 2; n <= maxN; n++) if ((hi - lo) / n >= 40 && cutScore(a, lo, hi, n) >= 4) best = n;
      return best;
    };
    const cols = pick(ev, 0, W, 10);
    if (cols < 2) return null;
    // the info bar's bottom: the strongest straight line in the top 30% (or none)
    let top = 0, topS = 0;
    const m = med(eh, 0, H);
    for (let y = 4; y < H * 0.3; y++) if (eh[y] / m > Math.max(6, topS)) { topS = eh[y] / m; top = y; }
    const tryRows = (y0) => { const n = pick(eh, y0, H, 12); return { n, y0 }; };
    let r = tryRows(0);
    if (top) { const r2 = tryRows(top); if (r2.n >= 2 && (r.n < 2 || Math.abs((H - top) / r2.n / (W / cols) - 0.56) < Math.abs(H / Math.max(r.n, 1) / (W / cols) - 0.56))) r = r2; }
    if (r.n < 1 || cols * r.n < 2) return null;
    const cells = [], cw = W / cols, ch = (H - r.y0) / r.n;
    for (let i = 0; i < r.n; i++) for (let j = 0; j < cols; j++)
      cells.push({ x: Math.round(j * cw), y: Math.round(r.y0 + i * ch), w: Math.round(cw), h: Math.round(ch) });
    return { cells, cols, rows: r.n, top: r.y0 / H };
  }
  function evenGrid(W, H, cols, rows, skipTop) {
    const y0 = Math.round(H * skipTop), cw = W / cols, ch = (H - y0) / rows, cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      cells.push({ x: Math.round(c * cw), y: Math.round(y0 + r * ch), w: Math.round(cw), h: Math.round(ch) });
    return cells;
  }
  function cutTiles(cv, cells) {
    return cells.map((c) => {
      const ix = c.w * 0.03, iy = c.h * 0.03;  // (a little in from the edges: no borders or gaps)
      const w = c.w - 2 * ix, hh = c.h - 2 * iy, sc = Math.min(1, TILE_SIDE / Math.max(w, hh));
      const t = document.createElement("canvas");
      t.width = Math.max(1, Math.round(w * sc)); t.height = Math.max(1, Math.round(hh * sc));
      t.getContext("2d").drawImage(cv, c.x + ix, c.y + iy, w, hh, 0, 0, t.width, t.height);
      return t.toDataURL("image/jpeg", 0.88).split(",")[1];
    });
  }
  const picClock = (s) => { s = Math.max(0, Math.round(s)); const hh = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
    return (hh ? hh + ":" + String(m).padStart(2, "0") : m) + ":" + String(ss).padStart(2, "0"); };

  function PictureSearch({ Link }) {
    const [pic, setPic] = React.useState(null);     // { url, cv, auto }
    const [manual, setManual] = React.useState(null); // { cols, rows, skip }
    const [st, setSt] = React.useState({ state: "idle", items: [] });
    const [drag, setDrag] = React.useState(false);
    const fileRef = React.useRef(null);
    const runId = React.useRef(0);

    const load = React.useCallback((file) => {
      if (!file || !/^image\//.test(file.type || "image/")) return;
      // (read as a data: address - Stash's page rules may not allow blob: pictures)
      const reader = new FileReader();
      reader.onerror = () => setSt({ state: "error", items: [], message: "couldn't read that file" });
      reader.onload = () => open(String(reader.result));
      reader.readAsDataURL(file);
    }, []);
    const open = (url) => {
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, PIC_MAX / img.naturalWidth);
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        let auto = null;
        try { auto = detectGrid(cv); } catch (e) { auto = null; }
        setManual(null);
        setPic({ url, cv, auto });
      };
      img.onerror = () => setSt({ state: "error", items: [], message: "that file isn't a picture this browser can open" });
      img.src = url;
    };
    // paste a picture anywhere on the page
    React.useEffect(() => {
      const onPaste = (e) => {
        const f = [...((e.clipboardData && e.clipboardData.files) || [])].find((x) => /^image\//.test(x.type));
        if (f) { e.preventDefault(); load(f); }
      };
      document.addEventListener("paste", onPaste);
      return () => document.removeEventListener("paste", onPaste);
    }, [load]);

    const cells = !pic ? [] : manual ? evenGrid(pic.cv.width, pic.cv.height, manual.cols, manual.rows, manual.skip)
      : pic.auto ? pic.auto.cells : [{ x: 0, y: 0, w: pic.cv.width, h: pic.cv.height }];
    const cellsKey = JSON.stringify(cells);
    // look as soon as the picture (or the grid) is there
    React.useEffect(() => {
      if (!pic || !cells.length) return;
      const id = ++runId.current;
      setSt({ state: "loading", items: [] });
      const pictures = cutTiles(pic.cv, cells);
      ask({ mode: "picture_search", pictures, limit: 40 })
        .then((r) => { if (id === runId.current) setSt({ state: "done", items: (r && r.items) || [], n: (r && r.pictures) || pictures.length, frames: r && r.frame_scenes }); })
        .catch((e) => { if (id === runId.current) setSt({ state: "error", items: [], message: e.message }); });
    }, [pic, cellsKey]);

    const W = pic ? pic.cv.width : 1, H = pic ? pic.cv.height : 1;
    const grid = manual || (pic && pic.auto ? { cols: pic.auto.cols, rows: pic.auto.rows, skip: Math.round(pic.auto.top * 1000) / 1000 } : { cols: 1, rows: 1, skip: 0 });
    const setGrid = (k, v) => setManual({ ...grid, [k]: v });
    const nums = (n) => Array.from({ length: n }, (_, i) => i + 1);
    const card = (it) => {
      const inner = [
        h("div", { className: "bta-search-pic", key: "p" }, h("img", { src: it.picture, loading: "lazy", alt: "" }),
          h("span", { className: "bta-search-kind" }, it.kind === "image" ? "Photo" : "Scene")),
        h("div", { className: "bta-search-meta", key: "m" },
          h("div", { className: "bta-search-title" }, it.title || ""),
          h("div", { className: "bta-search-sub" }, `match ${Math.round(it.score * 100)}`
            + (st.n > 1 ? ` · best for ${it.firsts} of ${st.n}` : "")
            + (it.times && it.times.length ? ` · at ${it.times.slice(0, 4).map(picClock).join(", ")}${it.times.length > 4 ? "…" : ""}` : ""))),
      ];
      return Link ? h(Link, { to: it.link, className: "bta-search-card", key: it.kind + it.id }, ...inner)
        : h("a", { href: it.link, className: "bta-search-card", key: it.kind + it.id }, ...inner);
    };
    return h("div", null,
      h("div", {
        className: "bta-pics-drop" + (drag ? " over" : ""),
        onDragOver: (e) => { e.preventDefault(); setDrag(true); },
        onDragLeave: () => setDrag(false),
        onDrop: (e) => { e.preventDefault(); setDrag(false); load([...(e.dataTransfer.files || [])][0]); },
      },
        h("input", { ref: fileRef, type: "file", accept: "image/*", style: { display: "none" },
          onChange: (e) => { load(e.target.files[0]); e.target.value = ""; } }),
        h("button", { type: "button", className: "btn btn-primary", onClick: () => fileRef.current && fileRef.current.click() },
          pic ? "Choose another picture" : "Choose a picture"),
        h("span", { className: "bta-pics-or" }, "…or drop or paste one here")),
      !pic && h("p", { className: "bta-search-help" },
        "A contact sheet (a grid of frames from a video, with or without an info bar on top) or a single still. Each frame is compared with the frames the add-on keeps of your scenes (one every few seconds), and the scene that has most of them comes first. A sheet finds its video far more surely than one still, which only matches well if it's close to a kept frame."),
      pic && h("div", { className: "bta-pics-view" },
        h("div", { className: "bta-pics-img" },
          h("img", { src: pic.url, alt: "" }),
          cells.map((c, i) => h("span", { key: i, className: "bta-pics-cell",
            style: { left: (c.x / W * 100) + "%", top: (c.y / H * 100) + "%", width: (c.w / W * 100) + "%", height: (c.h / H * 100) + "%" } }))),
        h("div", { className: "bta-pics-grid" },
          h("div", null, cells.length > 1 ? `Split into ${cells.length} pictures (${grid.cols} × ${grid.rows})` + (manual ? "" : " - found by itself") : "Looked at as one picture"),
          h("div", { className: "bta-pics-ctl" },
            h("label", null, "Columns ", h("select", { className: "form-control", value: grid.cols, onChange: (e) => setGrid("cols", +e.target.value) }, nums(10).map((n) => h("option", { key: n, value: n }, n)))),
            h("label", null, "Rows ", h("select", { className: "form-control", value: grid.rows, onChange: (e) => setGrid("rows", +e.target.value) }, nums(12).map((n) => h("option", { key: n, value: n }, n)))),
            h("label", null, "Info bar on top ", h("select", { className: "form-control", value: grid.skip, onChange: (e) => setGrid("skip", +e.target.value) },
              [...new Set([0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, grid.skip])].sort((a, b) => a - b)
                .map((v) => h("option", { key: v, value: v }, v ? Math.round(v * 100) + "%" : "none")))),
            manual && pic.auto && h("button", { type: "button", className: "bta-fr-chip", onClick: () => setManual(null) }, "Back to the found grid")))),
      st.state === "loading" && h("div", { className: "bta-fr-empty" }, "Comparing with your scenes' frames… (the first search after a scan takes a little longer)"),
      st.state === "error" && h("div", { className: "bta-fr-empty" }, "Couldn't search: " + st.message),
      st.state === "done" && !st.items.length && h("div", { className: "bta-fr-empty" }, "Nothing found."),
      st.state === "done" && st.items.length > 0 && h("p", { className: "bta-search-help" },
        st.items[0].firsts >= Math.max(2, Math.ceil(st.n * 0.5)) || (st.n === 1 && st.items[0].score >= 0.9)
          ? "The first one is very likely it."
          : "No clear match - these look closest. If the scene isn't in your library or has no frames kept yet, it can't be found: run \"Search: fingerprint scenes' scrubber thumbnails (for search by picture)\" under Settings → Tasks."),
      st.items.length > 0 && h("div", { className: "bta-search-grid" }, st.items.map(card)));
  }

  function AISearch() {
    const cz = useCaps();
    const winPC = cz.windows || (cz.docker && /Windows/i.test(navigator.userAgent)); // (Windows: the PowerShell commands)
    const params = new URLSearchParams(window.location.search);
    const [text, setText] = React.useState(params.get("q") || "");
    const [kinds, setKinds] = React.useState(new Set((params.get("kinds") || "image,scene,marker").split(",")));
    const [looks, setLooks] = React.useState(Number(params.get("looks") || 0));
    const [st, setSt] = React.useState({ state: "idle", items: [] });
    const Link = api.libraries && api.libraries.ReactRouterDOM && api.libraries.ReactRouterDOM.Link;
    const [by, setBy] = React.useState(params.get("by") === "picture" ? "picture" : "text");
    const switchBy = (b) => {
      setBy(b);
      const u = new URL(window.location.href);
      if (b === "picture") u.searchParams.set("by", "picture"); else u.searchParams.delete("by");
      window.history.replaceState(null, "", u.pathname + u.search);
    };
    const byTabs = h("div", { className: "bta-fr-tabs bta-search-by", role: "tablist", "aria-label": "Search by" },
      [["text", "By description"], ["picture", "By picture"]].map(([k, label]) => h("button", { key: k, type: "button", role: "tab",
        "aria-selected": by === k, className: "bta-fr-tab" + (by === k ? " active" : ""), onClick: () => by !== k && switchBy(k) }, label)));

    const run = React.useCallback(async (q, ks, lk) => {
      if (!q.trim()) return;
      const u = new URL(window.location.href);
      u.searchParams.set("q", q); u.searchParams.set("kinds", [...ks].join(",")); u.searchParams.set("looks", String(lk));
      window.history.replaceState(null, "", u.pathname + u.search);
      setSt({ state: "loading", items: [] });
      try {
        const r = await ask({ mode: "ai_search", text: q, kinds: [...ks], limit: 90, min_aesthetic: lk || null });
        setSt({ state: "done", items: (r && r.items) || [], weak: !!(r && r.weak) });
      } catch (e) {
        setSt({ state: "error", items: [], message: e.message });
      }
    }, []);
    React.useEffect(() => { if (text) run(text, kinds, looks); }, []);

    const toggle = (k) => {
      const next = new Set(kinds);
      next.has(k) ? next.delete(k) : next.add(k);
      if (!next.size) return;
      setKinds(next);
      if (text.trim()) run(text, next, looks);
    };
    const card = (it) => {
      const inner = [
        h("div", { className: "bta-search-pic", key: "p" }, h("img", { src: it.picture, loading: "lazy", alt: "" }),
          h("span", { className: "bta-search-kind" }, it.kind === "image" ? "Photo" : it.kind === "scene" ? "Scene" : "Marker")),
        h("div", { className: "bta-search-meta", key: "m" },
          h("div", { className: "bta-search-title" }, it.title || ""),
          h("div", { className: "bta-search-sub" }, `match ${Math.round(it.score * 100)}` + (it.aesthetic != null ? ` · looks ${it.aesthetic}/100` : ""))),
      ];
      return Link ? h(Link, { to: it.link, className: "bta-search-card", key: it.kind + it.id }, ...inner)
        : h("a", { href: it.link, className: "bta-search-card", key: it.kind + it.id }, ...inner);
    };
    if (!can("search", cz)) {
      return h("div", { className: "bta-search" }, h("h2", null, "Search by description"),
        h("p", { className: "bta-search-help" }, cz.text === undefined ? "Checking what's installed…"
          : !cz.helper ? `Can't reach the face helper${cz.face_url ? " at " + cz.face_url : ""} - is it running? It starts at sign-in; check it with ${winPC ? "Invoke-RestMethod" : "curl"} http://127.0.0.1:11535/health, or run the setup again (${winPC ? "face-helper\\setup.ps1" : "face-helper/setup.sh"}). `
          : !cz.text || !cz.embed ? `The face helper is missing CLIP's text model, which search uses - run ${winPC ? "face-helper\\setup.ps1" : "face-helper/setup.sh"} again (it updates in place). `
          : "Search needs your library's look-alike fingerprints first: run \"Tags: scan scenes and images for look-alikes (do this first)\" under Settings → Tasks. ",
          cz.text !== undefined && h("a", { href: SETUP_PAGE }, "Open the setup page"),
          cz.text !== undefined && " · ",
          cz.text !== undefined && h("a", { href: "#", onClick: (e) => { e.preventDefault(); refreshCaps(true); } }, "Check again")));
    }
    if (by === "picture") {
      return h("div", { className: "bta-search" }, helpH2("Search by picture", "search.md", "by-picture"), byTabs, h(PictureSearch, { Link }));
    }
    return h("div", { className: "bta-search" },
      helpH2("Search by description", "search.md", "by-description"),
      byTabs,
      h("form", { className: "bta-search-form", onSubmit: (e) => { e.preventDefault(); run(text, kinds, looks); } },
        h("input", { type: "search", className: "form-control", value: text, autoFocus: true, enterKeyHint: "search",
          placeholder: "e.g. red dress at the beach, kneeling on a bed, black and white photo",
          onChange: (e) => setText(e.target.value) }),
        h("button", { type: "submit", className: "btn btn-primary" }, "Search")),
      h("div", { className: "bta-search-filters" },
        SEARCH_KINDS.map(([k, label]) => h("button", { type: "button", key: k,
          className: "bta-fr-chip" + (kinds.has(k) ? " active" : ""), onClick: () => toggle(k) }, (kinds.has(k) ? "✓ " : "") + label)),
        h("select", { className: "form-control bta-search-looks", value: looks, title: "Photos by their aesthetic score",
          onChange: (e) => { const v = Number(e.target.value); setLooks(v); if (text.trim()) run(text, kinds, v); } },
          SEARCH_LOOKS.map(([v, label]) => h("option", { key: v, value: v }, label)))),
      st.state === "loading" && h("div", { className: "bta-fr-empty" }, "Looking through your pictures… (the first search after a scan takes a little longer)"),
      st.state === "error" && h("div", { className: "bta-fr-empty" }, "Couldn't search: " + st.message),
      st.state === "done" && !st.items.length && h("div", { className: "bta-fr-empty" }, "Nothing found."),
      st.state === "idle" && h("p", { className: "bta-search-help" },
        "Describe what's in the picture - people, clothes, place, pose, colours, mood. It compares your words with how every photo, scene and AI marker looks (the look-alike fingerprints), so it finds things no tag or title says. \"Looks\" filters photos by their aesthetic score."),
      st.weak && st.items.length > 0 && h("p", { className: "bta-search-help" },
        "Nothing looks much like that - these are the closest. Describe what's in the picture in plain English (people, clothes, place, colours)."),
      st.items.length > 0 && h("div", { className: "bta-search-grid" }, st.items.map(card)));
  }

  // ---- Healthy tags page (/ai-tag-health) ----------------------------------
  // How tagging works, what skews it, and - from your own library - what's
  // worth a look, each with the setting or task that helps; plus "why isn't
  // this tag suggested?" for one tag. (Asked 2026-12-15, troubleshooting.)
  const HEALTH_PAGE = "/ai-tag-health";
  const HEALTH_JOBS = [
    ["Tags: scan scenes and images for look-alikes (do this first)", "Fingerprints new items, so look-alikes can learn from them and suggest for them."],
    ["Tags: tag scenes and images with no tags (look-alikes)", "Adds the tags look-alikes are sure of to items with none."],
    ["Tags: add body tags to scenes and images not done yet", "Body and clothing tags from the body detector."],
    ["Tags: preview on 10 (look-alikes, no changes)", "Writes what look-alikes would add to 10 random items to the log - a quick check after changing something."],
  ];
  // the same for performers: finding faces, learning them, matching them, and performers' top tags (Tools)
  const HEALTH_PERF_JOBS = [
    ["Faces: scan scenes and images", "Finds the faces in new items once - and, with the face helper's second look, looks again where none was found."],
    ["Faces: learn performers' faces", "Learns new or changed performers from their profile picture (and photos where they're alone). Changed a profile picture? Run this."],
    ["Faces: learn more from what you've tagged", "Learns more of each performer's faces from items where you tagged them alone - and forgets faces from items you took them off, or that are skipped (drawings)."],
    ["Faces: learn each performer's bar", "How alike a face must be for each performer, from what you've tagged and your No answers: adding them by itself uses their own bar, and performers often suggested wrongly need more to be suggested."],
    ["Faces: find performers in images without any", "Adds a performer to images without one when the face is a close match (50%+); weaker matches go to Review → Faces."],
    ["Faces: find performers in scenes without any", "The same for scenes (a few frames each)."],
    ["Faces: find performers who may be the same person", "Two performers who may be one (faces, names, aliases): Review → Faces → Similar."],
    ["Top tags: tag performers with their top tags", "Gives each performer the tags most used on their items - never \"who\" tags like Celeb, never one you took off.", "BetterTaggingTools"],
    ["Faces: preview on 10 (no changes)", "Writes who the faces in 10 random items would be matched to, to the log - a quick check after changing something."],
  ];
  const HEALTH_LEARN = [
    ["How tagging works", [
      "Look-alike tags: every scene and image gets a picture fingerprint. For an item, the 20 most alike items you've tagged vote - a tag on most of them is added (50%+) or suggested in Review (your \"suggest\" setting and up). So they learn your habits: what you tag, they suggest.",
      "The AI model looks at the pictures and picks from your most used tags only (setting \"AI: how many of your tags it chooses from\"), and its picks are kept only when the look-alikes back them a little.",
      "Body tags come from a body-part detector, not from look-alikes; poses from the body shapes of photos you've tagged.",
      "What teaches them: your own tags. The add-on's own tags don't count - unless the item is marked organized, which says its tags are right.",
      "Review answers count: No is remembered for that item, and a tag the add-on added that you keep taking off (kept on fewer than half of 4+) stops being added.",
    ]],
    ["Common pitfalls", [
      "One big set teaches a tag: if most of a tag's pictures are one gallery, the look-alikes learn that set's room, person or style, and suggest the tag for anything like it. Tag examples from elsewhere.",
      "Copied tags: gallery tags copied onto every page, or a folder's name on everything in it, put a tag on pictures that don't show it - and those then teach it. Comics and drawings are the usual case: tag them and add the tag to \"Tags: skip items with these tags\".",
      "Two tags for one thing (Demon Girl / Demon Girls) split the examples, so neither is learned well. Merge them in Stash.",
      "Marking items organized without checking their tags turns the add-on's guesses into examples.",
      "A tag on very few items (under 5) is almost never suggested; one on most of the library is suggested for almost everything.",
      "Tags you tag only sometimes (Tits on a few photos out of many) are learned as \"sometimes\": the look-alikes follow your habits, not what's in the picture.",
      "Jobs that put tags back: Stash's Identify (scraped tags) and Auto Tag (a tag whose name is in the file name) don't know what you took off. The add-on's own jobs do. \"Nightly jobs that add tags\" above lists yours.",
      "Identify's \"Set organized\" marks scenes organized, so the add-on's guesses on them are learned from as if you'd checked them.",
      "Studio top tags plus copying the studio's tags to its items spread a tag from some of a studio's items to all of them.",
    ]],
    ["Why a tag keeps being suggested after No", [
      "No is remembered for that one item: it's never asked there again, and the tag is never added there. Other items can still get it.",
      "A tag keeps being suggested when some of your tagged pictures that look like the ones you said No to carry it. \"What teaches it?\" shows which: take the tag off the ones that don't show it, or skip that kind of picture.",
      "If it's on the very item you said No to, something else added it - \"said No to … on the item anyway\" above shows what.",
    ]],
    ["Why a tag might not show up", [
      "It's in \"Tags to ignore\" (Better Organizing Tools), or it's a gallery-name tag.",
      "Too few of your own examples, or most of its items are skipped (\"Tags: skip items with these tags\") or got it from the add-on.",
      "You removed it from most items it was added to, so it's not added any more.",
      "It's below the AI model's cut-off of most used tags.",
      "It's a body or pose tag - those come from their own tasks and Review tabs.",
      "Use \"Why isn't a tag suggested?\" below to check one.",
    ]],
  ];

  async function changeSetting(plugin, key, fn) {
    const d = await gql("{ configuration { plugins } }");
    const cur = (d.configuration.plugins || {})[plugin] || {};
    await gql("mutation ($id: ID!, $i: Map!) { configurePlugin(plugin_id: $id, input: $i) }", { id: plugin, i: { ...cur, [key]: fn(cur[key]) } });
  }
  const listAdd = (name) => (v) => { const l = String(v || "").split(",").map((x) => x.trim()).filter(Boolean);
    return l.some((x) => x.toLowerCase() === name.toLowerCase()) ? l.join(", ") : [...l, name].join(", "); };
  const listAddMany = (names) => (v) => {
    const l = String(v || "").split(",").map((x) => x.trim()).filter(Boolean);
    for (const name of names || []) if (name && !l.some((x) => x.toLowerCase() === name.toLowerCase())) l.push(name);
    return l.join(", ");
  };
  const listRemove = (name) => (v) => String(v || "").split(",").map((x) => x.trim()).filter((x) => x && x.toLowerCase() !== name.toLowerCase()).join(", ");
  const SETTING_NAMES = { aiTagCount: "AI: how many of your tags it chooses from", excludeTags: "Tags to ignore", tagSkipTags: "Tags: skip items with these tags",
    tagNeedsContext: "Tags: only suggest these when a performer, gallery or studio has it",
    markerTagsStayOnMarker: "Markers: don't add a marker's tags to its scene",
    faceSkipTags: "Faces: skip items with these tags",
    tagParentOnly: "Tags: don't suggest these themselves - their child tags say it",
    tagStrict: "Tags: only suggest these when very sure (85%+)",
    tagNeedsPerformer: "Tags: only suggest these when the item's performer has it",
    tagNeedsGallery: "Tags: only suggest these when the item's gallery has it" };

  // ---- Healthy tags: fixes. Each row shows its suggested fix and "More ▾" for the others; doing one shows a
  // single Undo bar at the bottom (nothing asks first, except a merge - Stash can't undo one). Findings with 3+
  // rows that share a fix also get tick boxes and "Apply to N" (like Review's Batch view).
  const HealthToast = React.createContext(() => {});
  const FIX_HINTS = {
    skip_gallery: "Its pictures keep their tags but stop teaching the look-alikes",
    tag_off_gallery_pics: "Off the gallery and all its pictures",
    tag_off_owner: "Then it isn't copied back onto the item",
    tag_off_markers: "A marker's main tag stays",
    ignore_auto_tag: "Auto Tag never adds it again, to any item",
    identify_tags_ignore: "Identify then adds no tags to any scene (titles, performers etc. as before)",
    identify_no_organized: "Mark scenes organized yourself after checking them",
    night_remove: "You can put it back on the Nightly jobs page",
    tag_off_items: "It stays off: the add-on's jobs leave it alone",
    merge_tags: "Their names become its aliases. Stash can't undo a merge",
    "pick-setting:excludeTags": "Never suggested, added or learned from",
    "pick-setting:tagNeedsContext": "Then only suggested where a performer or studio has it",
    set_aim: "Changes how sure each tag must be, and learns every tag's bar again",
    "face_forget:bad": "Only the faces learned from drawings or from pictures they're no longer on",
    "face_forget:all": "They're matched by their profile picture only, until faces are learned again from what you tag",
    "face_forget:never": "Forgotten, and never learned for them again (accepting it in Review allows it again)",
    "face_forget:one": "Forgotten until it's learned again from a picture you tagged them in",
    face_nolearn: "Forget their learned faces and never learn more - only their profile picture counts",
    rule_clean: "Every item that breaks the rule, not just the ones shown - except the ones you said are right",
    "pick-setting:faceSkipTags": "Its items aren't matched to performers or learned from",
    "pick-setting:tagParentOnly": "It's no longer suggested or added itself - its child tags still are",
    "pick-setting:tagStrict": "Only suggested or added when the look-alikes are 85%+ sure",
    "pick-setting:tagNeedsPerformer": "Only for items whose performer has the tag themselves",
    "pick-setting:tagNeedsGallery": "Only for pictures whose gallery has the tag",
    "pick-setting:tagSkipTags": "Its items don't teach or get look-alike tags",
  };
  const HEALTH_ROWS = 5;  // a finding's list shows this many until "Show all"
  const fixSig = (a) => (a.kind === "fix" ? a.op + (a.which ? ":" + a.which : "") : a.kind + ":" + (a.key || ""));
  const BATCH_LABELS = {
    skip_gallery: "Don't learn from their galleries", tag_off_gallery_pics: "Take each off its gallery", tag_off_items: "Take them off",
    ignore_auto_tag: "Auto Tag: ignore them", tag_off_owner: "Take them off the gallery / studio",
    "pick-setting:excludeTags": "Ignore them", "pick-setting:tagNeedsContext": "Only with their performer or studio",
    "pick-setting:faceSkipTags": "Skip them for faces", "pick-setting:tagSkipTags": "Skip them for look-alike tags",
    "pick-setting:tagParentOnly": "Suggest their child tags instead", "pick-setting:tagStrict": "Only when very sure",
    "face_forget:bad": "Forget their faces from drawings / wrong items",
    "pick-setting:tagNeedsPerformer": "Only with their performer", "pick-setting:tagNeedsGallery": "Only with their gallery",
  };

  // does one fix: {done, undo} (undo: a function, or null when it can't be undone); null when nothing was done
  async function doFix(a, tag) {
    if (a.kind === "fix") {
      if (a.op === "merge_tags" && !window.confirm(a.confirm || a.label + "?")) return null;
      const r = await ask({ mode: "health_fix", fix: a });
      return { done: r.done, undo: r.undo ? () => ask({ mode: "health_fix", fix: r.undo }) : null };
    }
    if (a.kind === "setting" || a.kind === "pick-setting" || a.kind === "pick-setting-many" || a.kind === "remove-setting") {
      const d = await gql("{ configuration { plugins } }");
      const prev = (((d.configuration.plugins || {})[a.plugin]) || {})[a.key];
      const sname = SETTING_NAMES[a.key] || a.key;
      const fn = a.kind === "setting" ? () => (typeof a.value === "boolean" ? a.value : String(a.value))
        : a.kind === "pick-setting" ? listAdd(tag.name) : a.kind === "pick-setting-many" ? listAddMany(a.values) : listRemove(a.value);
      await changeSetting(a.plugin, a.key, fn);
      return { done: a.kind === "pick-setting" ? `${tag.name} added to "${sname}"`
        : a.kind === "pick-setting-many" ? `${(a.values || []).length} tag(s) added to "${sname}"`
          : a.kind === "remove-setting" ? `${a.value} taken out of "${sname}"`
        : `"${sname}" ${typeof a.value === "boolean" ? "turned " + (a.value ? "on" : "off") : "set to " + a.value}`,
        undo: () => changeSetting(a.plugin, a.key, () => prev) };
    }
    if (a.kind === "task") { await runTask(a.task, a.plugin); return { done: "Started - see Settings → Tasks", undo: null }; }
    if (a.kind === "link") { goTo(a.href); return null; }
    return null;
  }

  // the bar at the bottom: what was just done, and Undo
  function UndoBar({ bar, setBar }) {
    React.useEffect(() => {
      if (!bar || bar.busy) return undefined;
      const t = setTimeout(() => setBar(null), 8000);
      return () => clearTimeout(t);
    }, [bar]);
    if (!bar) return null;
    return h("div", { className: "bta-hbar", role: "status" },
      h("span", { className: "bta-hbar-text" }, bar.error ? bar.text : "✓ " + bar.text),
      bar.undo && h("button", { type: "button", disabled: bar.busy, onClick: async () => {
        setBar({ ...bar, busy: true });
        try { await bar.undo(); setBar({ text: "Undone" }); } catch (e) { setBar({ text: "Couldn't undo: " + e.message, error: true }); }
      } }, bar.busy ? "…" : "Undo"),
      h("button", { type: "button", className: "bta-hbar-x", "aria-label": "Close", onClick: () => setBar(null) }, "✕"));
  }

  // the suggested fix as a button, the others under "More ▾"
  function FixActs({ fixes, run, busy }) {
    if (!fixes.length) return null;
    const [first, ...rest] = fixes;
    return h("div", { className: "bta-hrow-acts" },
      h("button", { type: "button", className: "bta-hfix", disabled: busy, title: first.hint || FIX_HINTS[fixSig(first)] || "", onClick: () => run(first) },
        busy ? "…" : first.label),
      rest.length > 0 && h(ReviewMenu, { className: "bta-hmore", title: "More fixes", label: h("span", { className: "bta-rm-main" }, "More") },
        (close) => rest.map((a, k) => h("button", { key: k, type: "button", role: "menuitem", className: "dropdown-item bta-rm-row bta-hmenu-row",
          onClick: () => { close(); run(a); } },
          h("span", { className: "bta-rm-label" }, h("b", null, a.label),
            (a.hint || FIX_HINTS[fixSig(a)]) && h("small", { className: "bta-rm-hint" }, a.hint || FIX_HINTS[fixSig(a)]))))));
  }

  // one thing with fixes and no list (a nightly job, a reason, a picture)
  function FixOne({ fixes, tag, onTeach }) {
    const toast = React.useContext(HealthToast);
    const [st, setSt] = React.useState({ busy: false, done: null });
    async function run(a) {
      if (a.kind === "teachers") { onTeach && onTeach(); return; }
      setSt({ busy: true, done: null });
      try {
        const r = await doFix(a, tag);
        if (!r) { setSt({ busy: false, done: null }); return; }
        setSt({ busy: false, done: a.kind === "task" || a.kind === "link" ? null : r.done });
        toast(r.done, r.undo ? async () => { await r.undo(); setSt({ busy: false, done: null }); } : null);
      } catch (e) { setSt({ busy: false, done: null }); toast("Couldn't: " + e.message, null, true); }
    }
    if (st.done) return h("span", { className: "bta-hok" }, "✓ " + st.done);
    return h(FixActs, { fixes, run, busy: st.busy });
  }
  function HealthAction({ a, tag }) { return h(FixOne, { fixes: [a], tag }); }

  // a finding's rows: each with its suggested fix + More; tick-and-apply when 3+ rows share a fix
  function FixList({ rows }) {
    const toast = React.useContext(HealthToast);
    const [done, setDone] = React.useState({});
    const [busy, setBusy] = React.useState({});
    const [sel, setSel] = React.useState(() => new Set());
    const [pick, setPick] = React.useState(0);
    const [allShown, setAllShown] = React.useState(false);  // (a long list shows its first few until opened)
    const mark = (key, v) => setDone((d) => { const n = { ...d }; if (v) n[key] = v; else delete n[key]; return n; });
    const open = rows.filter((r) => !done[r.key]);
    // fixes every row has (not merges: those ask one by one)
    const common = rows.length >= 3 ? (rows[0].fixes || []).map(fixSig).filter((sg, i, l) => l.indexOf(sg) === i && sg !== "merge_tags"
      && /^(fix|pick-setting)/.test((rows[0].fixes.find((a) => fixSig(a) === sg) || {}).kind)
      && rows.every((r) => (r.fixes || []).some((a) => fixSig(a) === sg))) : [];
    const choice = common[Math.min(pick, common.length - 1)];
    async function runOne(r, a) {
      if (a.kind === "teachers") { r.onTeach && r.onTeach(); return; }
      if (a.kind === "face_teachers") { r.onFaceTeach && r.onFaceTeach(); return; }
      if (a.kind === "rule_items") { goTo(reviewLink("rule", r.tag.id)); return; }
      if (a.kind === "link") { goTo(a.href); return; }
      setBusy((b) => ({ ...b, [r.key]: true }));
      try {
        const x = await doFix(a, r.tag);
        if (x) {
          if (a.kind !== "task") mark(r.key, x.done);
          toast(x.done, x.undo ? async () => { await x.undo(); mark(r.key, null); } : null);
        }
      } catch (e) { toast("Couldn't: " + e.message, null, true); }
      setBusy((b) => { const n = { ...b }; delete n[r.key]; return n; });
    }
    async function applyAll() {
      const todo = rows.filter((r) => sel.has(r.key) && !done[r.key]);
      const undos = []; let n = 0;
      setBusy(Object.fromEntries(todo.map((r) => [r.key, true])));
      for (const r of todo) {
        try {
          const x = await doFix(r.fixes.find((a) => fixSig(a) === choice), r.tag);
          if (x) { n++; mark(r.key, x.done); if (x.undo) undos.push([r.key, x.undo]); }
        } catch (e) { toast(`Couldn't (${r.tag ? r.tag.name : r.key}): ` + e.message, null, true); }
      }
      setBusy({}); setSel(new Set());
      toast(`${BATCH_LABELS[choice] || "Done"}: ${n} done`, undos.length ? async () => {
        for (const [k, u] of undos.reverse()) { await u(); mark(k, null); }
      } : null);
    }
    const allOn = open.length > 0 && open.every((r) => sel.has(r.key));
    const shown = allShown || rows.length <= HEALTH_ROWS + 1 ? rows : rows.slice(0, HEALTH_ROWS);
    return h("div", { className: "bta-hrows" },
      shown.map((r) => h("div", { key: r.key, className: "bta-hrow" + (done[r.key] ? " done" : "") },
        common.length > 0 && h("input", { type: "checkbox", className: "bta-hcheck", "aria-label": "Tick " + (r.tag ? r.tag.name : ""),
          checked: sel.has(r.key), disabled: !!done[r.key] || !!busy[r.key],
          onChange: (e) => setSel((x) => { const n = new Set(x); if (e.target.checked) n.add(r.key); else n.delete(r.key); return n; }) }),
        h("div", { className: "bta-hrow-main" }, r.main),
        done[r.key] ? h("span", { className: "bta-hok" }, "✓ " + done[r.key])
          : h(FixActs, { fixes: r.fixes || [], busy: !!busy[r.key], run: (a) => runOne(r, a) }))),
      rows.length > shown.length && h("button", { type: "button", className: "bta-hshowall", onClick: () => setAllShown(true) },
        `Show all ${rows.length} ▾`),
      allShown && rows.length > HEALTH_ROWS + 1 && h("button", { type: "button", className: "bta-hshowall", onClick: () => setAllShown(false) },
        "Show fewer ▴"),
      common.length > 0 && open.length > 0 && h("div", { className: "bta-happly" + (sel.size ? "" : " off") },
        h("button", { type: "button", className: "bta-hlink", onClick: () => setSel(allOn ? new Set() : new Set(open.map((r) => r.key))) },
          allOn ? "Untick all" : `Tick all ${open.length}`),
        common.length > 1 && h("div", { className: "bta-hseg", role: "radiogroup", "aria-label": "Fix to apply" },
          common.map((sg, k) => h("button", { key: sg, type: "button", role: "radio", "aria-checked": sg === choice, className: sg === choice ? "on" : "",
            onClick: () => setPick(k) }, BATCH_LABELS[sg] || sg))),
        h("button", { type: "button", className: "bta-happly-go", disabled: !sel.size || Object.keys(busy).length > 0, onClick: applyAll },
          sel.size ? (common.length > 1 ? `Apply to ${sel.size}` : `${BATCH_LABELS[choice] || "Apply"} (${sel.size})`) : "Tick rows to fix them together")));
  }

  // a tag row's text: the tag, its numbers, and where it comes from
  function tagMain(t) {
    const bits = [t.n != null ? String(t.n) : "", t.pct != null ? t.pct + "%" : "", t.added != null ? `kept ${t.kept} of ${t.added}` : ""].filter(Boolean).join(" · ");
    return [
      t.performer && h("img", { key: "i", className: "bta-hface", src: `/performer/${t.id}/image`, alt: "", loading: "lazy" }),
      h("a", { key: "t", href: `/${t.performer ? "performers" : t.gallery_row ? "galleries" : "tags"}/${t.id}`,
        onClick: (e) => { if (plainClick(e)) { e.preventDefault(); goTo(`/${t.performer ? "performers" : t.gallery_row ? "galleries" : "tags"}/${t.id}`); } } }, t.name),
      bits && h("span", { key: "b", className: "bta-hpill" }, bits),
      t.note && h("div", { key: "n", className: "bta-hsub" }, t.note),
      t.gallery && h("div", { key: "g", className: "bta-hsub" }, "from ",
        h("a", { href: `/galleries/${t.gallery_id}`, onClick: (e) => { if (plainClick(e)) { e.preventDefault(); goTo(`/galleries/${t.gallery_id}`); } } }, t.gallery))];
  }

  // tags on items (came back / No answered but on anyway): the same tag with the same cause becomes one row
  function eventRows(evs) {
    const groups = new Map();
    for (const t of evs) {
      const sig = t.id + "|" + (t.sources || []).map((x) => x.what + (x.actions || []).map((a) => a.op + (a.id || "")).join()).join("|") + "|" + (t.by || "");
      if (!groups.has(sig)) groups.set(sig, { ...t, items: [] });
      groups.get(sig).items.push(t);
    }
    return [...groups.values()].map((g) => {
      const n = g.items.length;
      const when = g.items.map((x) => x.when).filter(Boolean).sort().pop();
      const fixes = [...(g.sources || []).flatMap((x) => x.actions || []),
        { kind: "fix", op: "tag_off_items", tag: g.id, items: g.items.map((x) => x.item), label: n > 1 ? `Take it off the ${n} items` : "Take it off" }];
      return { key: g.items.map((x) => x.item).join() + g.id, tag: { id: g.id, name: g.name }, fixes,
        main: [
          h("a", { key: "t", href: `/tags/${g.id}`, onClick: (e) => { if (plainClick(e)) { e.preventDefault(); goTo(`/tags/${g.id}`); } } }, g.name),
          " on ",
          ...g.items.slice(0, 3).flatMap((x, k) => [k ? ", " : "", h("a", { key: x.item, href: x.item_link, target: "_blank", rel: "noopener" }, x.item.replace(":", " "))]),
          n > 3 ? ` and ${n - 3} more` : "",
          h("div", { key: "w", className: "bta-hsub" },
            (g.sources || []).length ? "because " + g.sources.map((x) => x.what).join("; ") : g.by ? "" : "no cause found - you or a scraper may have added it back",
            g.by !== undefined ? ` · back ${when ? new Date(when * 1000).toLocaleDateString() : ""} · ${g.by ? `put back by "${g.by}"` : "outside the nightly jobs"}` : "")] };
    });
  }

  function Teachers({ tag, onClose, page }) {
    const [r, setR] = React.useState(null);
    React.useEffect(() => {
      ask({ mode: "tag_teachers", tag: tag.id }).then((x) => setR({ state: "done", ...x })).catch((e) => setR({ state: "error", message: e.message }));
    }, [tag.id]);
    return h("div", { className: "bta-health-teach" + (page ? " on-page" : "") },
      !page && h("div", { className: "bta-setup-title" }, `What teaches ${tag.name}`,
        h("button", { type: "button", className: "bta-fr-chip", style: { marginLeft: 8 }, onClick: onClose }, "Close")),
      !r && h("div", { className: "bta-setup-detail" }, "Looking at the items you said No to and their closest look-alikes…"),
      r && r.state === "error" && h("div", { className: "bta-setup-detail" }, "Couldn't: " + r.message),
      r && r.state === "done" && h("div", null,
        h("div", { className: "bta-setup-detail" }, r.teachers.length
          ? `For the ${r.looked} item(s) you said No to ${tag.name}, these tagged pictures were most often among the 20 closest look-alikes - they're what made it suggest ${tag.name}. If one doesn't really show ${tag.name}, take the tag off it; if they're all one kind (drawn, one set), tag them and add that tag to "Tags: skip items with these tags".`
          : "Nothing to show: none of the items you said No to have a fingerprint."),
        r.gallery && h("div", { className: "bta-setup-detail" }, `${r.gallery.pct}% of them are from the gallery `,
          h("a", { href: `/galleries/${r.gallery.id}`, onClick: (e) => { if (plainClick(e)) goTo(`/galleries/${r.gallery.id}`); } }, r.gallery.name), ". ",
          h(FixOne, { fixes: [{ kind: "fix", op: "skip_gallery", gallery: r.gallery.id, label: "Don't learn from this gallery" }] })),
        h("div", { className: "bta-health-pics" }, r.teachers.map((t) => h("div", { key: t.key, className: "bta-health-pic" },
          h("a", { href: t.link, target: "_blank", rel: "noopener", title: t.title },
            h("img", { src: t.picture, loading: "lazy", alt: "" }),
            h("span", null, `${t.count}×${t.kind === "scene" ? " · scene" : ""}`)),
          h(FixOne, { fixes: [{ kind: "fix", op: "tag_off_items", tag: tag.id, items: [t.key], label: "Take it off" }] }))))));
  }

  // "What teaches them?" for a performer: every face they're matched by, with the picture it came from
  const FACE_STATUS = { ok: ["", "on a picture they're on"], drawing: ["bad", "from a drawing"], not_on: ["bad", "from a picture they're no longer on"],
    gone: ["", "its picture is gone"] };
  function FaceTeachers({ who, onClose, page }) {
    const [r, setR] = React.useState(null);
    React.useEffect(() => {
      ask({ mode: "face_teachers", performer: who.id }).then((x) => setR({ state: "done", ...x })).catch((e) => setR({ state: "error", message: e.message }));
    }, [who.id]);
    return h("div", { className: "bta-health-teach" + (page ? " on-page" : "") },
      !page && h("div", { className: "bta-setup-title" }, `What ${who.name} is matched by`,
        h("button", { type: "button", className: "bta-fr-chip", style: { marginLeft: 8 }, onClick: onClose }, "Close")),
      !r && h("div", { className: "bta-setup-detail" }, "Looking up their faces…"),
      r && r.state === "error" && h("div", { className: "bta-setup-detail" }, "Couldn't: " + r.message),
      r && r.state === "done" && h("div", null,
        h("div", { className: "bta-setup-detail" }, `Their profile picture${r.profiles > 1 ? ` (and ${r.profiles - 1} photo(s) where they're alone)` : ""}, plus `
          + `${r.faces.length} face(s) learned from pictures you tagged or matches you accepted. A face from a drawing or from a picture `
          + `they're no longer on makes them come up for anyone who looks like it - forget it.`),
        h("div", { className: "bta-health-pics" },
          h("div", { className: "bta-health-pic" }, h("a", { href: `/performers/${who.id}`, target: "_blank", rel: "noopener" },
            h("img", { src: r.performer.picture, alt: "" }), h("span", null, "profile"))),
          r.faces.map((f) => h("div", { key: f.fp, className: "bta-health-pic" + (FACE_STATUS[f.status][0] === "bad" ? " bad" : "") },
            h("a", { href: f.link || undefined, target: "_blank", rel: "noopener", title: FACE_STATUS[f.status][1] },
              f.picture ? h("img", { src: f.picture, loading: "lazy", alt: "" }) : h("div", { className: "bta-hface-none" }, "?"),
              h("span", null, `${f.like}%${f.kind === "conf" ? " · accepted" : ""}`)),
            h("small", { className: "bta-hface-st" }, FACE_STATUS[f.status][1]),
            h(FixOne, { fixes: [
              { kind: "fix", op: "face_forget", which: "never", performer: who.id, fp: f.fp, label: "Stop learning this face" },
              { kind: "fix", op: "face_forget", which: "one", performer: who.id, fp: f.fp, label: "Forget for now" }] })))),
        h("div", { className: "bta-setup-do" },
          h("span", { className: "bta-setup-detail" }, r.no_learn ? `Faces aren't learned for ${who.name}: only the profile picture counts. `
            : `Not worth learning faces for ${who.name} at all (a drawn character, a mask)? `),
          h(FixOne, { fixes: [{ kind: "fix", op: "face_nolearn", performer: who.id, on: !r.no_learn,
            label: r.no_learn ? "Learn faces for them again" : "Stop learning faces for them" }] })),
        r.never > 0 && h("div", { className: "bta-setup-do" },
          h("span", { className: "bta-setup-detail" }, `You've stopped ${r.never} face(s) from being learned for ${who.name}. `),
          h(FixOne, { fixes: [{ kind: "fix", op: "face_allow", performer: who.id, label: "Allow them again" }] }))));
  }

  // A tag with a rule, on a page of its own (/ai-rule-review?tag=ID): who the rule depends on, and the items that break
  // it - take the tag off, or keep them. "← Healthy tags" goes back.
  const RULE_PAGE = "/ai-health-review";
  const reviewLink = (kind, id, name) => `${RULE_PAGE}?kind=${kind}&${kind === "faces" ? "performer" : "tag"}=${encodeURIComponent(id)}`
    + (name ? `&name=${encodeURIComponent(name)}` : "");
  function HealthReviewPage() {
    const q = new URLSearchParams(location.search);
    const kind = q.get("kind") || "rule";
    const [bar, setBar] = React.useState(null);
    const toast = React.useCallback((text, undo, error) => setBar({ text, undo, error }), []);
    const back = () => goTo(HEALTH_PAGE);
    const head = (title, sub) => [
      h("div", { key: "top", className: "bta-rule-top" },
        h("button", { type: "button", className: "bta-rule-back", onClick: back }, "← Healthy tags")),
      h("h2", { key: "t", className: "bta-rule-title" }, title, sub && h("small", null, " - " + sub))];
    let body;
    if (kind === "teach") {
      const tag = { id: q.get("tag"), name: q.get("name") || "this tag" };
      body = [...head(tag.name, "what teaches it"), h(Teachers, { key: "b", tag, onClose: back, page: true })];
    } else if (kind === "faces") {
      const who = { id: q.get("performer"), name: q.get("name") || "this performer" };
      body = [...head(who.name, "what they're matched by"), h(FaceTeachers, { key: "b", who, onClose: back, page: true })];
    } else {
      body = [h(RuleReview, { key: "b", tagId: q.get("tag"), head })];
    }
    return h(HealthToast.Provider, { value: toast }, h("div", { className: "bta-setup bta-health bta-rule-page" },
      h(UndoBar, { bar, setBar }), body));
  }
  function RuleReview({ tagId, head }) {
    const [r, setR] = React.useState(null);
    const load = React.useCallback(() => {
      setR(null);
      ask({ mode: "rule_items", tag: tagId }).then((x) => setR({ state: "done", ...x })).catch((e) => setR({ state: "error", message: e.message }));
    }, [tagId]);
    React.useEffect(load, [tagId]);
    const name = r && r.tag ? r.tag.name : "…";
    const keys = r && r.items ? r.items.map((x) => x.key) : [];
    return h("div", null,
      ...head(name, "items that don't fit its rule"),
      h("button", { type: "button", className: "bta-hlink", onClick: load }, "↻ Check again"),
      !r && h("div", { className: "bta-setup-banner" }, "Looking them up…"),
      r && r.state === "error" && h("div", { className: "bta-setup-banner fail" }, "Couldn't: " + r.message),
      r && r.state === "done" && h("div", null,
        h("p", { className: "bta-setup-detail" }, h("b", null, `Rule: ${r.rule}. `),
          r.broken ? `${r.broken.toLocaleString()} item(s) have ${name} but don't fit it`
            + (r.items.length < r.broken ? ` - the first ${r.items.length} are here; the rest come up when you check again.` : ".")
            + " Take it off the ones where it's wrong, keep the ones that are right (they won't be flagged again)."
            : "Every item with it fits the rule."),
        r.owners.length > 0 && h("details", { className: "bta-setup-faq bta-hjobs" },
          h("summary", null, "Who the rule depends on", h("small", null, ` ${r.owners.length} ${r.owners[0].kind}(s) with ${name}`)),
          h("div", { className: "bta-hrows" }, r.owners.map((o) => h("div", { key: o.kind + o.id, className: "bta-hrow" },
            h("div", { className: "bta-hrow-main" },
              o.picture && h("img", { className: "bta-hface", src: o.picture, alt: "", loading: "lazy" }),
              h("a", { href: o.link, target: "_blank", rel: "noopener" }, o.name)),
            h(FixOne, { fixes: [
              { kind: "fix", op: "tag_off_owner", tag: r.tag.id, owner: o.kind, id: o.id, label: `Take ${name} off` },
              { kind: "fix", op: "tag_off_owner_all", tag: r.tag.id, owner: o.kind, id: o.id, label: "Take it off them and all their items",
                hint: `${name} off this ${o.kind} and off every scene and image of theirs that has it` }] }))))),
        keys.length > 0 && h("div", { className: "bta-rule-all" },
          h(FixOne, { fixes: [{ kind: "fix", op: "rule_clean", tag: r.tag.id, label: `Take ${name} off all ${r.broken.toLocaleString()}` }] }),
          h(FixOne, { fixes: [{ kind: "fix", op: "health_ok", group: "rule_items", keys: keys.map((k) => `${r.tag.id}|${k}`), label: `Keep all ${keys.length} shown` }] })),
        h("div", { className: "bta-rule-grid" }, r.items.map((it) => h("div", { key: it.key, className: "bta-rule-tile" },
          h("a", { href: it.link, target: "_blank", rel: "noopener", title: it.why, className: "bta-rule-pic" },
            h("img", { src: it.picture, loading: "lazy", alt: "" }), it.kind === "scene" && h("span", null, "scene")),
          h("small", { className: "bta-hface-st" }, it.why),
          h("div", { className: "bta-rule-acts" },
            h(FixOne, { fixes: [{ kind: "fix", op: "tag_off_items", tag: r.tag.id, items: [it.key], label: "Take it off" }] }),
            h(FixOne, { fixes: [{ kind: "fix", op: "health_ok", group: "rule_items", key: `${r.tag.id}|${it.key}`, label: "Keep" }] })))))));
  }

  function JobsReview({ jobs }) {
    if (!jobs || !jobs.length) return h("div", { className: "bta-setup-detail" }, "No job in your nightly list adds tags.");
    return h("div", null, jobs.map((j, k) => h("div", { key: k, className: "bta-setup-check " + (j.level === "info" ? "" : j.level) },
      h("span", { className: "bta-setup-icon" }, STATUS[j.level][0]),
      h("div", { style: { minWidth: 0, flex: 1 } },
        h("div", { className: "bta-setup-title" }, j.job),
        h("div", { className: "bta-setup-detail" }, (j.adds ? `Adds ${j.adds}. ` : "") + j.note + (j.back ? ` It put back ${j.back} tag(s) you took off in the last 30 days.` : "")),
        (j.actions || []).length ? h("div", { className: "bta-setup-do" }, h(FixOne, { fixes: j.actions }))
          : j.fix && h("div", { className: "bta-setup-fix" }, j.fix)))));
  }

  function SemanticTechnicalReport({ data }) {
    const [copied, setCopied] = React.useState(false);
    if (!data) return null;
    const fmt = (x) => x == null ? "–" : Number(x).toLocaleString();
    const dist = (x) => !x || !x.n ? "not measured" :
      `${fmt(x.n)} sampled pairs; median ${x.median}; p10–p90 ${x.p10}–${x.p90}; ${x.ge_090_pct}% ≥ 0.90`;
    function copy() {
      if (!navigator.clipboard?.writeText) return;
      navigator.clipboard.writeText(JSON.stringify(data, null, 2)).then(() => {
        setCopied(true); setTimeout(() => setCopied(false), 2000);
      }).catch(() => setCopied(false));
    }
    if (data.status !== "ready") return h("div", { className: "bta-setup-check" },
      h("div", { style: { minWidth: 0, flex: 1 } },
        h("div", { className: "bta-setup-title" }, "Technical report"),
        h("div", { className: "bta-setup-detail" }, data.message || `Diagnostic state: ${data.status}`)));
    const c = data.corpus || {}, p = data.profiles || {}, cc = data.caption_cosine || {};
    const pc = data.prototype_cosine || {}, rawCaption = data.raw_caption_cosine || {}, nn = data.new_tag_clustering || {};
    const feedback = data.feedback || {};
    const experiment = data.caption_tag_feedback_experiment || {};
    const aucFmt = (x) => x == null ? "not measured" : Number(x).toFixed(3);
    const experimentTags = (experiment.per_tag || []).slice().sort((a, b) => a.name.localeCompare(b.name));
    const stage = nn.status === "measured"
      ? `${fmt(nn.eligible_vectors)} caption vectors → ${fmt(nn.candidate_pairs)} LSH candidate pairs; skipped ${fmt(nn.oversized_lsh_buckets)} broad buckets; ${fmt(nn.neighbor_edges)} edges at cosine ${nn.cosine_cutoff}; ${fmt(nn.core_items)} core images; ${fmt(nn.dense_components_before_minimum)} dense components, ${fmt(nn.components_below_20)} smaller than 20; ${fmt(nn.groups_before_postfilters)} groups before Review filters.`
        + (nn.filters ? ` Review filters: visual overlap ${fmt(nn.filters.overlap_with_visual)}, one-place groups ${fmt(nn.filters.mostly_one_gallery_or_folder)}, already-covered groups ${fmt(nn.filters.mostly_covered_by_existing_tag)}, user-skipped ${fmt(nn.filters.user_skipped)}, retained ${fmt(nn.filters.accepted_groups)}.` : " Review filters have not been recorded yet.")
      : (nn.message || (nn.status === "stale" ? "The saved clustering report is stale; it will refresh the next time New Tag suggestions are opened." : nn.status === "not_run" ? "Not measured yet. Open Tags (Semantics) → New to record the clustering stages." : "The cached groups predate stage diagnostics; open Tags (Semantics) → New to record them."));
    const perTagRows = experimentTags.map((row) => h("tr", { key: row.tag_id },
      h("td", null, row.name), h("td", null, fmt(row.heldout_positives)),
      h("td", null, fmt(row.heldout_no_examples)), h("td", null, aucFmt(row.positive_only_auc)),
      h("td", null, aucFmt(row.with_no_penalty_auc)), h("td", null, aucFmt(row.with_no_penalty_auc_change))));
    const perTagTable = h("details", { className: "bta-setup-faq" },
      h("summary", null, "Per-tag results (" + experimentTags.length + ")"),
      h("div", { style: { overflowX: "auto", marginTop: "0.4em" } },
        h("table", { className: "table table-sm", style: { minWidth: "620px" } },
          h("thead", null, h("tr", null,
            h("th", null, "Tag"), h("th", null, "Positive holdout"), h("th", null, "No holdout"),
            h("th", null, "Positive centroid AUC"), h("th", null, "With No penalty AUC"), h("th", null, "Change"))),
          h("tbody", null, perTagRows))));
    const coTagRows = (experiment.possible_co_tag_cases || []).slice(0, 15).map((row) => h("div", { key: row.image_id, className: "bta-hrow" },
      h("div", { className: "bta-hrow-main", style: { display: "block" } },
        h("strong", null, h("a", { href: `/images/${encodeURIComponent(row.image_id)}`, target: "_blank", rel: "noopener" }, "Open image " + row.image_id)),
        h("div", null, "Assigned: " + row.assigned_tags.map((tag) => tag.name).join(", ")),
        h("div", null, "Possible additional: " + row.possible_additional_tags.map((tag) => tag.name + " (" + tag.score + ")").join(", ")))));
    const coTagReview = h("details", { className: "bta-setup-faq" },
      h("summary", null, "Possible additional tags to inspect (" + fmt(experiment.possible_co_tag_case_count || 0) + " images)"),
      h("div", { className: "bta-setup-detail" }, "Top unassigned Captions tags for images already assigned a Captions tag. These are possible co-tags to review, not counted as errors. Explicitly rejected tags are omitted. The full report includes up to 60 cases."),
      h("div", { className: "bta-hrows" }, coTagRows));
    const experimentPanel = experiment.status === "measured"
      ? h("div", { className: "bta-setup-detail" },
        h("strong", null, "Targeted Captions tag test (single centroid)"),
        h("div", null, experiment.description),
        h("div", null, "Across " + fmt(experiment.tags_with_training_profiles) + " trained tag profiles: "
          + fmt(experiment.heldout_positive_examples) + " held-out assigned-positive tag examples and "
          + fmt(experiment.heldout_no_examples) + " held-out explicit No examples. AUC uses "
          + fmt(experiment.auc_positive_tag_examples) + " positive and " + fmt(experiment.auc_no_tag_examples)
          + " No examples across " + fmt(experiment.tags_with_positive_and_no_holdout) + " tags ("
          + fmt(experiment.auc_positive_no_pairs) + " same-tag pairs). Macro AUC: positive centroid "
          + aucFmt(experiment.macro_auc_positive_only) + "; with No penalty "
          + aucFmt(experiment.macro_auc_with_no_penalty) + " (change "
          + aucFmt(experiment.macro_auc_change_from_no_penalty) + "). Pair-weighted AUC: "
          + aucFmt(experiment.pair_weighted_auc_positive_only) + " to "
          + aucFmt(experiment.pair_weighted_auc_with_no_penalty) + "."),
        h("div", null, "AUC is the share of same-tag held-out positive/No pairs where the positive scores higher; ties count half. 0.5 is equal ordering. Each evaluated tag keeps at least six positive and three No training examples; held-out rows are excluded from their own profiles."),
        perTagTable, coTagReview)
      : experiment.status ? h("div", { className: "bta-setup-detail" },
        h("strong", null, "Targeted Captions tag test"),
        h("div", null, experiment.message || ("Test state: " + experiment.status))) : null;
    return h("div", { className: "bta-setup-check" },
      h("div", { style: { minWidth: 0, flex: 1 } },
        h("div", { className: "bta-setup-title" }, "Scoring and corpus details"),
        h("div", { className: "bta-setup-detail" }, `Last evaluated model: ${data.model} · ${fmt(data.dimensions)} dimensions · prefix ${data.prefix}`),
        h("div", { className: "bta-setup-detail" }, `Vector transform: ${data.vector_transform?.method || "not recorded"}; removed the corpus mean and ${data.vector_transform?.pc1_removed ? "the strongest centered principal direction" : "no principal direction"}, fitting each caption once from ${fmt(data.vector_transform?.captions)} captions (${fmt(data.vector_transform?.input_chunks)} chunks; PC sample ${fmt(data.vector_transform?.pc_sample_captions)} captions).`),
        h("div", { className: "bta-setup-detail" }, `Settings: minimum caption ${fmt(data.settings.minimum_caption_characters)} characters; Medium ${data.settings.medium_threshold}; High ${data.settings.high_threshold}; child tags teach parent: ${data.settings.child_tags_teach_parent ? "yes" : "no"}.`),
        h("div", { className: "bta-setup-detail" }, `Snapshot: ${fmt(c.items_with_caption)} images with extracted captions, ${fmt(c.eligible_captions)} eligible, ${fmt(c.current_cached_embeddings)} current cached embeddings, ${fmt(c.missing_cached_embeddings)} missing; ${fmt(c.eligible_tags)} eligible tags, ${fmt(c.excluded_tags)} excluded, including ${fmt(c.automatically_low_coverage_tags)} automatically excluded for low caption coverage.`),
        h("div", { className: "bta-setup-detail" }, `Profiles: ${fmt(p.tags_with_positive_examples)} tags have examples; ${fmt(p.tags_with_usable_prototypes)} have enough for Similar-tag checks; median ${fmt(p.median_examples)} examples. Matching-model feedback: ${fmt(feedback.yes || 0)} Yes, ${fmt(feedback.no || 0)} No.`),
        h("div", { className: "bta-setup-detail" }, `Caption cosine, pairs sharing a teachable tag: ${dist(cc.same_tag)}.`),
        h("div", { className: "bta-setup-detail" }, `Caption cosine, pairs with no shared teachable tag: ${dist(cc.different_tag)}.`),
        h("div", { className: "bta-setup-detail" }, `Same sample before transformation: shared-tag ${dist(rawCaption.same_tag)}; no shared tag ${dist(rawCaption.different_tag)}.`),
        experimentPanel,
        h("div", { className: "bta-setup-detail" }, `Tag prototype cosine after Yes/No adjustment: ${fmt(pc.pairs_considered)} pairs measured (sample limit ${fmt(pc.pair_sampling_limit)}); median ${pc.median == null ? "not measured" : pc.median}, p90 ${pc.p90 == null ? "–" : pc.p90}, ≥0.90 ${pc.ge_090_pct == null ? "–" : pc.ge_090_pct + "%"}. Positive-only medians: transformed ${pc.positive_only?.median == null ? "not measured" : pc.positive_only.median}, raw ${pc.raw_positive_only?.median == null ? "not measured" : pc.raw_positive_only.median}.`),
        pc.closest_pairs?.length > 0 && h("div", { className: "bta-setup-detail" }, "Closest sampled prototype pairs: " + pc.closest_pairs.slice(0, 8).map((x) => `${x.name_a} / ${x.name_b} (${x.cosine}; ${x.count_a}/${x.count_b} examples)`).join(" · ")),
        h("div", { className: "bta-setup-detail" }, "New Tag clustering: " + stage),
        h("div", { className: "bta-setup-do" }, h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: copy }, copied ? "Copied" : "Copy diagnostic JSON")),
        h("details", { className: "bta-setup-faq" }, h("summary", null, "Show full report"),
          h("pre", { style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: "28em", overflow: "auto" } }, JSON.stringify(data, null, 2))),
        h("small", { className: "bta-setup-detail" }, "These figures describe the saved Text Semantics snapshot. Caption-pair diagnostics use up to 120 eligible images. The targeted Captions test uses held-out assigned positives and explicit No decisions; unassigned tags are unlabeled. Similarity distributions describe this embedding space; they are not quality cutoffs.")));
  }

  function SemanticTagHealth({ data }) {
    if (!data) return null;
    const fmt = (x) => x == null ? "n/a" : Number(x).toLocaleString();
    const percent = (x) => x == null ? null : `${(Number(x) * 100).toFixed(1)}%`;
    const c = data.corpus || {}, p = data.profiles || {}, feedback = data.feedback || {};
    const experiment = data.caption_tag_feedback_experiment || {};
    const settings = data.settings || {};
    if (data.status !== "ready") return h("section", { className: "bta-setup-check bta-semantic-health" },
      h("div", { style: { minWidth: 0, flex: 1 } },
        h("div", { className: "bta-setup-title" }, "Text Semantics for your library"),
        h("div", { className: "bta-setup-detail" }, data.message || "Refresh the caption matching results to check your setup."),
        h("div", { className: "bta-setup-do" },
          h(HealthAction, { a: { kind: "task", task: "Text Semantics: evaluate image captions for tags", label: "Evaluate captions" } }))));

    const hasBenchmark = experiment.macro_auc_positive_only != null && experiment.macro_auc_with_no_penalty != null;
    const aucChange = Number(experiment.macro_auc_change_from_no_penalty || 0);
    const captionShare = c.items_with_caption ? Math.round(100 * c.eligible_captions / c.items_with_caption) : 0;
    const benchmark = hasBenchmark
      ? `On ${fmt(experiment.tags_with_positive_and_no_holdout)} Captions tags with both held-out Yes and No examples, the chosen model raised ranking from ${percent(experiment.macro_auc_positive_only)} to ${percent(experiment.macro_auc_with_no_penalty)} (macro AUC${aucChange >= 0 ? ", up " : ", down "}${(Math.abs(aucChange) * 100).toFixed(1)} points). The check used ${fmt(experiment.auc_positive_tag_examples)} assigned examples and ${fmt(experiment.auc_no_tag_examples)} explicit No answers. More feedback will let it check more tags.`
      : experiment.message || "There are not enough tags with both held-out assigned examples and explicit No answers to compare the scoring yet.";
    const recommendations = [];
    if (c.automatically_low_coverage_tags > 0) recommendations.push({
      key: "coverage", title: "Check tags left out for caption coverage",
      detail: `${fmt(c.automatically_low_coverage_tags)} tags are currently excluded because too few of their items have extracted captions. In the tag eligibility list, include only tags whose captioned examples are useful; extracting text from more matching images can also make a tag eligible automatically.`,
      action: { kind: "eligibility" },
      extraAction: { kind: "task", task: "Text Semantics: extract text from images", label: "Extract image text" },
    });
    if (c.missing_cached_embeddings > 0) recommendations.push({
      key: "vectors", title: "Update captions that have no current match vector",
      detail: `${fmt(c.missing_cached_embeddings)} eligible captions are missing current vectors, so they cannot contribute to matching until the caption evaluation is run again.`,
      action: { kind: "task", task: "Text Semantics: evaluate image captions for tags", label: "Evaluate captions" },
    });
    const weakTests = (experiment.per_tag || []).filter((row) =>
      Number(row.heldout_positives) >= 10 && Number(row.heldout_no_examples) >= 10
      && row.with_no_penalty_auc != null && Number(row.with_no_penalty_auc) < 0.6)
      .sort((a, b) => Number(a.with_no_penalty_auc) - Number(b.with_no_penalty_auc));
    weakTests.slice(0, 4).forEach((row) => recommendations.push({
      key: `auc-${row.tag_id}`, title: `Check suggestions for ${row.name}`,
      detail: `In this held-out check, ${row.name} ranked assigned examples above explicit No examples in ${percent(row.with_no_penalty_auc)} of pairs (${fmt(row.heldout_positives)} Yes and ${fmt(row.heldout_no_examples)} No examples). Review this tag's suggestions and answer Yes or No where you can; the score is a ranking check, not an estimate of overall accuracy.`,
      action: { kind: "link", href: `/review?mode=tags_semantics&tag=${encodeURIComponent(row.tag_id)}`, label: `Review ${row.name}` },
    }));
    const medium = Number(settings.medium_threshold);
    const coTagGroups = new Map();
    (experiment.possible_co_tag_cases || []).forEach((row) => {
      (row.possible_additional_tags || []).forEach((candidate) => {
        if (!Number.isFinite(medium) || Number(candidate.score) < medium) return;
        const group = coTagGroups.get(String(candidate.id)) || { id: candidate.id, name: candidate.name, rows: [] };
        group.rows.push({ ...row, candidate });
        coTagGroups.set(String(candidate.id), group);
      });
    });
    [...coTagGroups.values()].filter((group) => group.rows.length >= 2)
      .sort((a, b) => b.rows.length - a.rows.length || a.name.localeCompare(b.name)).slice(0, 3)
      .forEach((group) => {
        const examples = group.rows.slice().sort((a, b) => Number(b.candidate.score) - Number(a.candidate.score)).slice(0, 3);
        recommendations.push({
          key: `cotag-${group.id}`, title: `Check possible ${group.name} additions`,
          detail: h(React.Fragment, null,
            h("span", null, `${group.name} scored at or above Medium in ${fmt(group.rows.length)} sampled images. These tags were unassigned, so this is a review lead, not a known error. Check whether the tag fits before adding it.`),
            h("div", { className: "bta-semantic-example-links" }, examples.map((row) => h("a", {
              key: row.image_id, href: `/images/${encodeURIComponent(row.image_id)}`, target: "_blank", rel: "noopener",
            }, `Open ${row.assigned_tags.map((tag) => tag.name).join(", ") || "image"} · ${row.image_id} (${row.candidate.score})`)))),
        });
      });
    return h("section", { className: "bta-setup-check bta-semantic-health" },
      h("div", { style: { minWidth: 0, flex: 1 } },
        h("div", { className: "bta-setup-title" }, "Text Semantics for your library"),
        h("p", { className: "bta-setup-detail" }, "Caption tags learn from images you have tagged and the Yes/No answers you give in Review. This check helps you improve the examples and choose how selective suggestions should be."),
        h("div", { className: "bta-semantic-choice" },
          h("strong", null, "Selected matching method"),
          h("div", null, "A tag learns a profile from its eligible captions. A suggestion starts with how closely a caption matches that profile. Explicit No answers lower its score when it resembles rejected examples, with a cautious penalty that grows as you give more No answers. This is the selected model for semantic tagging.")),
        h("h4", null, "What your examples say"),
        h("p", { className: "bta-setup-detail" }, "Counts below describe the latest caption evaluation; refresh it after changing captions, tags or settings."),
        h("p", { className: "bta-setup-detail" }, benchmark),
        hasBenchmark && h("small", { className: "bta-setup-detail" }, "AUC measures how often an assigned Yes example ranks above an explicit No example for the same tag. Each tested tag counts equally in this summary. It is a ranking check, not the percentage of all suggestions that are correct."),
        h("div", { className: "bta-semantic-stats" },
          h("div", null, h("strong", null, `${fmt(c.eligible_captions)} / ${fmt(c.items_with_caption)}`), h("small", null, `extracted captions meet the ${fmt(settings.minimum_caption_characters)} character matching minimum (${captionShare}%)`)),
          h("div", null, h("strong", null, `${fmt(p.tags_with_usable_prototypes)} / ${fmt(p.tags_with_positive_examples)}`), h("small", null, `tag profiles have at least ${fmt(p.minimum_examples_for_similar_tags)} positive examples`)),
          h("div", null, h("strong", null, `${fmt(feedback.yes || 0)} Yes · ${fmt(feedback.no || 0)} No`), h("small", null, "saved answers currently teaching the matcher"))),
        h("h4", null, "Ways to improve your results"),
        h("p", { className: "bta-setup-detail" }, "These suggestions use the latest saved evaluation. A tag is flagged for weak ranking only with at least 10 held-out Yes and 10 No examples and an AUC below 0.60. Possible co-tags meet your current Medium threshold; unassigned tags are not treated as wrong."),
        recommendations.length ? h("div", { className: "bta-semantic-improvements" }, recommendations.map((step) =>
          h("div", { key: step.key, className: "bta-setup-check bta-semantic-improvement" },
            h("div", { style: { minWidth: 0, flex: 1 } },
              h("div", { className: "bta-setup-title" }, step.title),
              h("div", { className: "bta-setup-detail" }, step.detail)),
            step.action?.kind === "eligibility"
              ? h("div", { className: "bta-setup-do" },
                h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: openSemanticTagManager }, "Review tag eligibility"),
                h(HealthAction, { a: step.extraAction }))
              : step.action && h(HealthAction, { a: step.action }))))
          : h("p", { className: "bta-setup-detail" }, "This check found no specific follow-up from caption coverage, the held-out tag ranking, or sampled possible co-tags."),
        h("details", { className: "bta-setup-faq bta-hjobs" }, h("summary", null, "Technical report"),
          h(SemanticTechnicalReport, { data }))));
  }

  // The last check, kept while you're on other pages (a review, a tag): back on Healthy tags it shows at once, where you
  // were, and checks again in the background (fixes done meanwhile show up when that's back)
  const healthMemo = { res: null, at: 0, scroll: 0 };
  function HealthPage() {
    const [res, setRes] = React.useState(() => (healthMemo.res ? { ...healthMemo.res, refreshing: true } : { state: "loading" }));
    const [pick, setPick] = React.useState("");
    const [why, setWhy] = React.useState(null);
    const [bar, setBar] = React.useState(null); // the Undo bar
    const toast = React.useCallback((text, undo, error) => setBar({ text, undo, error }), []);
    const load = React.useCallback((fresh) => {
      if (fresh || !healthMemo.res) setRes({ state: "loading" });
      else setRes((r0) => ({ ...r0, refreshing: true }));
      Promise.all([ask({ mode: "tag_health" }), gql("{ plugins { id enabled } }").catch(() => ({ plugins: [] }))])
        .then(([r, pl]) => {
          const got = { state: "done", ...r, plugins: (pl.plugins || []).filter((x) => x.enabled !== false).map((x) => x.id) };
          healthMemo.res = got;
          healthMemo.at = Date.now();
          setRes(got);
        })
        .catch((e) => setRes((r0) => (r0.state === "done" ? { ...r0, refreshing: false, refreshError: e.message } : { state: "error", message: e.message })));
    }, []);
    React.useEffect(() => {
      // (back from a review: where you were; then check again in the background)
      if (healthMemo.res && healthMemo.scroll) {
        const y = healthMemo.scroll;
        [0, 60, 250].forEach((ms) => setTimeout(() => window.scrollTo(0, y), ms));  // (as the page settles)
      }
      load(false);
      // (only while this page is open: leaving for a review scrolls the new page to the top)
      const keep = () => { if (location.pathname === HEALTH_PAGE) healthMemo.scroll = window.scrollY; };
      window.addEventListener("scroll", keep, { passive: true });
      return () => window.removeEventListener("scroll", keep);
    }, []);
    const tagsByName = React.useMemo(() => new Map(((res.tags) || []).map(([id, name]) => [name.toLowerCase(), { id, name }])), [res.tags]);
    function explain(name) {
      const t = tagsByName.get(String(name || "").trim().toLowerCase());
      if (!t) { setWhy({ state: "error", message: "No tag by that name" }); return; }
      setWhy({ state: "loading", name: t.name });
      ask({ mode: "tag_explain", tag: t.id }).then((r) => setWhy({ state: "done", ...r })).catch((e) => setWhy({ state: "error", message: e.message }));
    }
    const n = res.numbers || {};
    const fmt = (x) => (x == null ? "–" : Number(x).toLocaleString());
    const warn = (res.issues || []).filter((i) => i.level === "warn").length;
    return h(HealthToast.Provider, { value: toast }, h("div", { className: "bta-setup bta-health" },
      h(UndoBar, { bar, setBar }),
      helpH2("Healthy tags", "healthy-tags.md"),
      h("p", { className: "bta-setup-sub" }, "What helps and hurts tag suggestions, checked on your library. Nothing is changed unless you press a button. ",
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => load(true), disabled: res.state === "loading" || res.refreshing },
          res.refreshing ? "Checking again…" : "↻ Check again"), " ",
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => goTo(SETUP_PAGE) }, "🩺 Setup & troubleshooting")),
      res.state === "loading" && h("div", { className: "bta-setup-banner" }, "Looking at your tags… (a few seconds)"),
      res.refreshing && h("div", { className: "bta-health-updating" }, "Showing the last check - checking again…"),
      res.state === "error" && h("div", { className: "bta-setup-banner fail" }, "Couldn't check: " + res.message),
      res.state === "done" && h("div", { className: "bta-setup-banner " + (warn ? "warn" : "ok") },
        warn ? `${warn} thing${warn > 1 ? "s" : ""} likely skewing suggestions` : "Nothing obviously skewing suggestions",
        h("small", null, `${fmt(n.tagged)} of ${fmt(n.scenes + n.images)} items tagged · ${fmt(n.learn_items)} teach the look-alikes · `
          + `${fmt(n.used_tags)} tags in use · the AI model picks from ${fmt(n.vocab)}` + (n.skipped ? ` · ${fmt(n.skipped)} skipped` : ""))),
      res.state === "done" && h("div", null,
        h("h3", null, "Worth a look"),
        res.issues.filter((i) => i.id !== "jobs").map((i) => h("div", { key: i.id, className: "bta-setup-check " + (i.level === "warn" ? "warn" : i.level === "ok" ? "ok" : "") },
          h("span", { className: "bta-setup-icon" }, STATUS[i.level === "ok" ? "ok" : i.level === "warn" ? "warn" : "info"][0]),
          h("div", { style: { minWidth: 0, flex: 1 } },
            h("div", { className: "bta-setup-title" }, i.title),
            h("div", { className: "bta-setup-detail" }, i.detail),
            i.by_job && h("div", { className: "bta-setup-detail" }, "Put back by: " + i.by_job.map((x) => `${x.job} (${x.n})`).join(", ")),
            i.tags.length > 0 && h(FixList, { rows: i.tags[0].item ? eventRows(i.tags) : i.tags.map((t) => ({
              key: t.id + "|" + (t.gallery_id || ""), tag: t, main: tagMain(t), onTeach: () => goTo(reviewLink("teach", t.id, t.name)),
              onFaceTeach: () => goTo(reviewLink("faces", t.id, t.name)),
              fixes: [...(t.fixes || []), ...i.actions.filter((a) => a.kind === "pick-setting" || a.kind === "teachers"),
                ...(i.id === "few" ? [{ kind: "link", href: `/ai-tag-find?tag=${t.id}`, label: "Find more pictures" }] : [])] })) }),
            i.actions.some((a) => a.kind !== "pick-setting" && a.kind !== "teachers") && h("div", { className: "bta-setup-do" + (i.separate ? " bta-h-steps" : "") },
              i.separate  // (each step its own button: "stricter" / "looser" / "learn again")
                ? i.actions.map((a) => h(FixOne, { key: a.label, fixes: [a] }))
                : h(FixOne, { fixes: i.actions.filter((a) => a.kind !== "pick-setting" && a.kind !== "teachers") }))))),
        h(SemanticTagHealth, { data: res.semantic_diagnostics }),
        (() => {
          const nj = (res.issues.find((i) => i.id === "jobs") || {}).jobs || [];
          const warn = nj.filter((j) => j.level === "warn").length;
          return h("details", { className: "bta-setup-faq bta-hjobs" },
            h("summary", null, "Nightly jobs that add tags", h("small", null, ` ${nj.length} job(s)` + (warn ? ` · ${warn} to look at` : ""))),
            h("p", { className: "bta-setup-detail" }, "From your nightly list: what each puts on items, whether it leaves alone tags you've taken off, and combinations that copy, spread or teach wrong tags."),
            h(JobsReview, { jobs: nj }));
        })(),
        h("h3", null, "Why isn't a tag suggested?"),
        h("form", { className: "bta-health-why", onSubmit: (e) => { e.preventDefault(); explain(pick); } },
          h("input", { className: "form-control", list: "bta-health-tags", value: pick, placeholder: "A tag's name, e.g. Glasses",
            onChange: (e) => { setPick(e.target.value); if (tagsByName.has(e.target.value.toLowerCase())) explain(e.target.value); } }),
          h("datalist", { id: "bta-health-tags" }, (res.tags || []).map(([id, name]) => h("option", { key: id, value: name }))),
          h("button", { type: "submit", className: "btn btn-primary" }, "Check")),
        why && why.state === "loading" && h("div", { className: "bta-setup-detail" }, `Checking ${why.name}…`),
        why && why.state === "error" && h("div", { className: "bta-setup-detail" }, why.message),
        why && why.state === "done" && h("div", null, why.reasons.map((r, k) => h("div", { key: k, className: "bta-setup-check " + (r.level === "info" ? "" : r.level) },
          h("span", { className: "bta-setup-icon" }, STATUS[r.level][0]),
          h("div", { style: { minWidth: 0, flex: 1 } }, h("div", { className: "bta-setup-detail bta-health-reason" }, r.text),
            r.action && h("div", { className: "bta-setup-do" }, h(FixOne, { fixes: [].concat(r.action), tag: why.tag })))))),
        why && why.state === "done" && h("div", { className: "bta-setup-do" },
          h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => goTo(reviewLink("teach", why.tag.id, why.tag.name)) },
            `What teaches ${why.tag.name}? (from the items you said No to)`), " ",
          h("button", { type: "button", className: "btn btn-primary btn-sm", onClick: () => goTo(`/ai-tag-find?tag=${why.tag.id}`) },
            `✨ Find more pictures for ${why.tag.name}`)),
        (() => {
          const pj = HEALTH_PERF_JOBS.filter(([, , plugin]) => !plugin || (res.plugins || []).includes(plugin));
          return h("details", { className: "bta-setup-faq bta-hjobs" },
            h("summary", null, "Jobs that keep performers healthy", h("small", null, ` ${pj.length} jobs`)),
            pj.map(([task, text, plugin]) => h("div", { key: task, className: "bta-setup-check" },
              h("div", { style: { minWidth: 0, flex: 1 } }, h("div", { className: "bta-setup-title" }, task + (plugin ? " (Better Organizing Tools)" : "")),
                h("div", { className: "bta-setup-detail" }, text)),
              h(HealthAction, { a: { kind: "task", task, plugin, label: "Run" } }))),
            h("div", { className: "bta-setup-do" },
              h(HealthAction, { a: { kind: "link", href: "/review?mode=faces", label: "Review → Faces" } }),
              h(HealthAction, { a: { kind: "link", href: NIGHTLY_PAGE, label: "🌙 Put jobs in the nightly list" } })));
        })(),
        h("details", { className: "bta-setup-faq bta-hjobs" },
          h("summary", null, "Jobs that keep tags healthy", h("small", null, ` ${HEALTH_JOBS.length} jobs`)),
          HEALTH_JOBS.map(([task, text]) => h("div", { key: task, className: "bta-setup-check" },
            h("div", { style: { minWidth: 0, flex: 1 } }, h("div", { className: "bta-setup-title" }, task), h("div", { className: "bta-setup-detail" }, text)),
            h(HealthAction, { a: { kind: "task", task, label: "Run" } }))),
          h("div", { className: "bta-setup-do" },
            h(HealthAction, { a: { kind: "link", href: "/review?mode=tags_check", label: "Review → Tags → Check: doubtful tags" } }),
            h(HealthAction, { a: { kind: "link", href: "/review?mode=tags_similar", label: "Review → Tags → Similar: tags to merge" } }),
            h(HealthAction, { a: { kind: "link", href: NIGHTLY_PAGE, label: "🌙 Put jobs in the nightly list" } })))),
      h("h3", null, "Tips"),
      HEALTH_LEARN.map(([title, items]) => h("details", { key: title, className: "bta-setup-faq" },
        h("summary", null, title),
        h("ul", { className: "bta-health-list" }, items.map((x, k) => h("li", { key: k }, x)))))));
  }

  // ---- Find more for a tag (/ai-tag-find?tag=ID) ----------------------------
  // Pictures that may be the tag, found from its own pictures and its name;
  // tap the ones that are, add the tag to them, and the next round learns from
  // your answers. For tags on few items, which look-alikes rarely suggest.
  const TAG_FIND_PAGE = "/ai-tag-find";
  function TagFindPage() {
    const q = new URLSearchParams(location.search);
    const tagId = q.get("tag");
    const [kinds, setKinds] = React.useState(new Set((q.get("kinds") || "image,scene").split(",")));
    const [st, setSt] = React.useState({ state: "loading", items: [] });
    const [picked, setPicked] = React.useState(new Set());
    const [busy, setBusy] = React.useState(false);
    const [note, setNote] = React.useState("");
    const [rounds, setRounds] = React.useState([]); // [{added:[keys], no:[keys]}] for Undo
    const seen = React.useRef(new Set());
    const load = React.useCallback((ks) => {
      setSt((x) => ({ ...x, state: "loading" }));
      setPicked(new Set());
      ask({ mode: "tag_find", tag: tagId, kinds: [...ks], limit: 30, skip: [...seen.current] })
        .then((r) => { r.items.forEach((x) => seen.current.add(x.key)); setSt({ state: "done", ...r }); })
        .catch((e) => setSt({ state: "error", items: [], message: e.message }));
    }, [tagId]);
    React.useEffect(() => { if (tagId) load(kinds); }, [tagId]);
    if (!tagId) return h("div", { className: "bta-setup" }, h("h2", null, "Find more for a tag"), h("p", null, "Open it from a tag's page."));
    const tag = st.tag || { name: "…" };
    const items = st.items || [];
    const toggle = (k) => setPicked((s0) => { const n = new Set(s0); n.has(k) ? n.delete(k) : n.add(k); return n; });
    async function save(noRest) {
      const add = items.filter((x) => picked.has(x.key)).map((x) => x.key);
      const no = noRest ? items.filter((x) => !picked.has(x.key)).map((x) => x.key) : [];
      setBusy(true); setNote("");
      try {
        if (add.length) await setOnKeys(add, "tag_ids", tagId, "ADD");
        if (no.length) await ask({ mode: "review_no_many", kind: "tags", pairs: no.map((k) => [k, tagId]), no: true });
        setRounds((r) => [...r, { add, no }]);
        setNote(`✓ ${add.length ? `Added ${tag.name} to ${add.length}` : "Nothing added"}${no.length ? `, ${no.length} marked No` : ""} - the next ones learn from that.`);
        load(kinds);
      } catch (e) { setNote("Couldn't save: " + e.message); }
      finally { setBusy(false); }
    }
    async function undo() {
      const last = rounds[rounds.length - 1];
      if (!last) return;
      setBusy(true);
      try {
        if (last.add.length) await setOnKeys(last.add, "tag_ids", tagId, "REMOVE");
        if (last.no.length) await ask({ mode: "review_no_many", kind: "tags", pairs: last.no.map((k) => [k, tagId]), no: false });
        setRounds((r) => r.slice(0, -1));
        setNote(`↶ Undone: ${tag.name} taken off ${last.add.length}${last.no.length ? `, ${last.no.length} No's forgotten` : ""}.`);
      } catch (e) { setNote("Couldn't undo: " + e.message); }
      finally { setBusy(false); }
    }
    const setKind = (k) => {
      const n = new Set(kinds); n.has(k) ? n.delete(k) : n.add(k);
      if (!n.size) return;
      setKinds(n); seen.current = new Set(); load(n);
    };
    const total = rounds.reduce((a, r) => a + r.add.length, 0);
    // (the save bar sits above a menu fixed to the bottom of the screen - Stash's on a phone)
    const [lift, setLift] = React.useState(0);
    React.useEffect(() => {
      const measure = () => {
        const nav = [...document.querySelectorAll("nav, .navbar, [class*='bottom-nav'], [class*='tabbar']")].find((e) => {
          const cs = getComputedStyle(e), r = e.getBoundingClientRect();
          return cs.position === "fixed" && r.height > 0 && r.top > window.innerHeight / 2 && r.bottom >= window.innerHeight - 4;
        });
        setLift(nav ? Math.round(window.innerHeight - nav.getBoundingClientRect().top) : 0);
      };
      measure();
      window.addEventListener("resize", measure);
      const t = setTimeout(measure, 1500);
      return () => { window.removeEventListener("resize", measure); clearTimeout(t); };
    }, []);
    return h("div", { className: "bta-search bta-tagfind", style: lift ? { paddingBottom: lift + 8 } : null },
      h("h2", { className: "bta-h2-help" }, "Find more: ", h("a", { href: `/tags/${tagId}`, onClick: (e) => { if (plainClick(e)) goTo(`/tags/${tagId}`); } }, tag.name),
        h(HelpLink, { page: "search.md", anchor: "find-more-pictures-for-a-tag" })),
      h("p", { className: "bta-search-help" },
        st.state === "done" || st.examples != null
          ? `Pictures that may be ${tag.name}, found from ${st.examples ? `${st.examples} of your pictures with it` : "no pictures yet"}${st.text ? `${st.examples ? " and" : ""} its name` : ""}`
            + (st.nos ? `, and away from ${st.nos} you said No to` : "") + ". Tap the ones that are, then save - each round learns from your answers."
          : "Looking…"),
      h("div", { className: "bta-search-filters" },
        [["image", "Photos"], ["scene", "Scenes"]].map(([k, label]) => h("button", { key: k, type: "button",
          className: "bta-fr-chip" + (kinds.has(k) ? " active" : ""), onClick: () => setKind(k) }, (kinds.has(k) ? "✓ " : "") + label)),
        items.length > 0 && h("button", { type: "button", className: "bta-fr-chip", onClick: () => setPicked(picked.size === items.length ? new Set() : new Set(items.map((x) => x.key))) },
          picked.size === items.length ? "Select none" : "Select all"),
        rounds.length > 0 && h("button", { type: "button", className: "bta-fr-chip", disabled: busy, onClick: undo }, "↶ Undo last round"),
        total > 0 && h("span", { className: "bta-search-sub" }, ` ${total} added so far`)),
      note && h("div", { className: "bta-fr-note" }, note),
      st.state === "error" && h("div", { className: "bta-fr-empty" }, "Couldn't look: " + st.message),
      st.state === "loading" && h("div", { className: "bta-fr-empty" }, "Looking through your library…"),
      st.state === "done" && !items.length && h("div", { className: "bta-fr-empty" }, "Nothing more to show - every close match has been answered."),
      st.state === "done" && items.length > 0 && h("div", { className: "bta-search-grid bta-tagfind-grid" }, items.map((it) =>
        h("div", { key: it.key, className: "bta-search-card bta-tagfind-card" + (picked.has(it.key) ? " on" : ""), role: "button", tabIndex: 0,
          "aria-pressed": picked.has(it.key), onClick: () => toggle(it.key), onKeyDown: (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(it.key); } } },
          h("div", { className: "bta-search-pic" }, h("img", { src: it.picture, loading: "lazy", alt: "" }),
            h("span", { className: "bta-search-kind" }, it.kind === "image" ? "Photo" : "Scene"),
            h("span", { className: "bta-tagfind-tick" }, picked.has(it.key) ? "✓" : ""),
            h("a", { className: "bta-tagfind-open", href: it.link, target: "_blank", rel: "noopener", title: "Open it", onClick: (e) => e.stopPropagation() }, "Open ↗")),
          h("div", { className: "bta-search-meta" }, h("div", { className: "bta-search-title" }, it.title || ""))))),
      items.length > 0 && h("div", { className: "bta-tagfind-bar", style: lift ? { bottom: lift } : null },
        h("button", { type: "button", className: "btn btn-success", disabled: busy || !picked.size, onClick: () => save(false) },
          `✓ Add ${tag.name} to ${picked.size}`),
        h("button", { type: "button", className: "btn btn-secondary", disabled: busy, onClick: () => save(true) },
          picked.size ? `✓ Add to ${picked.size}, No to the other ${items.length - picked.size}` : `✕ None of these (No to all ${items.length})`),
        h("button", { type: "button", className: "btn btn-link", disabled: busy, onClick: () => load(kinds) }, "Skip - show others")));
  }
  // a "Find more" button on Stash's tag page
  function checkTagPage() {
    const m = location.pathname.match(/^\/tags\/(\d+)/);
    if (!m) return;
    const row = document.querySelector("#tag-page .details-edit");
    if (!row || row.parentElement.querySelector(".bta-tagfind-link")) return;
    const a = document.createElement("a");
    a.className = "btn btn-secondary bta-tagfind-link";
    a.href = `${TAG_FIND_PAGE}?tag=${m[1]}`;
    a.textContent = "✨ Find more pictures for this tag";
    a.addEventListener("click", (e) => { if (plainClick(e)) { e.preventDefault(); goTo(a.getAttribute("href")); } });
    row.after(a);
  }

  // ---- Nightly & after-scan jobs page (/ai-nightly) ----------------------
  // Two lists of jobs - Stash's own tasks (backup, scan, clean, identify,
  // auto tag, generate...) and any plugin's tasks, in order: one runs every
  // night at the night time, the other when a scan you start finishes. Saved
  // in the add-on's settings; the night timer queues them and a tracker notes
  // how each went (shown under "Last run").
  const NIGHTLY_PAGE = "/ai-nightly";
  const NIGHT_ICON = { finished: ["✓", "ok"], failed: ["✕", "fail"], stopped: ["■", "warn"], skipped: ["–", "info"],
    queued: ["…", "info"], running: ["▶", "info"], waiting: ["·", "info"] };
  const JOB_TABS = {
    night: { label: "🌙 Every night", task: "Schedules: run the nightly jobs now", chosen: "chosen", last: "last" },
    scan: { label: "🔍 After a scan", task: "Schedules: run the after-scan jobs now", chosen: "scan_chosen", last: "scan_last" },
  };
  const jobDate = (s) => new Date(String(s).replace(/([+-]\d\d)(\d\d)$/, "$1:$2"));
  function NightlyPage() {
    const [tab, setTab] = React.useState(() => (new URLSearchParams(location.search).get("list") === "scan" ? "scan" : "night"));
    const [info, setInfo] = React.useState(null);
    const [err, setErr] = React.useState("");
    const [drafts, setDrafts] = React.useState(null); // { night: {...}, scan: {...} }
    const [dirty, setDirty] = React.useState({});
    const [msg, setMsg] = React.useState("");
    const [busy, setBusy] = React.useState(false);
    const [all, setAll] = React.useState([]);
    const [pick, setPick] = React.useState("");
    const fromInfo = (d, which) => {
      const c = d[JOB_TABS[which].chosen];
      return { order: c.order.map((i) => ({ ...i })), time: d.time, tz: d.tz, base: (d.saved_at || {})[which] || "" };
    };
    // keep: keep the lists with unsaved changes (the rest show what's saved now)
    const dirtyRef = React.useRef({});
    dirtyRef.current = dirty;
    const load = React.useCallback((keep) => ask({ mode: "nightly_info" }).then((d) => {
      setInfo(d);
      setDrafts((cur) => {
        const next = { ...(cur || {}) };
        ["night", "scan"].forEach((w) => { if (!keep || !next[w] || !dirtyRef.current[w]) next[w] = fromInfo(d, w); });
        return next;
      });
      if (!keep) setDirty({});
    }).catch((e) => setErr(e.message)), []);
    // back on the page (another app, tab or device may have changed the
    // lists): show what's saved now
    React.useEffect(() => {
      const again = () => { if (document.visibilityState === "visible") load(true); };
      document.addEventListener("visibilitychange", again);
      window.addEventListener("pageshow", again);
      window.addEventListener("focus", again);
      return () => { document.removeEventListener("visibilitychange", again); window.removeEventListener("pageshow", again); window.removeEventListener("focus", again); };
    }, []);
    React.useEffect(() => {
      load(false);
      gql("{ plugins { id name enabled tasks { name description } } }").then((d) => setAll((d.plugins || []).filter((p) => p.enabled && (p.tasks || []).length))).catch(() => {});
    }, []);
    const cfg = JOB_TABS[tab];
    const last0 = info && info[cfg.last];
    const last = last0 && last0.started && Array.isArray(last0.jobs) ? last0 : null;
    // while a run is still going: refresh its status
    React.useEffect(() => {
      if (!last || last.done) return undefined;
      const t = setInterval(() => load(true), 15000);
      return () => clearInterval(t);
    }, [tab, last && last.done, last && last.started]);
    const shell = (body) => h("div", { className: "bta-setup bta-night" }, helpH2("Nightly & after-scan jobs", "automation.md", "nightly-and-after-scan-jobs"), body);
    if (err) return shell(h("div", { className: "bta-setup-banner fail" }, "Couldn't load: " + err));
    if (!info || !drafts) return shell(h("div", { className: "bta-setup-banner" }, "Loading…"));
    const draft = drafts[tab];
    const change = (fn) => {
      setDrafts((ds) => ({ ...ds, [tab]: fn({ ...ds[tab], order: ds[tab].order.slice() }) }));
      setDirty((x) => ({ ...x, [tab]: true })); setMsg("");
    };
    const itemKey = (i) => (i.stash ? "stash\u0001" + i.stash : i.plugin + "\u0001" + i.task);
    const taskKey = itemKey;
    const have = new Set(draft.order.map(itemKey));
    const stashJob = (id) => info.stash_jobs.find((j) => j.id === id) || { label: id, about: "" };
    const pluginName = (id) => ((all.find((p) => p.id === id) || {}).name) || id;
    const taskInfo = (t) => ((all.find((p) => p.id === t.plugin) || { tasks: [] }).tasks.find((x) => x.name === t.task));
    const installed = (t) => !all.length || !!taskInfo(t);
    const ownTask = (t) => t.plugin === PLUGIN_ID && (t.task === JOB_TABS.night.task || t.task === JOB_TABS.scan.task);
    async function save() {
      setBusy(true); setMsg("");
      try {
        const d = await ask({ mode: "nightly_save", data: { order: draft.order, time: draft.time, tz: draft.tz, which: tab, base: draft.base || "" } });
        setInfo(d);
        setDrafts((ds) => ({ ...ds, [tab]: fromInfo(d, tab) }));
        setDirty((x) => ({ ...x, [tab]: false })); setMsg("Saved.");
        return true;
      } catch (e) {
        setMsg("Couldn't save: " + e.message);
        if (/changed on another device/.test(e.message)) { setDirty((x) => ({ ...x, [tab]: false })); dirtyRef.current = { ...dirtyRef.current, [tab]: false }; load(true); }
        return false;
      } finally { setBusy(false); }
    }
    async function runNow() {
      if (dirty[tab] && !(await save())) return;
      setBusy(true);
      try {
        await gql("mutation ($p: ID!, $t: String!) { runPluginTask(plugin_id: $p, task_name: $t) }", { p: PLUGIN_ID, t: cfg.task });
        setMsg("Started - they're queued in Stash's task list; the results show below as they finish.");
        setTimeout(() => load(true), 4000);
      } catch (e) { setMsg("Couldn't start: " + e.message); } finally { setBusy(false); }
    }
    const blocked = tab === "scan" ? new Set(info.not_after_scan || []) : new Set();
    const stashFree = info.stash_jobs.filter((j) => !blocked.has(j.id) && !have.has("stash\u0001" + j.id));
    const move = (i, by) => change((d) => { const t = d.order; const [x] = t.splice(i, 1); t.splice(i + by, 0, x); return d; });
    const add = (item) => change((d) => ({ ...d, order: [...d.order, item] }));
    const next = info.next ? new Date(info.next) : null;
    const count = draft.order.length;
    const countOf = (w) => drafts[w].order.length;
    const anything = countOf("night") + countOf("scan") + info.waiting > 0;
    return shell(h(React.Fragment, null,
      h("p", { className: "bta-setup-sub" }, "Choose jobs - Stash's own tasks and any plugin's - to run every night, and to run when a scan you start finishes. Stash runs one job at a time, so each list runs in the order shown. ",
        h("a", { href: SETUP_PAGE, onClick: (e) => { e.preventDefault(); goTo(SETUP_PAGE); } }, "Back to AI setup")),
      h("div", { className: "bta-night-tabs", role: "tablist" },
        Object.entries(JOB_TABS).map(([w, t]) => h("button", { key: w, type: "button", role: "tab", "aria-selected": tab === w,
          className: "btn " + (tab === w ? "btn-primary" : "btn-secondary"),
          onClick: () => { setTab(w); setPick(""); setMsg(""); history.replaceState(null, "", NIGHTLY_PAGE + (w === "scan" ? "?list=scan" : "")); } },
          t.label + (countOf(w) ? ` (${countOf(w)})` : "") + (dirty[w] ? " •" : "")))),
      h("div", { className: "bta-setup-banner " + (count ? (info.runner || !anything ? "ok" : "warn") : "") },
        count ? `${count} job${count > 1 ? "s" : ""} chosen` : "Nothing chosen yet",
        h("small", null, tab === "night"
          ? (next ? `Next run: ${next.toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })} (${info.time} ${info.tz || "on Stash's computer's clock"})` : `At ${info.time} (${info.tz || "on Stash's computer's clock"})`) +
            (info.waiting ? ` · ${info.waiting} new item(s) waiting for the AI` : "")
          : "When a scan you start finishes (Stash → Tasks → Scan, or a scan button). Scans the nightly run starts don't count - its own list runs after them. Several scans close together: once, after the last.",
          anything ? (info.runner ? " · the timer is running" : " · the timer starts when you save") : "")),
      tab === "night" && h("section", { className: "bta-setup-group" },
        h("h3", null, "When"),
        h("div", { className: "bta-night-when" },
          h("label", null, h("span", { className: "bta-setup-title" }, "Time"),
            h("input", { type: "time", className: "form-control", value: draft.time, onChange: (e) => change((d) => ({ ...d, time: e.target.value })) })),
          h("label", null, h("span", { className: "bta-setup-title" }, "Time zone"),
            h("input", { type: "text", className: "form-control", value: draft.tz, placeholder: "e.g. America/New_York (empty: Stash's computer's clock)", spellCheck: false,
              onChange: (e) => change((d) => ({ ...d, tz: e.target.value })) })))),
      h("section", { className: "bta-setup-group" },
        h("h3", null, "The jobs, in the order they run"),
        h("div", { className: "bta-setup-detail" }, "Move any job up or down. Usually Scan first (so the rest see new files), then Identify and the tagging, with Generate and Optimise last. " +
          (tab === "scan" ? "Scan isn't offered here - it would start this list again. " : "") +
          "Scan, Identify, Auto Tag and Generate use the options saved on ", h("a", { href: "/settings?tab=tasks" }, "Stash's Tasks page"), "."),
        tab === "night" && info.nightly_items && h("div", { className: "bta-setup-detail" }, "\"New items: wait until night for the AI model steps\" is on: new items saved for tonight are always done, even if that task isn't in the list."),
        draft.order.length === 0 && h("div", { className: "bta-setup-detail bta-night-empty" }, "Nothing yet - add jobs below."),
        draft.order.map((it, i) => {
          const sj = it.stash && stashJob(it.stash);
          const ok = it.stash ? true : installed(it);
          return h("div", { key: itemKey(it), className: "bta-night-task" + (ok ? "" : " missing") + (it.stash ? " stash" : "") },
            h("span", { className: "bta-night-n" }, i + 1),
            h("span", { className: "bta-night-name" },
              h("span", { className: "bta-setup-title" }, it.stash ? sj.label : it.task),
              h("span", { className: "bta-setup-detail" }, it.stash ? "Stash · " + sj.about : pluginName(it.plugin) + (ok ? "" : " - not installed or turned off: skipped"))),
            h("span", { className: "bta-night-btns" },
              h("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: i === 0, onClick: () => move(i, -1) }, "↑ Up"),
              h("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: i === draft.order.length - 1, onClick: () => move(i, 1) }, "↓ Down"),
              h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => change((d) => ({ ...d, order: d.order.filter((_, k) => k !== i) })) }, "✕ Remove")));
        }),
        h("div", { className: "bta-setup-run" },
          h("select", { className: "form-control", value: pick, onChange: (e) => setPick(e.target.value), "aria-label": "Job to add" },
            h("option", { value: "" }, "Add a job - Stash's or any plugin's…"),
            stashFree.length > 0 && h("optgroup", { label: "Stash" }, stashFree.map((j) => h("option", { key: j.id, value: "stash\u0001" + j.id }, j.label))),
            all.map((p) => h("optgroup", { key: p.id, label: p.name },
              p.tasks.filter((t) => !have.has(p.id + "\u0001" + t.name) && !ownTask({ plugin: p.id, task: t.name }))
                .map((t) => h("option", { key: t.name, value: p.id + "\u0001" + t.name }, t.name))))),
          h("button", { type: "button", className: "btn btn-primary", disabled: !pick, onClick: () => {
            const [a1, a2] = pick.split("\u0001");
            add(a1 === "stash" ? { stash: a2 } : { plugin: a1, task: a2 }); setPick("");
          } }, "+ Add")),
        pick && h("div", { className: "bta-setup-detail" }, pick.startsWith("stash\u0001") ? stashJob(pick.split("\u0001")[1]).about
          : (taskInfo({ plugin: pick.split("\u0001")[0], task: pick.split("\u0001")[1] }) || {}).description || ""),
        h("div", { className: "bta-night-sug" }, h("span", { className: "bta-setup-detail" }, "Quick add: "),
          stashFree.filter((j) => ["scan", "identify", "autotag", "generate"].includes(j.id)).map((j) => h("button", { key: j.id, type: "button", className: "btn btn-secondary btn-sm",
            onClick: () => add({ stash: j.id }) }, "+ " + j.label)),
          info.suggested.filter((t) => !have.has(taskKey(t)) && installed(t) && !(tab === "scan" && t.task === "Schedules: run tonight's waiting steps for new items now"))
            .map((t) => h("button", { key: t.task, type: "button", className: "btn btn-secondary btn-sm", onClick: () => add(t) }, "+ " + t.task)))),
      h("div", { className: "bta-setup-tools bta-night-save" },
        h("button", { type: "button", className: "btn btn-primary", disabled: busy || !dirty[tab], onClick: save }, dirty[tab] ? "Save" : "✓ Saved"),
        h("button", { type: "button", className: "btn btn-secondary", disabled: busy || !count, onClick: runNow }, "▶ Run them now"),
        dirty[tab] && h("button", { type: "button", className: "btn btn-link", disabled: busy,
          onClick: () => { setDrafts((ds) => ({ ...ds, [tab]: fromInfo(info, tab) })); setDirty((x) => ({ ...x, [tab]: false })); } }, "Undo changes"),
        msg && h("span", { className: "bta-setup-detail" }, msg)),
      h("section", { className: "bta-setup-group" },
        h("h3", null, "Last run"),
        !(last && last.started && Array.isArray(last.jobs)) ? h("div", { className: "bta-setup-detail" }, "Hasn't run yet.") : h("div", null,
          h("div", { className: "bta-setup-detail" }, `Started ${jobDate(last.started).toLocaleString()}` +
            (last.done ? (last.ended ? ` · all done ${jobDate(last.ended).toLocaleString()}` : " · done") : " · still going (updates every 15 s)")),
          last.jobs.map((r, i) => {
            const [icon, st] = NIGHT_ICON[r.status] || ["?", "info"];
            return h("div", { key: i, className: "bta-setup-check " + st },
              h("span", { className: "bta-setup-icon" }, icon),
              h("div", null, h("div", { className: "bta-setup-title" }, r.label),
                h("div", { className: "bta-setup-detail" }, (r.status === "waiting" ? "Waiting - starts when the jobs before it (and what they set off) are done"
                  : r.status[0].toUpperCase() + r.status.slice(1)) + (r.note ? " - " + r.note : ""))));
          })))));
  }

  // The settings "Top bar: hide Review / Search": read at start and again when you leave Settings
  // (where they're changed), so the buttons go or come back without reloading the page.
  const navHide = { hideNavReview: false, hideNavSearch: false };
  const navListeners = new Set();
  let navAsked = 0;
  function loadNavHide() {
    navAsked = Date.now();
    gql("{ configuration { plugins } }").then((d) => {
      const cur = ((d.configuration || {}).plugins || {})[PLUGIN_ID] || {};
      const next = { hideNavReview: !!cur.hideNavReview, hideNavSearch: !!cur.hideNavSearch };
      if (next.hideNavReview !== navHide.hideNavReview || next.hideNavSearch !== navHide.hideNavSearch) {
        Object.assign(navHide, next);
        navListeners.forEach((fn) => fn());
      }
    }).catch(() => { /* keep showing them */ });
  }
  loadNavHide();
  let navWasSettings = location.pathname.startsWith("/settings");
  function useNavHidden(setting, pathname) {
    const [, tick] = React.useState(0);
    React.useEffect(() => {
      const fn = () => tick((n) => n + 1);
      navListeners.add(fn);
      return () => navListeners.delete(fn);
    }, []);
    React.useEffect(() => {
      const onSettings = pathname.startsWith("/settings");
      if (navWasSettings && !onSettings && Date.now() - navAsked > 500) loadNavHide();
      navWasSettings = onSettings;
    }, [pathname]);
    return !!navHide[setting];
  }

  // ---- Tag pictures page (/ai-tag-pictures) ---------------------------------
  // The task "Tag pictures: review the most typical (opens a page)" works out each tag's most typical picture
  // without changing anything; here you choose, tag by tag (Use this / Keep mine) or several at once, with
  // Undo. "Find again" runs the task in the background and follows it, like Stash-Box Submit's page.
  const TAG_PIC_PAGE = "/ai-tag-pictures";
  const TAG_PIC_TASK = "Tag pictures: review the most typical (opens a page)";
  const TAG_PIC_JOB = "bta-tagpic-job";
  const TAG_PIC_STEP = 60; // cards shown at a time
  const TAG_PIC_SORT_KEY = "bta-tagpic-sort";
  // how well the suggestion matches its tag (older lists only have it in the description text)
  const tpScore = (it) => (it.score != null ? it.score : Number(((it.why || "").match(/score (-?[\d.]+)/) || [])[1] || -9));
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  const TAG_PIC_SORTS = {
    uses: { label: "Most used tags first", by: (a, b) => b.uses - a.uses || byName(a, b) },
    rare: { label: "Fewest uses first", by: (a, b) => a.uses - b.uses || byName(a, b) },
    name: { label: "Name A–Z", by: byName },
    nopic: { label: "No picture yet first", by: (a, b) => (a.now ? 1 : 0) - (b.now ? 1 : 0) || b.uses - a.uses || byName(a, b) },
    match: { label: "Best match first", by: (a, b) => tpScore(b) - tpScore(a) || byName(a, b) },
    looks: { label: "Best-looking suggestion first", by: (a, b) => (b.q != null ? b.q : -9) - (a.q != null ? a.q : -9) || tpScore(b) - tpScore(a) },
  };
  // "Pick another…": every photo and scene with the tag, to choose its picture yourself
  const PICK_PAGE = 48;
  const pathOf = (link) => { try { const u = new URL(link, window.location.origin); return u.pathname + u.search; } catch (e) { return link; } };
  function TagPicPicker({ it, onUse, onClose }) {
    const [kind, setKind] = React.useState("image");
    const [counts, setCounts] = React.useState({});
    const [lists, setLists] = React.useState({ image: [], scene: [] });
    const [pages, setPages] = React.useState({ image: 0, scene: 0 });
    const [loading, setLoading] = React.useState(false);
    const [chosen, setChosen] = React.useState(null); // a picture's path
    const [saving, setSaving] = React.useState(false);
    const [err, setErr] = React.useState("");
    const sheet = React.useRef(null);
    const body = React.useRef(null);
    const back = React.useRef(null);
    const has = { value: [String(it.tag)], modifier: "INCLUDES" };
    // Closing goes through the browser's history, so the phone's Back gesture closes the window (not the page)
    const close = () => window.history.back();
    const more = (k) => {
      setLoading(true);
      const page = (pages[k] || 0) + 1;
      const q = k === "image"
        ? "query($f: ImageFilterType, $p: FindFilterType) { findImages(image_filter: $f, filter: $p) { count images { id title paths { thumbnail } } } }"
        : "query($f: SceneFilterType, $p: FindFilterType) { findScenes(scene_filter: $f, filter: $p) { count scenes { id title paths { screenshot } } } }";
      gql(q, { f: { tags: has }, p: { page, per_page: PICK_PAGE, sort: "rating", direction: "DESC" } }).then((d) => {
        const r = k === "image" ? d.findImages : d.findScenes;
        const got = (k === "image" ? r.images : r.scenes).map((x) => ({
          key: `${k}:${x.id}`, title: x.title || "",
          where: k === "image" ? `/image/${x.id}/thumbnail` : pathOf(x.paths.screenshot),
          src: pathOf(k === "image" ? x.paths.thumbnail : x.paths.screenshot) }));
        setCounts((c) => ({ ...c, [k]: r.count }));
        setLists((l) => ({ ...l, [k]: [...l[k], ...got] }));
        setPages((p) => ({ ...p, [k]: page }));
      }).catch((e) => setErr(e.message)).finally(() => setLoading(false));
    };
    React.useEffect(() => {
      // both counts first (for the tabs), then start on whichever kind the tag has
      Promise.all([
        gql("query($f: ImageFilterType) { findImages(image_filter: $f, filter: {per_page: 0}) { count } }", { f: { tags: has } }),
        gql("query($f: SceneFilterType) { findScenes(scene_filter: $f, filter: {per_page: 0}) { count } }", { f: { tags: has } }),
      ]).then(([a, b]) => {
        const c = { image: a.findImages.count, scene: b.findScenes.count };
        setCounts(c);
        const k = c.image ? "image" : "scene";
        setKind(k);
        if (c[k]) more(k);
      }).catch((e) => setErr(e.message));
      const esc = (e) => { if (e.key === "Escape") close(); };
      document.addEventListener("keydown", esc);
      window.history.pushState({ btaPicker: true }, "", window.location.href);
      const popped = () => onClose();
      window.addEventListener("popstate", popped);
      return () => { document.removeEventListener("keydown", esc); window.removeEventListener("popstate", popped); };
    }, []);
    // Swipe down to close (phones): from the top bar, or from the pictures once they're scrolled to the top.
    // Scrolling itself stays the browser's own; a drag only takes over once it's clearly downwards.
    React.useEffect(() => {
      const el = sheet.current;
      if (!el) return undefined;
      let y0 = 0, t0 = 0, dy = 0, may = false, dragging = false;
      const set = (y, animate) => {
        el.style.transition = animate ? "transform 0.22s ease-out" : "none";
        el.style.transform = y ? `translateY(${y}px)` : "";
        if (back.current) back.current.style.background = `rgba(0, 0, 0, ${0.55 * Math.max(0, 1 - y / (el.offsetHeight || 1))})`;
      };
      const start = (e) => {
        if (e.touches.length !== 1) { may = false; return; }
        y0 = e.touches[0].clientY; t0 = Date.now(); dy = 0; dragging = false;
        const onTop = e.target.closest(".bta-tp-modal-head, .bta-tp-grab, .bta-tp-modal .bta-tp-filters");
        may = !!onTop || (body.current && body.current.contains(e.target) && body.current.scrollTop <= 0);
      };
      const move = (e) => {
        if (!may) return;
        dy = e.touches[0].clientY - y0;
        if (!dragging) {
          if (dy < -4) { may = false; return; } // (scrolling up: the browser's)
          if (dy < 10) return;
          dragging = true;
        }
        e.preventDefault();
        set(Math.max(0, dy), false);
      };
      const end = () => {
        if (!dragging) return;
        dragging = false; may = false;
        const fast = dy / Math.max(1, Date.now() - t0) > 0.6;
        if (dy > el.offsetHeight * 0.25 || (fast && dy > 40)) {
          set(el.offsetHeight, true);
          setTimeout(close, 200);
        } else set(0, true);
      };
      el.addEventListener("touchstart", start, { passive: true });
      el.addEventListener("touchmove", move, { passive: false });
      el.addEventListener("touchend", end);
      el.addEventListener("touchcancel", end);
      return () => {
        el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move);
        el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", end);
      };
    }, []);
    const tab = (k) => {
      setKind(k);
      if (!pages[k] && counts[k]) more(k);
    };
    const list = lists[kind] || [];
    const save = () => {
      setSaving(true); setErr("");
      onUse(chosen).then((ok) => { if (ok) close(); else setSaving(false); })
        .catch((e) => { setErr(e.message); setSaving(false); });
    };
    return h("div", { className: "bta-tp-modal-back", ref: back, onClick: (e) => { if (e.target === e.currentTarget) close(); } },
      h("div", { className: "bta-tp-modal modal-content", ref: sheet, role: "dialog", "aria-modal": "true", "aria-label": `Pick a picture for ${it.name}` },
       h("div", { className: "modal-body bta-tp-modal-in" },
        h("div", { className: "bta-tp-grab", "aria-hidden": "true" }),
        h("div", { className: "bta-tp-modal-head" },
          h("h5", null, "Pick a picture for ", h("b", null, it.name)),
          h("button", { type: "button", className: "btn btn-sm btn-secondary", onClick: close }, "Cancel")),
        h("div", { className: "bta-tp-filters" },
          ["image", "scene"].map((k) => h("button", { key: k, type: "button", className: "btn btn-sm " + (kind === k ? "btn-primary" : "btn-secondary"),
            disabled: counts[k] === 0, onClick: () => tab(k) }, `${k === "image" ? "Photos" : "Scenes"}${counts[k] != null ? ` (${counts[k]})` : ""}`))),
        h("div", { className: "bta-tp-modal-body", ref: body },
          err ? h("div", { className: "alert alert-danger" }, err) : null,
          counts.image === 0 && counts.scene === 0 ? h("div", { className: "bta-tp-empty" }, "Nothing has this tag yet.") : null,
          h("div", { className: "bta-tp-pickgrid" }, list.map((x) => h("button", {
            key: x.key, type: "button", className: "bta-tp-tap bta-tp-pickone" + (chosen === x.where ? " is-on" : ""), title: x.title,
            "aria-pressed": chosen === x.where, onClick: () => setChosen(chosen === x.where ? null : x.where) },
            h("img", { src: x.src, alt: x.title || x.key, loading: "lazy" }),
            chosen === x.where ? h("span", { className: "bta-tp-tick", "aria-hidden": "true" }, "✓") : null))),
          list.length < (counts[kind] || 0) ? h("div", { className: "bta-tp-more" },
            h("button", { type: "button", className: "btn btn-secondary", disabled: loading, onClick: () => more(kind) },
              loading ? "Loading…" : `Show more (${counts[kind] - list.length} left)`)) : loading ? h("div", { className: "bta-tp-muted" }, "Loading…") : null),
        h("div", { className: "bta-tp-modal-foot" },
          h("span", { className: "bta-tp-muted" }, chosen ? "Tap Use this picture to save it." : "Tap a picture to choose it."),
          h("button", { type: "button", className: "btn btn-primary", disabled: !chosen || saving, onClick: save }, saving ? "Saving…" : "Use this picture")))));
  }

  function TagPicturesPage() {
    const [data, setData] = React.useState(null);
    const [err, setErr] = React.useState("");
    const [job, setJob] = React.useState(null);        // {id, progress} while Find again runs
    const [done, setDone] = React.useState({});        // tag -> {what: "used" | "kept", now, busy, error}
    const [picked, setPicked] = React.useState({});    // tag -> "use" | "keep": the picture you tapped, saved with Save choices
    const [show, setShow] = React.useState("all");     // all | auto | hand
    const [sort, setSort] = React.useState(() => { try { return localStorage.getItem(TAG_PIC_SORT_KEY) || "uses"; } catch (e) { return "uses"; } });
    const pickSort = (v) => { setSort(v); setCount(TAG_PIC_STEP); try { localStorage.setItem(TAG_PIC_SORT_KEY, v); } catch (e) { /* fine */ } };
    const [count, setCount] = React.useState(TAG_PIC_STEP);
    const [batch, setBatch] = React.useState(null);    // {done, total} while "Use selected" runs
    const load = () => {
      setErr("");
      ask({ mode: "tag_picture_list" }).then((d) => {
        setData(d);
        const was = {};
        (d.items || []).forEach((it) => { if (it.kept) was[it.tag] = { what: "kept" }; });
        setDone(was);
        setPicked({});
      }).catch((e) => setErr(e.message));
    };
    const follow = (id) => {
      setJob({ id, progress: 0 });
      try { sessionStorage.setItem(TAG_PIC_JOB, id); } catch (e) { /* fine */ }
      const tick = () => gql("query($i: FindJobInput!) { findJob(input: $i) { status progress error } }", { i: { id } }).then((d) => {
        const j = d.findJob;
        if (j && !["FINISHED", "FAILED", "CANCELLED"].includes(j.status)) { setJob({ id, progress: j.progress || 0 }); setTimeout(tick, 2000); return; }
        try { sessionStorage.removeItem(TAG_PIC_JOB); } catch (e) { /* fine */ }
        setJob(null);
        if (j && j.status !== "FINISHED") { setErr(j.error || `Find again ${j.status.toLowerCase()}`); return; }
        load();
      }).catch((e) => { setJob(null); setErr(e.message); });
      tick();
    };
    const findAgain = () => {
      setErr("");
      gql("mutation($p: ID!, $t: String!) { runPluginTask(plugin_id: $p, task_name: $t) }", { p: PLUGIN_ID, t: TAG_PIC_TASK })
        .then((d) => follow(d.runPluginTask)).catch((e) => setErr(e.message));
    };
    React.useEffect(() => {
      load();
      let id = null;
      try { id = sessionStorage.getItem(TAG_PIC_JOB); } catch (e) { /* fine */ }
      if (id) follow(id); // (one still running from before a reload)
    }, []);
    const mark = (tag, v) => setDone((s) => ({ ...s, [tag]: { ...(s[tag] || {}), ...v } }));
    const [picking, setPicking] = React.useState(null); // the card whose "Pick another…" is open
    const use = async (it, where) => {
      mark(it.tag, { busy: true, error: "" });
      try {
        const r = await ask({ mode: "tag_picture_use", tag: it.tag, where: where || it.where });
        mark(it.tag, { busy: false, what: "used", now: r.now, own: where || null });
        return true;
      } catch (e) {
        mark(it.tag, { busy: false, error: e.message });
        return e.message || "Couldn't use that picture"; // (the reason, for the picker)
      }
    };
    const keep = async (it, yes) => {
      mark(it.tag, { busy: true, error: "" });
      try {
        await ask({ mode: "tag_picture_keep", tag: it.tag, hash: it.hash, keep: yes });
        mark(it.tag, { busy: false, what: yes ? "kept" : null });
      } catch (e) { mark(it.tag, { busy: false, error: e.message }); }
    };
    const undo = async (it) => {
      const st = done[it.tag] || {};
      if (st.what === "kept") return keep(it, false);
      mark(it.tag, { busy: true, error: "" });
      try {
        await ask({ mode: "tag_picture_undo", tag: it.tag });
        mark(it.tag, { busy: false, what: null, now: undefined });
      } catch (e) { mark(it.tag, { busy: false, error: e.message }); }
    };
    const items = data ? data.items || [] : [];
    const open = (it) => !(done[it.tag] || {}).what && !it.taken;
    const shown = items.filter((it) => (show === "all" || (show === "hand") === !!it.hand)).sort(TAG_PIC_SORTS[sort] ? TAG_PIC_SORTS[sort].by : TAG_PIC_SORTS.uses.by);
    const visible = shown.slice(0, count);
    const left = items.filter(open).length;
    const handCount = items.filter((it) => it.hand).length;
    const chosen = items.filter((it) => picked[it.tag] && open(it));
    const saveChoices = async () => {
      setBatch({ done: 0, total: chosen.length });
      for (const it of chosen) {
        if (picked[it.tag] === "use") await use(it); else await keep(it, true);
        setBatch((b) => (b ? { ...b, done: b.done + 1 } : b));
      }
      setBatch(null);
      setPicked({});
    };
    // tapping a picture chooses it (tap it again to clear); Save choices applies them all
    const choose = (tag, which) => setPicked((p) => {
      const n = { ...p };
      if (n[tag] === which) delete n[tag]; else n[tag] = which;
      return n;
    });
    const pickAll = (on) => setPicked(on ? Object.fromEntries(shown.filter(open).map((it) => [it.tag, "use"])) : {});
    const pic = (src, label, empty, opts = {}) => {
      const inner = h(React.Fragment, null,
        src ? h("img", { src, alt: label, loading: "lazy" }) : h("div", { className: "bta-tp-none" }, empty),
        opts.on ? h("span", { className: "bta-tp-tick", "aria-hidden": "true" }, "✓") : null);
      return h("figure", { className: "bta-tp-fig" + (opts.on ? " is-on" : "") },
        opts.onTap
          ? h("button", { type: "button", className: "bta-tp-tap", onClick: opts.onTap, disabled: opts.disabled, "aria-pressed": !!opts.on,
            "aria-label": `${opts.on ? "Chosen" : "Choose"}: ${label}` }, inner)
          : h("div", { className: "bta-tp-tap" }, inner),
        h("figcaption", null, label));
    };
    const card = (it) => {
      const st = done[it.tag] || {};
      const now = st.what === "used" ? st.now : it.now;
      const can = open(it) && !batch && !st.busy;
      const my = open(it) ? picked[it.tag] : null;
      return h("div", { key: it.tag, className: "bta-tp-card" + (st.what ? " is-done" : "") },
        h("div", { className: "bta-tp-head" },
          h("a", { href: `/tags/${it.tag}`, onClick: (e) => { e.preventDefault(); goTo(`/tags/${it.tag}`); }, className: "bta-tp-name" }, it.name),
          h("span", { className: "bta-tp-muted" }, ` · ${it.uses} use${it.uses === 1 ? "" : "s"}`),
          it.hand ? h("span", { className: "bta-tp-badge", title: "You set this tag's picture yourself (in Stash or the Use a frame window)" }, "Set by you") : null),
        h("div", { className: "bta-tp-pics" },
          st.what === "used"
            ? pic(st.own || it.where, st.own ? "Current picture (the one you picked)" : "Current picture (the most typical one)", "", { on: true })
            : pic(now, "Current picture", "No picture yet", { on: my === "keep" || st.what === "kept", onTap: can ? () => choose(it.tag, "keep") : null }),
          st.what === "used" ? null : pic(it.where, "Most typical", "", { on: my === "use", onTap: can ? () => choose(it.tag, "use") : null })),
        h("div", { className: "bta-tp-actions" },
          it.taken && !st.what ? h(React.Fragment, null,
              h("span", { className: "bta-tp-muted" }, "Another tag has this picture now."),
              h("button", { type: "button", className: "btn btn-sm btn-secondary", disabled: !!batch, onClick: () => setPicking(it) }, "Pick another…"))
            : st.what ? h(React.Fragment, null,
              h("span", { className: "bta-tp-status" }, st.what === "used" ? (st.own ? "✓ Changed to your pick" : "✓ Changed to the most typical") : "✓ Kept the current picture"),
              h("button", { type: "button", className: "btn btn-sm btn-secondary", disabled: st.busy || !!batch, onClick: () => undo(it) }, st.busy ? "…" : "Undo"))
            : h(React.Fragment, null,
              h("button", { type: "button", className: "btn btn-sm btn-secondary", disabled: st.busy || !!batch, onClick: () => keep(it, true) }, "Keep current"),
              h("button", { type: "button", className: "btn btn-sm btn-primary", disabled: st.busy || !!batch, onClick: () => use(it) }, st.busy ? "Saving…" : "Use most typical"),
              h("button", { type: "button", className: "btn btn-sm btn-link bta-tp-own", disabled: st.busy || !!batch, onClick: () => setPicking(it) }, "Pick another…"))),
        st.error ? h("div", { className: "bta-tp-error" }, st.error) : null);
    };
    const filterBtn = (k, label) => h("button", { type: "button", className: "btn btn-sm " + (show === k ? "btn-primary" : "btn-secondary"),
      onClick: () => { setShow(k); setCount(TAG_PIC_STEP); } }, label);
    return h("div", { className: "bta-tp-page" },
      h("div", { className: "bta-tp-top" },
        helpH2("Tag pictures", "titles-studios-pictures.md", "pictures"),
        h("button", { type: "button", className: "btn btn-sm btn-secondary", disabled: !!job || !!batch, onClick: findAgain,
          title: "Works out every tag's most typical picture again (in the background; changes nothing)" },
          job ? `Finding… ${Math.round((job.progress || 0) * 100)}%` : data && data.at ? "Find again" : "Find the most typical pictures")),
      job ? h("div", { className: "bta-tp-job" },
        h("div", { className: "bta-setup-bar" }, h("div", { style: { width: `${Math.max(3, Math.round((job.progress || 0) * 100))}%`, height: "100%", background: "var(--primary, #3d8bfd)" } })),
        h("span", { className: "bta-tp-muted" }, "Running in the background - you can leave this page; it's also under Settings → Tasks.")) : null,
      h("p", { className: "bta-tp-muted" },
        "Each tag's current picture next to its most typical one (the photo or scene that looks most like the rest of that tag, never one another tag has). ",
        "Tap the picture you want on each card, then Save choices - or use the buttons to save one at a time. Nothing changes until you save. ",
        data && data.at ? `Found ${new Date(data.at * 1000).toLocaleString()} · ${left} to choose from` + (data.typical ? ` · ${data.typical} of ${data.tags} tags have a typical look` : "") : ""),
      err ? h("div", { className: "alert alert-danger" }, err, " ", h("button", { type: "button", className: "btn btn-sm btn-light", onClick: load }, "Try again")) : null,
      !data && !err ? h("div", { className: "bta-tp-muted" }, "Loading…") : null,
      data && !data.at && !job ? h("div", { className: "bta-tp-empty" }, "Nothing found yet. Press ", h("b", null, "Find the most typical pictures"),
        " - it needs the look-alike scan (\"Tags: scan scenes and images for look-alikes\").") : null,
      data && data.at && !items.length ? h("div", { className: "bta-tp-empty" }, "Every tag already has its most typical picture (or one you kept). 🎉") : null,
      items.length ? h("div", { className: "bta-tp-bar" },
        h("label", { className: "bta-tp-sort" }, h("span", null, "Sort"),
          h("select", { className: "form-control form-control-sm", value: sort, onChange: (e) => pickSort(e.target.value) },
            Object.entries(TAG_PIC_SORTS).filter(([k]) => k !== "nopic" || sort === k || items.some((it) => !it.now))
              .map(([k, v]) => h("option", { key: k, value: k }, v.label)))),
        h("div", { className: "bta-tp-filters" }, filterBtn("all", `All (${items.length})`),
          handCount ? filterBtn("hand", `Set by you (${handCount})`) : null,
          handCount ? filterBtn("auto", `Picked by the plugin (${items.length - handCount})`) : null),
        h("div", { className: "bta-tp-batch" },
          h("button", { type: "button", className: "btn btn-sm btn-secondary", disabled: !!batch, onClick: () => pickAll(true),
            title: "Choose the most typical picture on every card shown" }, "Choose all most typical"),
          h("button", { type: "button", className: "btn btn-sm btn-secondary", disabled: !!batch || !Object.keys(picked).length, onClick: () => pickAll(false) }, "Clear choices"),
          h("button", { type: "button", className: "btn btn-sm btn-primary", disabled: !!batch || !chosen.length, onClick: saveChoices },
            batch ? `Saving ${batch.done} of ${batch.total}…` : `Save choices (${chosen.length})`))) : null,
      h("div", { className: "bta-tp-grid" }, visible.map(card)),
      picking ? h(TagPicPicker, { it: picking, onClose: () => setPicking(null),
        onUse: (where) => use(picking, where).then((ok) => {
          if (ok !== true) throw new Error(ok);
          setPicked((p) => { const n = { ...p }; delete n[picking.tag]; return n; });
          return true;
        }) }) : null,
      chosen.length || batch ? h("button", { type: "button", className: "btn btn-primary bta-tp-float", disabled: !!batch, onClick: saveChoices },
        batch ? `Saving ${batch.done} of ${batch.total}…` : `Save choices (${chosen.length})`) : null,
      shown.length > count ? h("div", { className: "bta-tp-more" },
        h("button", { type: "button", className: "btn btn-secondary", onClick: () => setCount((n) => n + TAG_PIC_STEP) }, `Show more (${shown.length - count} left)`)) : null);
  }

  // links to it: under its task in Settings → Tasks, and a button on the Tags page
  function tagPicturesLinks() {
    if (/^\/tags\/?$/.test(location.pathname) && !document.querySelector(".bta-tp-tags-btn")) {
      const bar = document.querySelector(".filtered-list-toolbar, .list-filter-toolbar, .filter-container");
      if (bar) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "btn btn-secondary btn-sm bta-tp-tags-btn"; b.textContent = "Review tag pictures";
        b.addEventListener("click", () => goTo(TAG_PIC_PAGE));
        bar.appendChild(b);
      }
    }
    if (location.pathname.startsWith("/settings") && !document.querySelector(".bta-tp-task-link")) {
      const head = [...document.querySelectorAll(".setting h3")].find((e) => (e.textContent || "").trim() === TAG_PIC_TASK);
      const row = head && head.closest(".setting");
      if (row) {
        const a = document.createElement("a");
        a.href = TAG_PIC_PAGE; a.className = "bta-tp-task-link"; a.textContent = "→ Open the Tag pictures page";
        a.addEventListener("click", (e) => { e.preventDefault(); goTo(TAG_PIC_PAGE); });
        row.after(a);
      }
    }
  }
  new MutationObserver(tagPicturesLinks).observe(document.body, { childList: true, subtree: true });
  tagPicturesLinks();

  if (api.register && api.register.route) {
    api.register.route(SEARCH_PAGE, AISearch);
    api.register.route(TAG_PIC_PAGE, TagPicturesPage);
    api.register.route(SETUP_PAGE, SetupPage);
    api.register.route(NIGHTLY_PAGE, NightlyPage);
    api.register.route(HEALTH_PAGE, HealthPage);
    api.register.route(TAG_FIND_PAGE, TagFindPage);
    api.register.route(RULE_PAGE, HealthReviewPage);
    api.register.route(REVIEW_PATH, FaceReview);
    api.register.route(REVIEW_PAGE, FaceReview);
    // "Review" and "Search" in Stash's menu, made from Stash's own pieces (react-bootstrap's Nav.Link, its
    // Icon component, FontAwesome icons) so they're the same markup as its own items: themes and UI
    // plugins style them like the rest (colours, light / dark, sizes), and Modern UI's More panel
    // picks them up. The highlight follows the page you're on.
    const RR = api.libraries && api.libraries.ReactRouterDOM;
    const BS = api.libraries && api.libraries.Bootstrap;
    const FA = (api.libraries && api.libraries.FontAwesomeSolid) || {};
    const NativeIcon = api.components && api.components.Icon;
    const native = !!(RR && RR.Link && RR.useLocation && BS && BS.Nav && NativeIcon && FA.faListCheck);
    function NavItem({ to, also, icon, label, title, setting, need }) {
      const loc = RR.useLocation();
      const hidden = useNavHidden(setting, loc.pathname);
      const caps = useCaps(); // (Search shows once the check says it can work - it finishes after the bar is drawn)
      if (hidden || (need && !can(need, caps))) return null;
      const active = [to, ...(also || [])].includes(loc.pathname);
      return h(BS.Nav.Link, { as: "div", eventKey: to, className: "col-4 col-sm-3 col-md-2 col-lg-auto" },
        h(RR.Link, { to, title,
          className: "minimal p-4 p-xl-2 d-flex d-xl-inline-block flex-column justify-content-between align-items-center btn btn-primary" + (active ? " active" : "") },
          h(NativeIcon, { icon, className: "nav-menu-icon d-block d-xl-inline mb-2 mb-xl-0" }),
          h("span", null, label)));
    }
    // a "Review" item in Stash's menu (Modern UI's More panel picks it up)
    const Link = api.libraries && api.libraries.ReactRouterDOM && api.libraries.ReactRouterDOM.Link;
    api.patch.after("MainNavBar.MenuItems", function (...args) {
      const result = args[args.length - 1];
      if (!result || !result.props || !Link) return result;
      if (native) {
        const items = [h(NavItem, { key: "bta-face-review", to: REVIEW_PAGE, also: [REVIEW_PATH], icon: FA.faListCheck, label: "Review",
          title: "Strong face matches and confident tags, one at a time", setting: "hideNavReview" })];
        items.push(h(NavItem, { key: "bta-ai-search", to: SEARCH_PAGE, icon: FA.faMagnifyingGlass, label: "Search",
          title: "Find photos, scenes and markers by describing them", setting: "hideNavSearch", need: "search" }));
        return React.cloneElement(result, {}, ...React.Children.toArray(result.props.children), ...items);
      }
      // (an older Stash without those pieces: the hand-made version)
      const item = h("div", { className: "nav-link", key: "bta-face-review" },
        h(Link, {
          to: REVIEW_PAGE,
          className: "minimal p-4 p-xl-2 d-flex d-xl-inline-block flex-column justify-content-between align-items-center btn btn-primary" +
            ([REVIEW_PATH, REVIEW_PAGE].includes(window.location.pathname) ? " active" : ""),
          title: "Strong face matches and confident tags, one at a time",
        },
          h("span", { dangerouslySetInnerHTML: { __html: FACE_ICON }, style: { display: "contents" } }),
          h("span", null, "Review")));
      const search = h("div", { className: "nav-link", key: "bta-ai-search" },
        h(Link, {
          to: SEARCH_PAGE,
          className: "minimal p-4 p-xl-2 d-flex d-xl-inline-block flex-column justify-content-between align-items-center btn btn-primary" +
            (window.location.pathname === SEARCH_PAGE ? " active" : ""),
          title: "Find photos, scenes and markers by describing them",
        },
          h("span", { dangerouslySetInnerHTML: { __html: SEARCH_ICON }, style: { display: "contents" } }),
          h("span", null, "Search")));
      return React.cloneElement(result, {}, ...React.Children.toArray(result.props.children),
        ...(navHide.hideNavReview ? [] : [item]), ...(can("search") && !navHide.hideNavSearch ? [search] : []));
    });
  }

  api.patch.before("FilteredTagList", function (...args) {
    const props = args[0] || {};
    const op = {
      text: "Most typical picture (AI)",
      isDisplayed: (result, filter, selectedIds) => !!selectedIds && selectedIds.size > 0 && can("looks"),
      onClick: (result, filter, selectedIds) => {
        typical.request = [...(selectedIds || [])].map(String);
        typical.listeners.forEach((fn) => fn());
      },
    };
    return [Object.assign({}, props, { extraOperations: [...(props.extraOperations || []), op] }), ...args.slice(1)];
  });

  api.patch.after("FilteredTagList", function (...args) {
    const result = args[args.length - 1];
    return h(React.Fragment, null, result, h(TypicalHost));
  });

  // ---- Scene page → Markers: "AI markers" ----------------------------------
  // Where the scene shifts (from the Auto Seek plugin's model), each with a
  // picture, as markers named by their time, under the tag from the setting
  // "Markers: tag for AI markers" (Scene Shift unless changed; made when first
  // needed). Each runs until the next. Nothing is added without a tap.
  async function aiMarkerTagName() {
    try {
      const d = await gql("{ configuration { plugins } }");
      const v = (((d.configuration.plugins || {})[PLUGIN_ID] || {}).aiMarkerTag || "").trim();
      if (v) return v;
    } catch (e) { /* the default */ }
    return "Scene Shift";
  }
  function AiMarkers({ sceneId }) {
    const [st, setSt] = React.useState({ state: "idle" });
    const [have, setHave] = React.useState([]); // the scene's markers: [{seconds, tag}]
    const [busy, setBusy] = React.useState({});
    const addingRef = React.useRef(false);
    const [tagName, setTagName] = React.useState("Scene Shift");
    const [showAll, setShowAll] = React.useState(false); // the cards again after all were added
    React.useEffect(() => { aiMarkerTagName().then(setTagName); }, []);
    const loadHave = () => gql("query($id: ID!) { findScene(id: $id) { scene_markers { seconds } } }", { id: sceneId })
      .then((d) => setHave(((d.findScene || {}).scene_markers || []).map((m) => ({ seconds: m.seconds }))))
      .catch(() => {});
    React.useEffect(() => { setSt({ state: "idle" }); loadHave(); }, [sceneId]);
    async function look(fresh) {
      setShowAll(false);
      setSt({ state: "loading" });
      try {
        const out = await ask({ mode: "video_markers", id: sceneId, fresh: !!fresh });
        setSt({ state: "done", ...out });
      } catch (e) {
        setSt({ state: "error", message: e.message });
      }
    }
    const added = (m) => have.some((x) => Math.abs(x.seconds - m.start) < 2 * (st.step || 8));
    function play(t) {
      const v = document.querySelector(".video-js video, video");
      if (!v) return;
      // (before the video has loaded, a jump is lost: wait for it)
      const seek = () => { v.currentTime = t; };
      if (v.readyState >= 1) seek(); else v.addEventListener("loadedmetadata", seek, { once: true });
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
    }
    async function refreshStash() {
      try {
        const c = api.utils.StashService.getClient();
        await c.refetchQueries({ include: "active" });
      } catch (e) { /* the list shows them after a reload */ }
    }
    async function add(list) {
      // (one add at a time: a second tap while markers are being made is
      // ignored - the busy mark below only shows after the next redraw)
      if (addingRef.current) return;
      addingRef.current = true;
      const todo = list.filter((m) => !added(m));
      setBusy((b) => ({ ...b, ...Object.fromEntries(todo.map((m) => [m.start, true])) }));
      try {
        // named "time - scene title", tagged Scene Shift (or the setting's
        // tag), each with the picture shown on its card
        await ask({ mode: "add_markers", scene: sceneId, markers: todo.map((m) => ({ start: m.start, end: m.end, picture: m.picture })) });
      } catch (e) {
        setSt((s) => ({ ...s, addError: e.message }));
      }
      await loadHave();
      setBusy({});
      addingRef.current = false;
      refreshStash();
    }
    if (st.state === "idle") {
      return h("div", { className: "bta-markers" },
        h("button", { type: "button", className: "btn btn-secondary bta-markers-go", onClick: () => look(false) }, "✨ AI markers"),
        h("span", { className: "bta-markers-note" }, "Finds where the scene shifts and shows a picture of each; you choose which to add."));
    }
    if (st.state === "loading") {
      return h("div", { className: "bta-markers" },
        h("div", { className: "bta-markers-note" }, "Looking through the scene… a frame every few seconds, so a long scene can take a minute."));
    }
    if (st.state === "error") {
      return h("div", { className: "bta-markers" },
        h("div", { className: "bta-markers-error" }, "Couldn't look at it: " + st.message),
        h("button", { type: "button", className: "btn btn-secondary", onClick: () => look(false) }, "Try again"));
    }
    const ms = st.markers || [];
    const left = ms.filter((m) => !added(m));
    const adding = Object.keys(busy).length > 0;
    // all added (Add all, or one by one): the cards are put away
    if (ms.length && !left.length && !showAll) {
      return h("div", { className: "bta-markers" },
        h("div", { className: "bta-markers-head" },
          h("span", { className: "bta-markers-done" }, `✓ All ${ms.length} AI markers added`),
          h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setShowAll(true) }, "Show them"),
          h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => look(true) }, "↻ Look again")));
    }
    return h("div", { className: "bta-markers" },
      h("div", { className: "bta-markers-head" },
        h("b", null, ms.length ? `AI markers (${ms.length})` : "No shifts found"),
        showAll && !left.length && h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setShowAll(false) }, "Hide them"),
        left.length > 1 && h("button", { type: "button", className: "btn btn-primary btn-sm", disabled: adding, onClick: () => add(left) },
          adding ? "Adding…" : `+ Add all ${left.length}`),
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => look(true) }, "↻ Look again")),
      h("div", { className: "bta-markers-note" },
        `Looked at ${st.looked} frames (one every ${Math.round(st.step)} s). A marker where the action starts and at each big shift, ` +
        `running until the next. Each is named by its time and the scene's title, and tagged "${tagName}". Tap a picture to watch from there.`),
      st.addError && h("div", { className: "bta-markers-error" }, st.addError),
      h("div", { className: "bta-markers-grid" },
        ms.map((m) => h("div", { key: m.start, className: "bta-markers-card" },
          h("button", { type: "button", className: "bta-markers-pic", title: "Watch from here", onClick: () => play(m.start) },
            m.picture ? h("img", { src: "data:image/jpeg;base64," + m.picture, alt: "" }) : h("span", null, "▶"),
            h("span", { className: "bta-markers-at" }, "▶ " + clock(m.start))),
          h("div", { className: "bta-markers-line" },
            h("span", { className: "bta-markers-span" }, `${clock(m.start)} – ${clock(m.end)}`),
            added(m) ? h("span", { className: "bta-markers-done" }, "✓ Added")
              : h("button", { type: "button", className: "btn btn-primary btn-sm", disabled: adding, onClick: () => add([m]) },
                busy[m.start] ? "Adding…" : "+ Add"))))));
  }


  // ---- Scene page → Markers → Create Marker: a quicker way ---------------
  // Start = where the video is, end = one tap on a suggestion (the next
  // marker, the next big changes the AI saw, +1 min, the end), the name filled
  // in, and the marker it falls inside ends where it starts. Stash's own form
  // is a tap away.
  const parseClock = (txt) => {
    const parts = String(txt || "").trim().split(":").map((x) => Number(x));
    if (!parts.length || parts.some((x) => !Number.isFinite(x) || x < 0)) return null;
    return parts.reduce((a, x) => a * 60 + x, 0);
  };
  const playerVideo = () => document.querySelector(".scene-player-container video, .video-js video");
  let quickBypass = false; // (to open Stash's own form)

  function QuickMarker({ sceneId }) {
    const [open, setOpen] = React.useState(false);
    const [start, setStart] = React.useState(0);
    const [startTxt, setStartTxt] = React.useState("0:00");
    const [end, setEnd] = React.useState(null);
    const [endTxt, setEndTxt] = React.useState("");
    const [name, setName] = React.useState("");
    const [named, setNamed] = React.useState(false); // you typed a name: keep it
    const [trim, setTrim] = React.useState(true);
    const [info, setInfo] = React.useState(null);
    const [busy, setBusy] = React.useState(false);
    const [done, setDone] = React.useState(null); // {undo, start, end}
    const [err, setErr] = React.useState("");
    React.useEffect(() => {
      const go = () => {
        const v = playerVideo();
        const t = Math.max(0, Math.round(v ? v.currentTime : 0));
        if (v && !v.paused) v.pause();
        setStart(t); setStartTxt(clock(t)); setEnd(null); setEndTxt(""); setNamed(false); setTrim(true);
        setDone(null); setErr(""); setOpen(true);
      };
      window.addEventListener("bta-quick-marker", go);
      return () => window.removeEventListener("bta-quick-marker", go);
    }, []);
    React.useEffect(() => { setOpen(false); }, [sceneId]);
    // suggestions for this start
    React.useEffect(() => {
      if (!open) return undefined;
      let live = true;
      const t = setTimeout(() => {
        ask({ mode: "marker_suggest", scene: sceneId, start }).then((out) => {
          if (!live) return;
          setInfo(out);
          if (!named) setName(out.name);
          setEnd((cur) => {
            if (cur != null && cur > start) return cur;
            const e = out.next ? out.next.seconds : (out.changes[0] ? out.changes[0].at : Math.min(out.duration, start + 60));
            setEndTxt(clock(e));
            return e;
          });
        }).catch((e) => live && setErr(e.message));
      }, 250);
      return () => { live = false; clearTimeout(t); };
    }, [open, start]);
    if (!open && !done) return null;
    const setS = (t) => {
      t = Math.max(0, Math.min(Math.round(t), Math.floor((info && info.duration) || t)));
      setStart(t); setStartTxt(clock(t));
      const v = playerVideo();
      if (v) v.currentTime = t;
    };
    const pickEnd = (t) => { setEnd(t); setEndTxt(clock(t)); };
    async function save() {
      setBusy(true); setErr("");
      try {
        const undo = await ask({ mode: "marker_add_manual", scene: sceneId, start, end, title: name, trim_prev: !!(trim && info && info.prev) });
        setDone({ undo, start, end }); setOpen(false);
        try { await api.utils.StashService.getClient().refetchQueries({ include: "active" }); } catch (e) { /* shows after a reload */ }
      } catch (e) {
        setErr(e.message);
      }
      setBusy(false);
    }
    async function undo() {
      setBusy(true);
      try {
        await ask({ mode: "marker_add_undo", undo: done.undo });
        setDone(null);
        try { await api.utils.StashService.getClient().refetchQueries({ include: "active" }); } catch (e) { /* fine */ }
      } catch (e) { setErr(e.message); }
      setBusy(false);
    }
    if (done) {
      return h("div", { className: "bta-quick" },
        h("div", { className: "bta-quick-row" },
          h("span", { className: "bta-markers-done" }, `✓ Marker added at ${clock(done.start)}` + (done.end != null ? `–${clock(done.end)}` : "")),
          h("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: busy, onClick: undo }, "↶ Undo"),
          h("button", { type: "button", className: "btn btn-link btn-sm", onClick: () => setDone(null) }, "Close")),
        err && h("div", { className: "bta-markers-error" }, err));
    }
    const chips = [];
    if (info) {
      if (info.next) chips.push({ t: info.next.seconds, label: `Next marker ${clock(info.next.seconds)}` });
      info.changes.forEach((c) => chips.push({ t: c.at, label: `Change at ${clock(c.at)}`, hint: c.strength >= 1 ? "big change" : "smaller change" }));
      if (start + 60 < info.duration) chips.push({ t: start + 60, label: "+1 min" });
      chips.push({ t: Math.floor(info.duration), label: `End of scene ${clock(info.duration)}` });
    }
    return h("div", { className: "bta-quick" },
      h("div", { className: "bta-quick-head" },
        h("b", null, "New marker"),
        h("button", { type: "button", className: "btn btn-link btn-sm", onClick: () => {
          setOpen(false); quickBypass = true;
          const b = document.querySelector(".scene-markers-panel > button.btn-primary");
          if (b) b.click();
          quickBypass = false;
        } }, "Use Stash's form instead")),
      h("label", { className: "bta-quick-label" }, "Start"),
      h("div", { className: "bta-quick-row" },
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setS(start - 5) }, "−5s"),
        h("input", { className: "form-control bta-quick-time", value: startTxt, inputMode: "numeric",
          onChange: (e) => { setStartTxt(e.target.value); const t = parseClock(e.target.value); if (t != null) setStart(Math.round(t)); } }),
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setS(start + 5) }, "+5s"),
        h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => { const v = playerVideo(); if (v) setS(v.currentTime); } }, "Use the video's time")),
      h("label", { className: "bta-quick-label" }, "End"),
      h("div", { className: "bta-quick-row" },
        chips.map((c) => h("button", { key: c.label, type: "button", title: c.hint || "",
          className: "btn btn-sm " + (end === c.t ? "btn-primary" : "btn-secondary"), onClick: () => pickEnd(c.t) }, c.label)),
        h("input", { className: "form-control bta-quick-time", value: endTxt, placeholder: "m:ss",
          onChange: (e) => { setEndTxt(e.target.value); const t = parseClock(e.target.value); setEnd(t == null ? null : Math.round(t)); } })),
      h("label", { className: "bta-quick-label" }, "Name"),
      h("input", { className: "form-control bta-quick-name", value: name, onChange: (e) => { setName(e.target.value); setNamed(true); } }),
      info && info.prev && h("label", { className: "bta-quick-check" },
        h("input", { type: "checkbox", checked: trim, onChange: (e) => setTrim(e.target.checked) }),
        h("span", null, " End \"", h("span", { className: "bta-quick-prev" }, info.prev.title),
          `" at ${clock(start)}` + (info.prev.end != null ? ` (it runs to ${clock(info.prev.end)} now)` : ""))),
      info && h("div", { className: "bta-markers-note" }, `Tagged ${info.tag}, with a picture from ${clock(start)}.`),
      err && h("div", { className: "bta-markers-error" }, err),
      h("div", { className: "bta-quick-row" },
        h("button", { type: "button", className: "btn btn-primary", disabled: busy || (end != null && end <= start),
          onClick: save }, busy ? "Adding…" : "Add marker"),
        h("button", { type: "button", className: "btn btn-secondary", onClick: () => setOpen(false) }, "Cancel"),
        end != null && end <= start && h("span", { className: "bta-markers-error" }, "The end has to be after the start")));
  }

  // Create Marker opens the quick panel (unless you asked for Stash's form)
  document.addEventListener("click", (e) => {
    if (quickBypass) return;
    const b = e.target instanceof Element && e.target.closest(".scene-markers-panel > button.btn-primary");
    if (!b || !/Create Marker/i.test(b.textContent || "")) return;
    if (!document.querySelector(".bta-quick-host")) return;
    e.preventDefault();
    e.stopPropagation();
    window.dispatchEvent(new Event("bta-quick-marker"));
  }, true);


  // ---- Gallery page → Chapters → Suggest chapters ---------------------------
  // Where the gallery changes (folder, file names, look, performers, studio,
  // tags, date), with a title for each from what that part has; you choose
  // which to add.
  // A chapter's images: the chapter is a run of images (it lasts until the
  // next one starts), so ticking one before or after it grows it, and
  // unticking one trims it from that end (images after go to the next chapter)
  function ChapterPicker({ list, k, imgs, onDone, onClose }) {
    const n = imgs.length;
    const c = list[k];
    const end0 = list[k + 1] ? list[k + 1].index - 1 : n;
    const minStart = k > 0 ? list[k - 1].index + 1 : 1;
    const maxEnd = list[k + 1] ? (list[k + 2] ? list[k + 2].index - 2 : n - 1) : n;
    const [s, setS] = React.useState(c.index);
    const [e, setE] = React.useState(end0);
    const lo = Math.max(minStart, c.index - 8), hi = Math.min(maxEnd, end0 + 8);
    const last = !list[k + 1]; // (the last chapter runs to the end of the gallery)
    function tap(p) {
      if (p < s) setS(p);
      else if (p > e) { if (!last) setE(p); }
      else if (p - s <= e - p || last) { if (p + 1 <= e) setS(p + 1); }
      else if (p - 1 >= s) setE(p - 1);
    }
    const pages = [];
    for (let p = lo; p <= hi; p++) pages.push(p);
    return h("div", { className: "bta-chpick-back", onClick: onClose },
      h("div", { className: "bta-chpick-frame modal-content", onClick: (ev) => ev.stopPropagation() }, h("div", { className: "bta-chpick modal-body" },
        h("div", { className: "bta-chpick-head" },
          h("b", null, c.title || "Chapter"),
          h("span", { className: "bta-chpick-count" }, ` · images ${s}–${e} (${e - s + 1})`),
          h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => { setS(lo); if (!last) setE(hi); } }, "Select all"),
          h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => onDone(null) }, "✕ Not a chapter"),
          h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => { setS(c.index); setE(end0); } }, "Reset"),
          h("button", { type: "button", className: "btn btn-primary btn-sm", onClick: () => onDone({ start: s, end: e }) }, "Done")),
        h("div", { className: "bta-markers-note" },
          "Tap an image before or after the chapter to add it; tap one inside to trim the chapter from that end" +
          (last ? " (it's the last chapter: it runs to the end)." : " (the rest go to the next chapter).") +
          " Not a chapter: its images join the chapter before."),
        h("div", { className: "bta-chpick-grid" },
          pages.map((p) => h("button", { key: p, type: "button", className: "bta-chpick-tile" + (p >= s && p <= e ? " on" : ""), onClick: () => tap(p) },
            h("img", { src: `/image/${imgs[p - 1]}/thumbnail`, alt: "", loading: "lazy" }),
            h("span", { className: "bta-chpick-num" }, p),
            p >= s && p <= e && h("span", { className: "bta-chpick-tick" }, "✓")))))));
  }

  // ---- Gallery page → Chapters → Suggest chapters ---------------------------
  // Where the gallery changes (folder, file names, look, performers, studio,
  // tags, date - or a comic's chapter headings), with a title for each; you
  // choose which to add. Added ones are put away.
  function GalleryChapters({ galleryId }) {
    const [st, setSt] = React.useState({ state: "idle" });
    const [list, setList] = React.useState([]); // [{key, index, title, why}]
    const [have, setHave] = React.useState([]);
    const [busy, setBusy] = React.useState(false);
    const addingRef = React.useRef(false);
    const [err, setErr] = React.useState("");
    const [pick, setPick] = React.useState(null); // the chapter whose images are shown
    const [showAdded, setShowAdded] = React.useState(false);
    React.useEffect(() => { setSt({ state: "idle" }); setList([]); setPick(null); }, [galleryId]);
    async function look() {
      setSt({ state: "loading" }); setErr(""); setShowAdded(false);
      try {
        let out = await ask({ mode: "gallery_chapters", id: galleryId });
        // a comic: its pages are read a few hundred at a time
        while (out && out.unread) {
          setSt({ state: "loading", reading: out.reading, count: out.count });
          out = await ask({ mode: "gallery_chapters", id: galleryId });
        }
        setHave(out.have || []);
        setList((out.chapters || []).map((c) => ({ key: c.index, index: c.index, title: c.title, why: c.why || [] })));
        setSt({ state: "done", count: out.count, comic: out.comic, no_reader: out.no_reader, images: out.images || [] });
      } catch (e) {
        setSt({ state: "error", message: e.message });
      }
    }
    const imgs = st.images || [];
    const added = (c) => have.some((x) => x.image_index === c.index);
    async function add(cs) {
      if (addingRef.current) return; // (one add at a time - see AI markers)
      addingRef.current = true;
      setBusy(true); setErr("");
      try {
        for (const c of cs.filter((x) => !added(x))) {
          const d = await gql("mutation($i: GalleryChapterCreateInput!) { galleryChapterCreate(input: $i) { id title image_index } }",
            { i: { gallery_id: galleryId, title: (c.title || "").trim() || `Chapter at image ${c.index}`, image_index: c.index } });
          setHave((hv) => [...hv, d.galleryChapterCreate]);
        }
        try { await api.utils.StashService.getClient().refetchQueries({ include: "active" }); } catch (e) { /* shows after a reload */ }
      } catch (e) {
        setErr(e.message);
      }
      setBusy(false);
      addingRef.current = false;
    }
    function edit(k, change) {
      setList((l) => {
        const next = l.map((x) => ({ ...x }));
        if (!change) { next.splice(k, 1); return next; } // not a chapter: its images join the one before
        next[k].index = change.start;
        if (next[k + 1]) next[k + 1].index = change.end + 1;
        return next;
      });
      setPick(null);
    }
    if (st.state === "idle") {
      return h("div", { className: "bta-markers" },
        h("button", { type: "button", className: "btn btn-secondary bta-markers-go", onClick: look }, "✨ Suggest chapters"),
        h("span", { className: "bta-markers-note" }, "Finds where the gallery changes (folder, file names, look, performers, tags, a comic's chapter headings...) and suggests chapters; you choose which to add."));
    }
    if (st.state === "loading") {
      return h("div", { className: "bta-markers" }, h("div", { className: "bta-markers-note" },
        st.count ? `Reading the comic's pages for chapter headings… ${st.reading} of ${st.count}` : "Looking through the gallery…"));
    }
    if (st.state === "error") {
      return h("div", { className: "bta-markers" },
        h("div", { className: "bta-markers-error" }, "Couldn't look at it: " + st.message),
        h("button", { type: "button", className: "btn btn-secondary", onClick: look }, "Try again"));
    }
    const left = list.filter((c) => !added(c));
    const shown = showAdded ? list : left;
    const sizeOf = (c) => {
      const k = list.indexOf(c);
      return (list[k + 1] ? list[k + 1].index : imgs.length + 1) - c.index;
    };
    // all added: put away
    if (list.length && !left.length && !showAdded) {
      return h("div", { className: "bta-markers" },
        h("div", { className: "bta-markers-head" },
          h("span", { className: "bta-markers-done" }, `✓ All ${list.length} chapters added`),
          h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setShowAdded(true) }, "Show them"),
          h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: look }, "↻ Look again")));
    }
    return h("div", { className: "bta-markers" },
      h("div", { className: "bta-markers-head" },
        h("b", null, list.length ? `Suggested chapters (${left.length} to add${list.length > left.length ? `, ${list.length - left.length} added` : ""})` : "No chapters to suggest"),
        left.length > 1 && h("button", { type: "button", className: "btn btn-primary btn-sm", disabled: busy, onClick: () => add(left) }, `+ Add all ${left.length}`),
        list.length > left.length && h("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setShowAdded((v) => !v) },
          showAdded ? "Hide added ones" : "Show added ones"),
        h("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: busy, onClick: look }, "↻ Look again")),
      h("div", { className: "bta-markers-note" },
        (st.comic ? `${st.count} pages. Chapters from the chapter headings printed on the pages.`
          : list.length ? `${st.count} images. Each chapter starts where the gallery changes.`
          : `${st.count} images, and nothing changes enough to split them.`) +
        (list.length ? " Tap a chapter's picture to choose its images; edit a title before adding it." : "")),
      st.no_reader && h("div", { className: "bta-markers-note" },
        "This looks like a comic: with the face helper's text reader (on a Mac only: run the add-on's face-helper/setup.sh again), chapters come from the chapter headings printed on its pages."),
      err && h("div", { className: "bta-markers-error" }, err),
      h("div", { className: "bta-chapters" },
        shown.map((c) => {
          const k = list.indexOf(c);
          const size = sizeOf(c);
          return h("div", { key: c.key, className: "bta-chapter" },
            h("button", { type: "button", className: "bta-chapter-pic", title: "Choose its images", disabled: added(c), onClick: () => setPick(k) },
              h("img", { src: `/image/${imgs[c.index - 1]}/thumbnail`, alt: "", loading: "lazy" })),
            h("div", { className: "bta-chapter-body" },
              h("button", { type: "button", className: "bta-chapter-at", disabled: added(c), onClick: () => setPick(k) },
                `Image ${c.index} · ${size} image${size === 1 ? "" : "s"}` + (added(c) ? "" : " ▸")),
              h("input", { className: "form-control form-control-sm bta-chapter-title", value: c.title, disabled: added(c),
                onChange: (e) => { const v = e.target.value; setList((l) => l.map((x) => (x.key === c.key ? { ...x, title: v } : x))); } }),
              h("div", { className: "bta-chapter-why" }, c.why.join(" · "))),
            added(c) ? h("span", { className: "bta-markers-done" }, "✓ Added")
              : h("button", { type: "button", className: "btn btn-primary btn-sm", disabled: busy, onClick: () => add([c]) }, "+ Add"));
        })),
      pick != null && list[pick] && h(ChapterPicker, { key: list[pick].key, list, k: pick, imgs, onClose: () => setPick(null),
        onDone: (change) => edit(pick, change) }));
  }

  function checkChaptersPanel() {
    const m = location.pathname.match(/^\/galleries\/(\d+)/);
    if (!m) return;
    // (in any tab: switching tabs only shows another one, nothing new is added)
    const btn = [...document.querySelectorAll(".tab-pane button.btn-primary")].find((b) => /Create Chapter/i.test(b.textContent || ""));
    if (!btn) return;
    let host = btn.parentElement.querySelector(":scope > .bta-chapters-host");
    if (host && host.dataset.gallery === m[1]) return;
    if (!host) {
      host = document.createElement("div");
      host.className = "bta-chapters-host";
      btn.after(host);
    }
    host.dataset.gallery = m[1];
    api.ReactDOM.render(h(GalleryChapters, { galleryId: m[1] }), host);
  }
  // (at most every 150 ms while the page keeps changing - some pages never
  // stop, e.g. another plugin rewriting a title - rather than waiting for quiet)
  const soon = (fn, ms = 150) => { if (!fn.t) fn.t = setTimeout(() => { fn.t = null; fn(); }, ms); };
  new MutationObserver(() => soon(checkChaptersPanel)).observe(document.body, { childList: true, subtree: true });

  function checkMarkersPanel() {
    const m = location.pathname.match(/^\/scenes\/(\d+)/);
    const panel = m && document.querySelector(".scene-markers-panel");
    if (!panel) return;
    let host = panel.querySelector(":scope > .bta-markers-host");
    if (host && host.dataset.scene === m[1]) return;
    if (!host) {
      host = document.createElement("div");
      host.className = "bta-markers-host";
      const btn = panel.querySelector(":scope > button");
      if (btn) btn.after(host); else panel.prepend(host);
    }
    host.dataset.scene = m[1];
    api.ReactDOM.render(h(Gate, { need: "markers" }, h(AiMarkers, { sceneId: m[1] })), host);
    let quick = panel.querySelector(":scope > .bta-quick-host");
    if (!quick) {
      quick = document.createElement("div");
      quick.className = "bta-quick-host";
      host.before(quick);
    }
    api.ReactDOM.render(h(QuickMarker, { sceneId: m[1] }), quick);
  }
  new MutationObserver(() => soon(checkMarkersPanel)).observe(document.body, { childList: true, subtree: true });
})();
