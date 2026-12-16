// Better Organizing Tools - shows suggested tags under tag boxes: the tags
// most often found together with the tags already chosen, the top tags of the
// performers picked in the same form (the "Tag performers with their top
// tags" task fills those in), and - while there are no tags - the tags most
// used in the picked galleries, on the picked performers' items or on the
// studio's, or else the library's most used tags. Also adds the bulk tag
// windows on performer and gallery pages, and title ideas under the Title box.
(function () {
  "use strict";

  const PLUGIN_ID = "BetterTaggingTools";
  // "? Help": the matching page of the docs (docs/better-organizing in the plugins' repository), in a new tab
  const DOCS_BASE = "https://github.com/OpenSourceLuffy/stash-plugins/blob/main/docs/better-organizing/";
  const docsAnchor = (text) => String(text).toLowerCase().replace(/[^\w\- ]/g, "").trim().replace(/ /g, "-");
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

  let maxSuggestions = 15;
  gql("{ configuration { plugins } }")
    .then((d) => {
      const s = (d.configuration.plugins || {})[PLUGIN_ID] || {};
      const n = Number(s.maxSuggestions);
      if (n > 0) maxSuggestions = n;
    })
    .catch(() => {});

  // ---- what's picked in the form right now ---------------------------------
  // Every mounted performer box and gallery box reports its picks here; tag
  // boxes listen.
  const picks = { performers: new Map(), galleries: new Map(), studios: new Map() }; // type -> (reporter key -> [{id, name}])
  const listeners = new Set();
  const notify = () => listeners.forEach((fn) => fn());

  function picked(type) {
    const byId = new Map();
    picks[type].forEach((list) => list.forEach((p) => byId.set(String(p.id), p)));
    return [...byId.values()];
  }

  // A performer's name, or a gallery's title / zip name / folder name
  function itemName(x) {
    const base = (path) => (path ? path.split(/[\\/]/).filter(Boolean).pop() || "" : "");
    const file = x.files && x.files[0] && (x.files[0].basename || base(x.files[0].path));
    return x.name || x.title || (file ? file.replace(/\.zip$/i, "") : "") || base(x.folder && x.folder.path);
  }

  function PickReporter({ type, values }) {
    const list = (values || []).map((p) => ({ id: String(p.id), name: itemName(p) }));
    const sig = list.map((p) => p.id).join(",");
    const key = React.useRef({}).current;
    React.useEffect(() => {
      picks[type].set(key, list);
      notify();
    }, [sig]);
    React.useEffect(
      () => () => {
        picks[type].delete(key);
        notify();
      },
      []
    );
    return null;
  }

  // ---- where suggestions come from (each cached briefly) -------------------
  const TAG_FIELDS = "id name sort_name aliases image_path stash_ids { endpoint stash_id }";

  // A small cache whose entries expire, e.g. because the edit hook can change
  // a performer's tags right after a save.
  function cached(ttl, load) {
    const store = new Map(); // key -> { at, promise }
    return (key, ...args) => {
      const hit = store.get(key);
      if (hit && Date.now() - hit.at < ttl) return hit.promise;
      const promise = load(...args);
      promise.catch(() => store.delete(key));
      store.set(key, { at: Date.now(), promise });
      return promise;
    };
  }

  // Performer -> their tags
  const performerTagsOf = cached(15000, async (id) => {
    const d = await gql(
      `query($ids: [ID!]) { findPerformers(ids: $ids) { performers { tags { ${TAG_FIELDS} } } } }`,
      { ids: [id] }
    );
    return (d.findPerformers.performers[0] || {}).tags || [];
  });
  const performerTags = (ids) => Promise.all(ids.map((id) => performerTagsOf(id, id)));

  // Tag ids the plugin made from gallery names. They're on every photo of
  // their gallery, so they'd swamp "most used" lists; asked once per page load.
  let galleryNameIds = null;
  function galleryNameTagIds() {
    if (!galleryNameIds) {
      galleryNameIds = gql(
        "mutation($p: ID!, $a: Map) { runPluginOperation(plugin_id: $p, args: $a) }",
        { p: PLUGIN_ID, a: { mode: "gallerytagids" } }
      )
        .then((d) => new Set((d.runPluginOperation || []).map(String)))
        .catch(() => new Set());
    }
    return galleryNameIds;
  }

  async function tagDetails(ids) {
    if (!ids.length) return new Map();
    const d = await gql(
      `query($ids: [ID!]) { findTags(ids: $ids, filter: {per_page: -1}) { tags { ${TAG_FIELDS} } } }`,
      { ids }
    );
    return new Map(d.findTags.tags.map((t) => [String(t.id), t]));
  }

  // Galleries -> the tags most used on their images: [{ tag, uses }], total
  const galleryCommon = cached(15000, async (gids) => {
    const [d, skip] = await Promise.all([
      gql(
        `query($f: ImageFilterType) { findImages(image_filter: $f, filter: {per_page: -1}) {
           count images { tags { id } } } }`,
        { f: { galleries: { value: gids, modifier: "INCLUDES" } } }
      ),
      galleryNameTagIds(),
    ]);
    const counts = new Map();
    d.findImages.images.forEach((img) =>
      img.tags.forEach((t) => {
        const id = String(t.id);
        if (!skip.has(id)) counts.set(id, (counts.get(id) || 0) + 1);
      })
    );
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 60);
    const details = await tagDetails(top.map(([id]) => id));
    return {
      total: d.findImages.count,
      items: top.filter(([id]) => details.has(id)).map(([id, uses]) => ({ tag: details.get(id), uses })),
    };
  });

  // What kind of item a tag box is editing, from the page it's on: its
  // query, filter argument and result field. Elsewhere, scenes.
  const KINDS = {
    scenes: ["findScenes", "scene_filter: $f", "SceneFilterType", "scenes", "scene"],
    images: ["findImages", "image_filter: $f", "ImageFilterType", "images", "image"],
    galleries: ["findGalleries", "gallery_filter: $f", "GalleryFilterType", "galleries", "gallery"],
    performers: ["findPerformers", "performer_filter: $f", "PerformerFilterType", "performers", "performer"],
    studios: ["findStudios", "studio_filter: $f", "StudioFilterType", "studios", "studio"],
    groups: ["findGroups", "group_filter: $f", "GroupFilterType", "groups", "group"],
  };
  function editingKind() {
    const m = location.pathname.match(/^\/(\w+)/);
    return m && KINDS[m[1]] ? m[1] : "scenes";
  }

  // Tags -> the other tags most often found together with them: every item
  // of that kind that has all of them (or, if none has, any of them) counts
  // the rest of its tags. [{ tag, uses }], total, all
  // by: "tags" or "performers" - the filter the ids go into
  const tagsCommon = cached(15000, async (kind, ids, by = "tags") => {
    const [query, arg, type, field] = KINDS[kind];
    const items = async (modifier) => {
      const d = await gql(
        `query($f: ${type}) { ${query}(${arg}, filter: {per_page: -1}) { count ${field} { id tags { id } } } }`,
        { f: { [by]: { value: ids, modifier } } }
      );
      return d[query];
    };
    const skip = await galleryNameTagIds();
    let all = true;
    let found = await items(by === "studios" ? "INCLUDES" : "INCLUDES_ALL");
    if (by !== "studios" && found.count < 2 && ids.length > 1) {
      all = false;
      found = await items("INCLUDES");
    }
    const own = new Set(by === "tags" ? ids : []);
    const counts = new Map();
    found[field].forEach((it) =>
      it.tags.forEach((t) => {
        const id = String(t.id);
        if (!own.has(id) && !skip.has(id)) counts.set(id, (counts.get(id) || 0) + 1);
      })
    );
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 60);
    const details = await tagDetails(top.map(([id]) => id));
    return {
      total: found.count,
      all,
      items: top.filter(([id]) => details.has(id)).map(([id, uses]) => ({ tag: details.get(id), uses })),
    };
  });

  // One tag -> how often each other tag is on the same items (of this kind):
  // { total, share: Map(tag id -> fraction of the tag's items) }
  const coTagsOf = cached(60000, async (kind, id) => {
    const [query, arg, type, field] = KINDS[kind];
    const [d, skip] = await Promise.all([
      gql(`query($f: ${type}) { ${query}(${arg}, filter: {per_page: -1}) { count ${field} { tags { id } } } }`, {
        f: { tags: { value: [id], modifier: "INCLUDES" } },
      }),
      galleryNameTagIds(),
    ]);
    const counts = new Map();
    d[query][field].forEach((it) =>
      it.tags.forEach((t) => {
        const tid = String(t.id);
        if (tid !== id && !skip.has(tid)) counts.set(tid, (counts.get(tid) || 0) + 1);
      })
    );
    const total = d[query].count || 0;
    return { total, share: new Map([...counts].map(([tid, n]) => [tid, total ? n / total : 0])) };
  });

  // Chosen tags -> other tags that often go with them, one chosen tag at a
  // time (an item doesn't need all of them): a tag scores by how often it's
  // with each chosen tag, added up, so one that goes with several ranks
  // first. Up to the 12 most recently chosen. [{ tag, why }]
  const COTAG_FROM = 12, COTAG_MIN = 0.15; // shown if with one of them 15%+ of the time
  // With Better Organizing AI installed, body tags (Tits, Ass, their sizes...)
  // are added by its body-part detector from what's shown: they're left out
  // here, both as tags to go by and as suggestions (same names as btt_core's
  // BODY_TAG_NAMES)
  const BODY_TAGS = new Set([
    "tits", "ass", "pussy", "cock",
    "small tits", "tiny tits", "medium tits", "medium boobs", "big tits", "huge tits",
    "small ass", "medium ass", "big ass", "bubble butt", "average dick", "big dick",
    "natural tits", "fake tits", "fake boobs", "defined abs", "muscular", "muscular man",
  ]);
  const aiInstalled = cached(600000, async () => {
    const d = await gql("{ plugins { id enabled } }");
    return (d.plugins || []).some((p) => p.id === "BetterTaggingAI" && p.enabled);
  });
  const isBody = (t) => BODY_TAGS.has(String((t && t.name) || "").trim().toLowerCase());
  // "Tags: never add or suggest these" (this plugin's setting): never suggested either
  const ignoredNames = cached(30000, async () => {
    const d = await gql("{ configuration { plugins } }");
    const mine = (d.configuration.plugins || {})[PLUGIN_ID] || {};
    return new Set(String(mine.excludeTags || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean));
  });
  async function tagsAround(kind, chosen) {
    const noBody = await aiInstalled("ai").catch(() => false);
    const ignored = await ignoredNames("ignored").catch(() => new Set());
    const from = chosen
      .filter((t) => !(noBody && isBody(t)) && !ignored.has(String(t.name || "").trim().toLowerCase()))
      .slice(-COTAG_FROM);
    const lists = await Promise.all(from.map((t) => coTagsOf(kind + ":" + t.id, kind, t.id)));
    const score = new Map(); // tag id -> { sum, best, why: [] }
    lists.forEach((l, i) => {
      if (l.total < 2) return; // a tag on one item says nothing
      l.share.forEach((share, tid) => {
        const e = score.get(tid) || { sum: 0, best: 0, why: [] };
        e.sum += share;
        e.best = Math.max(e.best, share);
        e.why.push([share, from[i].name]);
        score.set(tid, e);
      });
    });
    const own = new Set(chosen.map((t) => t.id));
    const top = [...score]
      .filter(([tid, e]) => !own.has(tid) && e.best >= COTAG_MIN)
      .sort((a, b) => b[1].sum - a[1].sum)
      .slice(0, 60);
    const details = await tagDetails(top.map(([tid]) => tid));
    return top
      .filter(([tid]) => details.has(tid) && !(noBody && isBody(details.get(tid))))
      .map(([tid, e]) => ({
        tag: details.get(tid),
        why: e.why
          .sort((a, b) => b[0] - a[0])
          .slice(0, 3)
          .map(([sh, name]) => `with ${name} ${Math.round(sh * 100)}% of the time`)
          .join(" · "),
      }));
  }

  // The most used image or scene tags in the whole library
  const libraryCommon = cached(60000, async (kind) => {
    const one = KINDS[kind][4];
    const [d, skip] = await Promise.all([
      gql(
        `query($f: FindFilterType) { findTags(filter: $f) { tags { ${TAG_FIELDS} ${one}_count } } }`,
        { f: { sort: KINDS[kind][3] + "_count", direction: "DESC", per_page: 80 } }
      ),
      galleryNameTagIds(),
    ]);
    return d.findTags.tags
      .filter((t) => !skip.has(String(t.id)) && t[one + "_count"] > 0)
      .map((t) => ({ tag: t, uses: t[one + "_count"] }));
  });

  // On a scene, image, gallery, performer, studio or group page (or their
  // lists, for bulk edit) rather than e.g. a tag's own page
  function onItemPage() {
    const m = location.pathname.match(/^\/(\w+)/);
    return !!(m && KINDS[m[1]]);
  }

  // ---- the suggestion rows -------------------------------------------------
  // Rows: the tags that go with the chosen ones; else the tags most used in
  // the picked galleries; else on the picked performers' items; else on the
  // studio's; else the library's most used tags. Plus the picked performers'
  // top tags. `fixed` gives the performers directly (bulk tag window) and
  // skips the other rows.
  function Suggestions({ values, onSelect, fixed, label }) {
    const [state, setState] = React.useState(() => ({
      performers: picked("performers"),
      galleries: picked("galleries"),
      studios: picked("studios"),
    }));
    const performers = fixed || state.performers;
    const galleries = fixed ? [] : state.galleries;
    const studios = fixed ? [] : state.studios;
    const [rows, setRows] = React.useState([]);

    React.useEffect(() => {
      if (fixed) return;
      const fn = () => setState({ performers: picked("performers"), galleries: picked("galleries"), studios: picked("studios") });
      listeners.add(fn);
      fn();
      return () => listeners.delete(fn);
    }, []);

    const pSig = performers.map((p) => p.id).sort().join(",");
    const gSig = galleries.map((g) => g.id).sort().join(",");
    const sSig = studios.map((x) => x.id).sort().join(",");
    const chosen = (values || []).map((t) => ({ id: String(t.id), name: t.name }));
    const tSig = fixed ? "" : chosen.map((t) => t.id).sort().join(",");
    React.useEffect(() => {
      let live = true;
      (async () => {
        // Each source is only asked when the ones before it found nothing:
        // the chosen tags, the picked galleries, the picked performers, the
        // studio, and last the library's most used tags. The performers' top
        // tags are shown whenever there are performers.
        const out = [];
        // body tags come from Better Organizing AI's detector, when it's here
        const noBody = await aiInstalled("ai").catch(() => false);
        const ignored = await ignoredNames("ignored").catch(() => new Set());
        const skip = (t) => (noBody && isBody(t)) || ignored.has(String((t && t.name) || "").trim().toLowerCase());
        const push = (row) => out.push({ ...row, items: row.items.filter((e) => !skip(e.tag)) });
        // something found = a tag the item doesn't have yet (a row of only
        // tags it already has mustn't stop the next source being asked)
        const have = new Set(chosen.map((t) => t.id));
        const found = () => out.some((r) => r.items.some((e) => !have.has(String(e.tag.id))));
        const kind = editingKind();
        const plural = KINDS[kind][3];
        const nounOf = (n) => KINDS[kind][n === 1 ? 4 : 3];
        const both = (names) => names.join(" & ");
        const poss = (name) => name + (/s$/i.test(name) ? "'" : "'s");

        if (chosen.length && !fixed) {
          // each chosen tag's usual companions, not just the few items that
          // have every chosen tag
          const items = await tagsAround(kind, chosen);
          const names = chosen.map((t) => t.name);
          push({
            key: "tags",
            label: names.length <= 2 ? `Goes with ${both(names)}` : "Goes with these tags",
            items: items.map((e) => ({ tag: e.tag, title: e.why[0].toUpperCase() + e.why.slice(1) })),
          });
        }

        if (galleries.length && !found()) {
          const ids = galleries.map((g) => g.id).sort();
          const common = await galleryCommon(ids.join(","), ids);
          const gNames = galleries.map((g) => g.name).filter(Boolean);
          push({
            key: "galleries",
            label: gNames.length === galleries.length && gNames.length <= 2 ? `Common in ${both(gNames)}` : "Common in these galleries",
            items: common.items.map((e) => ({ tag: e.tag, title: `On ${e.uses} of ${common.total} images` })),
          });
        }

        if (performers.length && !fixed && !found() && ["scenes", "images", "galleries"].includes(kind)) {
          const ids = performers.map((p) => p.id).sort();
          const common = await tagsCommon(kind + ":p:" + pSig, kind, ids, "performers");
          const names = performers.map((p) => p.name);
          const who = !common.all ? "any of these performers" : names.length <= 2 ? both(names) : "all these performers";
          push({
            key: "perfcommon",
            label: !common.all
              ? `Common on these performers' ${plural}`
              : names.length <= 2
              ? `Common on ${poss(both(names))} ${plural}`
              : `Common on their ${plural} together`,
            items: common.items.map((e) => ({ tag: e.tag, title: `On ${e.uses} of the ${common.total} ${nounOf(common.total)} with ${who}` })),
          });
        }

        if (studios.length && !fixed && !found() && ["scenes", "images", "galleries", "groups"].includes(kind)) {
          const ids = studios.map((x) => x.id).sort();
          const common = await tagsCommon(kind + ":s:" + sSig, kind, ids, "studios");
          const names = studios.map((x) => x.name).filter(Boolean);
          const which = names.length === 1 ? names[0] : "these studios";
          push({
            key: "studio",
            label: `Common on ${poss(which)} ${plural}`,
            items: common.items.map((e) => ({ tag: e.tag, title: `On ${e.uses} of the ${common.total} ${nounOf(common.total)} from ${which}` })),
          });
        }

        if (performers.length) {
          const lists = await performerTags(performers.map((p) => p.id));
          const byTag = new Map(); // tag id -> {tag, from: [names]}
          lists.forEach((tags, i) =>
            tags.forEach((t) => {
              const e = byTag.get(t.id) || { tag: t, from: [] };
              e.from.push(performers[i].name);
              byTag.set(t.id, e);
            })
          );
          const items = [...byTag.values()]
            .sort((a, b) => b.from.length - a.from.length || a.tag.name.localeCompare(b.tag.name))
            .map((e) => ({ tag: e.tag, title: "Tagged on " + e.from.join(", ") }));
          const names = performers.map((p) => p.name);
          push({
            key: "performers",
            label: label || (names.length === 1 ? `${poss(names[0])} top tags` : names.length === 2 ? `Top tags of ${both(names)}` : "Performers' top tags"),
            items,
          });
        }

        // Nothing else: the library's most used tags for this kind of item
        // (galleries, studios and groups fall back to image / scene tags
        // while none of them has tags)
        if (!fixed && !found() && onItemPage()) {
          let lk = kind;
          let common = await libraryCommon(lk, lk);
          if (!common.length && kind !== "scenes" && kind !== "images") {
            lk = kind === "galleries" ? "images" : "scenes";
            common = await libraryCommon(lk, lk);
          }
          const one = KINDS[lk][4];
          push({
            key: "library",
            label: `Most used ${one} tags`,
            items: common.map((e) => ({ tag: e.tag, title: `Used on ${e.uses} ${KINDS[lk][e.uses === 1 ? 4 : 3]}` })),
          });
        }
        if (live) setRows(out);
      })().catch((e) => console.warn("[Better Organizing Tools]", e));
      return () => {
        live = false;
      };
    }, [pSig, gSig, sSig, tSig, fixed ? "fixed" : location.pathname]);

    // Leave out tags already chosen, and repeats from an earlier row
    const seen = new Set((values || []).map((t) => String(t.id)));
    const shown = rows
      .map((row) => {
        const items = row.items.filter((e) => !seen.has(String(e.tag.id))).slice(0, maxSuggestions);
        items.forEach((e) => seen.add(String(e.tag.id)));
        return { ...row, items };
      })
      .filter((row) => row.items.length);
    if (!shown.length) return null;

    const add = (tags) => onSelect([...(values || []), ...tags]);

    return h(
      "div",
      { className: "pts-suggest-rows" },
      shown.map((row) =>
        h(
          "div",
          { className: "pts-suggest", key: row.key },
          h("span", { className: "pts-label" }, row.label),
          row.items.map((e) =>
            h(
              "button",
              {
                key: e.tag.id,
                type: "button",
                className: "pts-chip",
                title: e.title,
                onClick: () => add([e.tag]),
              },
              "+ " + e.tag.name
            )
          ),
          row.items.length > 1 &&
            h(
              "button",
              {
                type: "button",
                className: "pts-chip pts-all",
                onClick: () => add(row.items.map((e) => e.tag)),
              },
              "Add all"
            )
        )
      )
    );
  }

  // React calls components as fn(props, secondArg), so the rendered result is
  // always the last argument of an "after" patch.
  for (const [component, type] of [
    ["PerformerSelect", "performers"],
    ["GallerySelect", "galleries"],
    ["StudioSelect", "studios"],
  ]) {
    api.patch.after(component, function (...args) {
      const props = args[0] || {};
      const result = args[args.length - 1];
      // the studio box picks one studio; the others are multi-pick
      if ((!props.isMulti && type !== "studios") || !props.onSelect) return result;
      return h(React.Fragment, null, result, h(PickReporter, { type, values: props.values }));
    });
  }

  api.patch.after("TagSelect", function (...args) {
    const props = args[0] || {};
    const result = args[args.length - 1];
    if (!props.isMulti || !props.onSelect || props.isDisabled || props.ptsNoSuggest) return result;
    return h(
      React.Fragment,
      null,
      result,
      h(Suggestions, { values: props.values, onSelect: props.onSelect })
    );
  });

  // ---- Galleries box on an image's edit page: suggested galleries ----------
  // Only galleries made in Stash (a photo can't be put in a zip or folder
  // gallery). Each scores by: the share of the other photos in the same
  // folder that are in it (x3), the share of the same performers' photos in
  // it (x2), and a gallery named like one of the photo's tags (+2).
  const IMAGE_EDIT = /^\/images\/(\d+)/;
  const madeGalleries = cached(60000, async () => {
    const d = await gql("{ findGalleries(filter: {per_page: -1}) { galleries { id title files { path } folder { path } } } }");
    return d.findGalleries.galleries.filter((g) => !g.files.length && !g.folder && (g.title || "").trim());
  });
  const libraryRoots = cached(600000, async () => {
    const d = await gql("{ configuration { general { stashes { path } } } }");
    return d.configuration.general.stashes.map((x) => x.path);
  });
  const gallerySuggestionsFor = cached(30000, async (imageId) => {
    const [made, d] = await Promise.all([
      madeGalleries("made"),
      gql(`query ($id: ID!) { findImage(id: $id) { id visual_files { ... on ImageFile { path } ... on VideoFile { path } }
             tags { name } performers { id name } galleries { id } } }`, { id: imageId }),
    ]);
    const image = d.findImage;
    if (!image || !made.length) return [];
    const madeIds = new Set(made.map((g) => g.id));
    const score = new Map(); // gallery id -> { k, why: [] }
    const bump = (gid, k, why) => {
      const e = score.get(gid) || { k: 0, why: [] };
      e.k += k;
      e.why.push(why);
      score.set(gid, e);
    };
    const shareIn = (list) => {
      const counts = new Map();
      list.forEach((x) => x.galleries.forEach((g) => madeIds.has(g.id) && counts.set(g.id, (counts.get(g.id) || 0) + 1)));
      return counts;
    };
    const path = ((image.visual_files || [])[0] || {}).path || "";
    const folder = path.replace(/[\\/][^\\/]*$/, "");
    const parent = folder.replace(/[\\/][^\\/]*$/, "");
    const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // photos straight in a folder (an exact match: Stash's "includes"
    // splits a path into words, so it would match far too much)
    const inFolder = (dir, deep) =>
      gql(`query ($f: ImageFilterType) { findImages(image_filter: $f, filter: {per_page: ${deep ? 2000 : 400}}) { images { id galleries { id } } } }`,
        { f: { path: { value: "^" + reEsc(dir) + "[\\\\/]" + (deep ? "" : "[^\\\\/]+$"), modifier: "MATCHES_REGEX" } } })
        .then((r) => r.findImages.images.filter((x) => x.id !== image.id));
    const lookups = [];
    if (folder) {
      lookups.push(inFolder(folder, false).then((mates) => {
        if (!mates.length) return;
        shareIn(mates).forEach((n, gid) => n / mates.length >= 0.1 && bump(gid, 3 * n / mates.length, `${n} of the ${mates.length} other photos in its folder are in it`));
      }));
    }
    // the folder it's in sits inside, e.g. "Celebs/<name>" -> all of Celebs
    const roots = await libraryRoots("roots");
    const trim = (x) => x.replace(/[\\/]+$/, "");
    if (parent && !roots.some((r) => trim(r).startsWith(parent) || trim(r) === parent)) {
      lookups.push(inFolder(parent, true).then((mates) => {
        if (!mates.length) return;
        shareIn(mates).forEach((n, gid) => n / mates.length >= 0.15 && bump(gid, 1.5 * n / mates.length, `${n} of the ${mates.length} photos in the folder around it are in it`));
      }));
    }
    if (image.performers.length) {
      lookups.push(gql(`query ($f: ImageFilterType) { findImages(image_filter: $f, filter: {per_page: 400}) { images { id galleries { id } } } }`,
        { f: { performers: { value: image.performers.map((p) => p.id), modifier: "INCLUDES" } } })
        .then((r) => {
          const theirs = r.findImages.images.filter((x) => x.id !== image.id);
          if (!theirs.length) return;
          const who = image.performers.length === 1 ? image.performers[0].name + "'s" : "these performers'";
          shareIn(theirs).forEach((n, gid) => bump(gid, 2 * n / theirs.length, `${n} of ${who} ${theirs.length} other photos are in it`));
        }));
    }
    await Promise.all(lookups);
    const tagNames = new Set(image.tags.map((t) => t.name.trim().toLowerCase()));
    made.forEach((g) => tagNames.has(g.title.trim().toLowerCase()) && bump(g.id, 2, `it's tagged ${g.title}`));
    const inAlready = new Set(image.galleries.map((g) => g.id));
    return made
      .filter((g) => score.has(g.id) && !inAlready.has(g.id) && score.get(g.id).k >= 0.3)
      .map((g) => ({ gallery: g, k: score.get(g.id).k, why: score.get(g.id).why }))
      .sort((a, b) => b.k - a.k)
      .slice(0, 6);
  });

  function GallerySuggestions({ values, onSelect }) {
    const m = location.pathname.match(IMAGE_EDIT);
    const [list, setList] = React.useState([]);
    React.useEffect(() => {
      if (!m) return;
      let live = true;
      gallerySuggestionsFor(m[1], m[1]).then((l) => live && setList(l)).catch((e) => console.warn("[Better Organizing Tools]", e));
      return () => (live = false);
    }, [m && m[1]]);
    const chosen = new Set((values || []).map((g) => String(g.id)));
    const shown = list.filter((x) => !chosen.has(String(x.gallery.id)));
    if (!m || !shown.length) return null;
    const asOption = (g) => ({ id: g.id, title: g.title, files: [], folder: null });
    return h(
      "div",
      { className: "pts-suggest-rows" },
      h(
        "div",
        { className: "pts-suggest" },
        h("span", { className: "pts-label" }, "Suggested"),
        shown.map((x) =>
          h("button", {
            key: x.gallery.id, type: "button", className: "pts-chip",
            title: x.why.join(" · "),
            onClick: () => onSelect([...(values || []), asOption(x.gallery)]),
          }, "+ " + x.gallery.title)
        )
      )
    );
  }

  api.patch.after("GallerySelect", function (...args) {
    const props = args[0] || {};
    const result = args[args.length - 1];
    if (!props.isMulti || !props.onSelect || props.isDisabled || !IMAGE_EDIT.test(location.pathname)) return result;
    return h(React.Fragment, null, result, h(GallerySuggestions, { values: props.values, onSelect: props.onSelect }));
  });

  // ---- bulk tagging (performer pages and gallery pages) --------------------
  // A target describes what can be tagged:
  //   title, options: [{ key, label, count, on }], performers (for the
  //   suggestions), what (for the job name), args(keys) -> plugin args
  function BulkTagModal({ target, onClose }) {
    const { Modal, Button, Form } = api.libraries.Bootstrap;
    const TagSelect = api.components.TagSelect;
    const Toast = api.hooks.useToast();
    const [tags, setTags] = React.useState([]);
    const [chosen, setChosen] = React.useState(() =>
      Object.fromEntries(target.options.map((o) => [o.key, !!o.on && o.count > 0]))
    );
    const [remove, setRemove] = React.useState(false);
    const [busy, setBusy] = React.useState(false);

    const keys = target.options.filter((o) => chosen[o.key]).map((o) => o.key);
    const itemCount = target.options.reduce((n, o) => n + (chosen[o.key] ? o.count : 0), 0);
    const canRun = tags.length > 0 && itemCount > 0 && !busy;
    const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

    async function run() {
      setBusy(true);
      try {
        await gql(
          `mutation($p: ID!, $d: String, $a: Map) {
             runPluginTask(plugin_id: $p, description: $d, args_map: $a) }`,
          {
            p: PLUGIN_ID,
            d: `Better Organizing Tools: ${remove ? "removing" : "adding"} ${plural(tags.length, "tag")} ${
              remove ? "from" : "to"
            } ${target.what}`,
            a: Object.assign(target.args(keys), {
              mode: "bulktag",
              tag_ids: tags.map((t) => t.id).join(","),
              op: remove ? "remove" : "add",
            }),
          }
        );
        Toast.success("Bulk tagging started. You can follow it under Settings → Tasks.");
        onClose();
      } catch (e) {
        Toast.error(e);
        setBusy(false);
      }
    }

    const names = target.performers.map((p) => p.name);
    const suggestLabel = !names.length
      ? ""
      : names.length === 1
      ? `${names[0]}'s top tags`
      : names.length === 2
      ? `Top tags of ${names.join(" & ")}`
      : "Top tags of these performers";

    return h(
      Modal,
      { show: true, onHide: onClose, className: "pts-bulk-modal" },
      h(Modal.Header, { closeButton: true }, h(Modal.Title, null, target.title)),
      h(
        Modal.Body,
        null,
        h(Form.Label, null, "Apply to"),
        h(
          "div",
          { className: "pts-bulk-kinds" },
          target.options.map((o) =>
            h(Form.Check, {
              key: o.key,
              id: "pts-kind-" + o.key,
              type: "checkbox",
              disabled: !o.count,
              label: o.label,
              checked: !!chosen[o.key],
              onChange: (e) => {
                const next = { ...chosen, [o.key]: e.target.checked };
                // options in the same group (e.g. all images / selected
                // images) can't both be on
                if (e.target.checked && o.group)
                  target.options.forEach((x) => {
                    if (x !== o && x.group === o.group) next[x.key] = false;
                  });
                setChosen(next);
              },
            })
          )
        ),
        h(
          "div",
          { className: "pts-bulk-kinds" },
          h(Form.Check, {
            id: "pts-op-add",
            type: "radio",
            inline: true,
            label: "Add tags",
            checked: !remove,
            onChange: () => setRemove(false),
          }),
          h(Form.Check, {
            id: "pts-op-remove",
            type: "radio",
            inline: true,
            label: "Remove tags",
            checked: remove,
            onChange: () => setRemove(true),
          })
        ),
        target.note && h("div", { className: "pts-bulk-note" }, target.note),
        h(Form.Label, null, "Tags"),
        TagSelect
          ? h(TagSelect, {
              isMulti: true,
              values: tags,
              onSelect: setTags,
              ptsNoSuggest: true,
              // with many partial matches, "Create" would be at the bottom
              // of a long list; put it at the top instead
              createOptionPosition: "first",
              // the window's body scrolls and would clip the dropdown, so
              // draw the dropdown over the page instead
              menuPortalTarget: document.body,
            })
          : h("div", { className: "text-muted" }, "Tag picker unavailable - use the suggestions below."),
        target.performers.length > 0 &&
          h(Suggestions, { values: tags, onSelect: setTags, fixed: target.performers, label: suggestLabel }),
        tags.length > 0 &&
          !TagSelect &&
          h("div", { className: "pts-bulk-chosen" }, "Chosen: " + tags.map((t) => t.name).join(", "))
      ),
      h(
        Modal.Footer,
        null,
        h(Button, { variant: "secondary", onClick: onClose }, "Cancel"),
        h(
          Button,
          { variant: remove ? "danger" : "primary", disabled: !canRun, onClick: run },
          tags.length
            ? `${remove ? "Remove" : "Add"} ${plural(tags.length, "tag")} ${remove ? "from" : "to"} ${plural(
                itemCount,
                "item"
              )}`
            : remove
            ? "Remove tags"
            : "Add tags"
        )
      )
    );
  }

  // -- performer pages: a button under the details
  const PERFORMER_KINDS = [
    ["scenes", "Scenes", "scene_count"],
    ["images", "Images", "image_count"],
    ["galleries", "Galleries", "gallery_count"],
  ];

  function performerTarget(performer) {
    return {
      title: `Bulk tag ${performer.name}'s items`,
      what: `${performer.name}'s items`,
      options: PERFORMER_KINDS.map(([key, label, c]) => ({
        key,
        label: `${label} (${performer[c] || 0})`,
        count: performer[c] || 0,
        on: true,
      })),
      performers: [{ id: String(performer.id), name: performer.name }],
      args: (keys) => ({ performer_id: String(performer.id), kinds: keys.join(",") }),
    };
  }

  function BulkTagButton({ performer }) {
    const [open, setOpen] = React.useState(false);
    const target = React.useMemo(() => performer && performer.id && performerTarget(performer), [performer]);
    if (!target || !target.options.some((o) => o.count)) return null;
    return h(
      "div",
      { className: "pts-bulk" },
      h(
        "button",
        { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setOpen(true) },
        "Bulk tag scenes, images & galleries…"
      ),
      open && h(BulkTagModal, { target, onClose: () => setOpen(false) })
    );
  }

  api.patch.after("PerformerDetailsPanel", function (...args) {
    const props = args[0] || {};
    const result = args[args.length - 1];
    return h(React.Fragment, null, result, h(BulkTagButton, { performer: props.performer }));
  });

  // -- studio pages: give the studio's scenes, images and galleries the
  // studio's own tags. The window lists each tag (untick any you don't want)
  // and how many items would get it.
  const STUDIO_KINDS = [["scenes", "Scenes"], ["images", "Images"], ["galleries", "Galleries"]];

  function StudioTagsModal({ studio, onClose }) {
    const { Modal, Button, Form } = api.libraries.Bootstrap;
    const Toast = api.hooks.useToast();
    const [plan, setPlan] = React.useState(null); // null = loading
    const [error, setError] = React.useState(null);
    const [offTags, setOffTags] = React.useState({});
    const [offKinds, setOffKinds] = React.useState({});
    const [busy, setBusy] = React.useState(false);
    React.useEffect(() => {
      let live = true;
      gql("mutation($p: ID!, $a: Map) { runPluginOperation(plugin_id: $p, args: $a) }", {
        p: PLUGIN_ID,
        a: { mode: "studiotagplan", studio_id: String(studio.id) },
      })
        .then((d) => live && setPlan(d.runPluginOperation || { tags: [], totals: {} }))
        .catch((e) => live && setError(String(e.message || e)));
      return () => (live = false);
    }, [studio.id]);

    const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
    const tags = plan ? plan.tags : [];
    const kinds = STUDIO_KINDS.filter(([k]) => plan && plan.totals[k] > 0 && !offKinds[k]).map(([k]) => k);
    const chosen = tags.filter((t) => !offTags[t.id]);
    const missingFor = (t) => kinds.reduce((n, k) => n + (t.missing[k] || 0), 0);
    const additions = chosen.reduce((n, t) => n + missingFor(t), 0);
    const itemTotal = kinds.reduce((n, k) => n + (plan ? plan.totals[k] : 0), 0);

    async function run() {
      setBusy(true);
      try {
        await gql(
          `mutation($p: ID!, $d: String, $a: Map) {
             runPluginTask(plugin_id: $p, description: $d, args_map: $a) }`,
          {
            p: PLUGIN_ID,
            d: `Better Organizing Tools: tag ${studio.name}'s items with its tags`,
            a: {
              mode: "studiotags",
              studio_ids: String(studio.id),
              tag_ids: chosen.map((t) => t.id).join(","),
              kinds: kinds.join(","),
            },
          }
        );
        Toast.success(`Tagging ${studio.name}'s items. You can follow it under Settings → Tasks.`);
        onClose();
      } catch (e) {
        Toast.error(e);
        setBusy(false);
      }
    }

    let body;
    if (error) body = h("div", { className: "text-danger" }, "Couldn't load the studio's tags: " + error);
    else if (!plan) body = h("div", { className: "text-muted" }, "Counting…");
    else if (plan.blocked) body = h("div", { className: "text-muted" }, "This studio can't be used for this.");
    else if (!tags.length)
      body = h(
        "div",
        { className: "text-muted" },
        "This studio has no tags yet. Add some on its Edit page, or run \"Top tags: tag studios with their top tags\" under Settings → Tasks."
      );
    else
      body = h(
        React.Fragment,
        null,
        h(Form.Label, null, "Apply to"),
        h(
          "div",
          { className: "pts-bulk-kinds" },
          STUDIO_KINDS.map(([k, label]) =>
            h(Form.Check, {
              key: k,
              id: "pts-studio-kind-" + k,
              type: "checkbox",
              disabled: !plan.totals[k],
              label: `${label} (${plan.totals[k] || 0})`,
              checked: !!plan.totals[k] && !offKinds[k],
              onChange: (e) => setOffKinds({ ...offKinds, [k]: !e.target.checked }),
            })
          )
        ),
        h(Form.Label, null, "Tags (untick any you don't want)"),
        h(
          "div",
          { className: "pts-studio-tags" },
          tags.map((t) => {
            const n = missingFor(t);
            return h(Form.Check, {
              key: t.id,
              id: "pts-studio-tag-" + t.id,
              type: "checkbox",
              checked: !offTags[t.id],
              onChange: (e) => setOffTags({ ...offTags, [t.id]: !e.target.checked }),
              label: h(
                "span",
                null,
                t.name,
                h("span", { className: "pts-studio-count" }, n ? ` adds to ${n} of ${itemTotal}` : " already on all")
              ),
            });
          })
        ),
        h(
          "div",
          { className: "pts-bulk-note" },
          "Only this studio's own items (not its sub-studios'). Nothing is removed."
        )
      );

    return h(
      Modal,
      { show: true, onHide: onClose, className: "pts-bulk-modal" },
      h(Modal.Header, { closeButton: true }, h(Modal.Title, null, `Tag ${studio.name}'s items with its tags`)),
      h(Modal.Body, null, body),
      h(
        Modal.Footer,
        null,
        h(Button, { variant: "secondary", onClick: onClose }, "Cancel"),
        h(
          Button,
          { variant: "primary", disabled: busy || !additions, onClick: run },
          additions
            ? `Add ${plural(chosen.filter((t) => missingFor(t)).length, "tag")} (${plural(additions, "addition")})`
            : "Nothing to add"
        )
      )
    );
  }

  function StudioTagsButton({ studio }) {
    const [open, setOpen] = React.useState(false);
    if (!studio || !studio.id) return null;
    return h(
      "div",
      { className: "pts-bulk" },
      h(
        "button",
        { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setOpen(true) },
        "Tag all items with this studio's tags…"
      ),
      open && h(StudioTagsModal, { studio, onClose: () => setOpen(false) })
    );
  }

  api.patch.after("StudioDetailsPanel", function (...args) {
    const props = args[0] || {};
    const result = args[args.length - 1];
    return h(React.Fragment, null, result, h(StudioTagsButton, { studio: props.studio }));
  });

  // -- gallery pages: a "Bulk tag" button in the image list's toolbar. The
  // button lives in Stash's list, so it opens the window through this small
  // store, which the GalleryBulkHost below listens to.
  const galleryBulk = { open: null, listeners: new Set() };
  const setGalleryBulk = (v) => {
    galleryBulk.open = v;
    galleryBulk.listeners.forEach((fn) => fn());
  };

  function galleryTarget(gallery, selectedIds, imageCount) {
    const name = gallery.title || (gallery.files && gallery.files[0] && gallery.files[0].basename) || "this gallery";
    const sel = selectedIds.length;
    const options = [
      { key: "images", group: "img", label: `All images in the gallery (${imageCount})`, count: imageCount, on: !sel },
    ];
    if (sel) options.push({ key: "selected", group: "img", label: `Only the selected images (${sel})`, count: sel, on: true });
    options.push({ key: "gallery", label: "The gallery itself", count: 1, on: false });
    return {
      title: `Bulk tag ${name}`,
      what: `images in ${name}`,
      options,
      note:
        'Tagging "the gallery itself" also tags all its images if the "Tag images from galleries" plugin is on (it only adds, never removes).',
      performers: (gallery.performers || []).map((p) => ({ id: String(p.id), name: p.name })),
      args: (keys) => {
        const a = { gallery_id: String(gallery.id), kinds: keys.filter((k) => k !== "selected").join(",") };
        if (keys.includes("selected")) {
          a.image_ids = selectedIds.join(",");
          a.kinds = keys.filter((k) => k !== "selected").concat("selected_images").join(",");
        }
        return a;
      },
    };
  }

  function GalleryBulkHost() {
    const [target, setTarget] = React.useState(galleryBulk.open);
    React.useEffect(() => {
      const fn = () => setTarget(galleryBulk.open);
      galleryBulk.listeners.add(fn);
      return () => galleryBulk.listeners.delete(fn);
    }, []);
    if (!target) return null;
    return h(BulkTagModal, { target, onClose: () => setGalleryBulk(null) });
  }

  api.patch.before("GalleryImagesPanel", function (...args) {
    const props = args[0] || {};
    const gallery = props.gallery;
    if (!gallery) return args;
    const tagsIcon = api.libraries.FontAwesomeSolid && api.libraries.FontAwesomeSolid.faTags;
    const open = {
      onClick: (result, filter, selectedIds) => {
        const ids = [...(selectedIds || [])].map(String);
        // the whole gallery, even if the list is searched or filtered
        const count =
          gallery.image_count ??
          (result && result.data && result.data.findImages && result.data.findImages.count) ??
          0;
        setGalleryBulk(galleryTarget(gallery, ids, count));
      },
    };
    // A tags-icon button in the toolbar, plus a labelled entry in the "..."
    // menu (icons have no tooltip on phones, so the button is easy to miss)
    const extra = [
      ...(props.extraOperations || []),
      { ...open, text: "Bulk tag images…", icon: tagsIcon },
      { ...open, text: "Bulk tag images…" },
      {
        text: "Tag images with this gallery's tags, performers & studio",
        onClick: () => requestAutotag("gallery", [String(gallery.id)], "gallerytags"),
      },
    ];
    return [Object.assign({}, props, { extraOperations: extra }), ...args.slice(1)];
  });

  api.patch.after("GalleryImagesPanel", function (...args) {
    const result = args[args.length - 1];
    return h(React.Fragment, null, result, h(GalleryBulkHost));
  });
  // ---- scene page: use a frame as a tag's picture ----------------------------
  // "Use a frame as a tag's picture…" in the scene's ⋮ menu opens a window: pick the
  // moment (the player's current position, or a typed time), see the frame,
  // pick a tag, and set the frame as the tag's picture. The frame is grabbed
  // on the server with ffmpeg at full quality, so typing a time doesn't move
  // the video.

  function playerTime() {
    try {
      const p = api.utils.InteractiveUtils.getPlayer();
      if (p) return p.currentTime() || 0;
    } catch (e) {}
    const v = document.querySelector(".scene-player-container video");
    return v ? v.currentTime || 0 : 0;
  }

  // "83.5", "1:23", "1:02:03" -> seconds (null if not a time)
  function parseTime(text) {
    const t = String(text).trim();
    if (!t) return null;
    if (!/^\d+(\.\d+)?$|^\d+(:\d{1,2}){1,2}(\.\d+)?$/.test(t)) return null;
    return t.split(":").reduce((acc, part) => acc * 60 + Number(part), 0);
  }

  function formatTime(sec) {
    sec = Math.max(0, sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
    const tenth = Math.floor((sec % 1) * 10);
    const mm = h ? String(m).padStart(2, "0") : String(m);
    return (h ? h + ":" : "") + mm + ":" + String(s).padStart(2, "0") + (tenth ? "." + tenth : "");
  }

  function FrameTagModal({ scene, onClose }) {
    const { Modal, Button, Form } = api.libraries.Bootstrap;
    const TagSelect = api.components.TagSelect;
    const Toast = api.hooks.useToast();
    const duration = (scene.files && scene.files[0] && scene.files[0].duration) || 0;
    const [at, setAt] = React.useState(() => Math.round(playerTime() * 10) / 10);
    const [text, setText] = React.useState(() => formatTime(at));
    const [preview, setPreview] = React.useState({ state: "loading" });
    const [tag, setTag] = React.useState(null);
    const [current, setCurrent] = React.useState(null);
    const [busy, setBusy] = React.useState(false);

    // Grab the frame (a little after the time stops changing)
    React.useEffect(() => {
      let live = true;
      setPreview({ state: "loading" });
      const timer = setTimeout(() => {
        gql("mutation($p: ID!, $a: Map) { runPluginOperation(plugin_id: $p, args: $a) }", {
          p: PLUGIN_ID,
          a: { mode: "frame", scene_id: String(scene.id), at },
        })
          .then((d) => live && setPreview(d.runPluginOperation ? { state: "ok", src: d.runPluginOperation } : { state: "error" }))
          .catch((e) => live && setPreview({ state: "error", message: e.message }));
      }, 350);
      return () => {
        live = false;
        clearTimeout(timer);
      };
    }, [at]);

    // The chosen tag's current picture, to compare
    React.useEffect(() => {
      setCurrent(null);
      if (!tag) return;
      gql("query($id: ID!) { findTag(id: $id) { image_path } }", { id: String(tag.id) })
        .then((d) => {
          const path = d.findTag && d.findTag.image_path;
          setCurrent(path && !/default=true/.test(path) ? path : "none");
        })
        .catch(() => {});
    }, [tag && tag.id]);

    function useTyped(value) {
      setText(value);
      const sec = parseTime(value);
      if (sec !== null) setAt(Math.min(sec, Math.max(duration - 0.1, 0)));
    }

    function useNow() {
      const sec = Math.round(playerTime() * 10) / 10;
      setAt(sec);
      setText(formatTime(sec));
    }

    async function save() {
      setBusy(true);
      try {
        await gql("mutation($i: TagUpdateInput!) { tagUpdate(input: $i) { id } }", {
          i: { id: String(tag.id), image: preview.src },
        });
        Toast.success(`Set "${tag.name}"'s picture`);
        onClose();
      } catch (e) {
        Toast.error(e);
        setBusy(false);
      }
    }

    const typedOk = parseTime(text) !== null;
    const sceneTags = (scene.tags || []).filter((t) => !tag || String(t.id) !== String(tag.id));

    return h(
      Modal,
      { show: true, onHide: onClose, className: "pts-frame-modal" },
      h(Modal.Header, { closeButton: true }, h(Modal.Title, null, "Use a frame as a tag's picture")),
      h(
        Modal.Body,
        null,
        h(Form.Label, null, "Time"),
        h(
          "div",
          { className: "pts-frame-time" },
          h(Form.Control, {
            value: text,
            isInvalid: !typedOk,
            placeholder: "e.g. 1:23",
            onChange: (e) => useTyped(e.target.value),
            "aria-label": "Time in the video",
          }),
          h(Button, { variant: "secondary", onClick: useNow }, "Use current position"),
          duration > 0 && h("span", { className: "pts-frame-of" }, "of " + formatTime(duration))
        ),
        h(
          "div",
          { className: "pts-frame-pictures" },
          tag &&
            current &&
            h(
              "figure",
              null,
              current === "none"
                ? h("div", { className: "pts-frame-empty" }, "No picture yet")
                : h("img", { src: current, alt: "" }),
              h("figcaption", null, "Now")
            ),
          h(
            "figure",
            { className: "pts-frame-new" },
            preview.state === "ok"
              ? h("img", { src: preview.src, alt: "" })
              : h("div", { className: "pts-frame-empty" }, preview.state === "loading" ? "Grabbing frame…" : "Couldn't grab this frame" + (preview.message ? `: ${preview.message}` : "")),
            h("figcaption", null, (tag && current ? "New - " : "") + formatTime(at))
          )
        ),
        h(Form.Label, null, "Tag"),
        TagSelect &&
          h(TagSelect, {
            isMulti: false,
            values: tag ? [tag] : [],
            onSelect: (items) => setTag((items && items[0]) || null),
            ptsNoSuggest: true,
            createOptionPosition: "first",
            menuPortalTarget: document.body,
          }),
        sceneTags.length > 0 &&
          h(
            "div",
            { className: "pts-suggest" },
            h("span", { className: "pts-label" }, "This scene's tags"),
            sceneTags.slice(0, 40).map((t) =>
              h("button", { key: t.id, type: "button", className: "pts-chip", onClick: () => setTag(t) }, t.name)
            )
          )
      ),
      h(
        Modal.Footer,
        null,
        h(Button, { variant: "secondary", onClick: onClose }, "Cancel"),
        h(
          Button,
          { variant: "primary", disabled: !tag || preview.state !== "ok" || busy, onClick: save },
          tag ? `Set as "${tag.name}"'s picture` : "Set picture"
        )
      )
    );
  }

  // Adds "Use a frame as a tag's picture…" to the scene page's ⋮ menu. Stash
  // doesn't let plugins add to that menu, so the item is put in whenever the
  // menu appears, and opens the window through this component's state.
  const FRAME_ITEM_TEXT = "Use a frame as a tag's picture…";

  function FrameTagMenuItem({ scene }) {
    const [open, setOpen] = React.useState(false);
    const hasVideo = !!(scene && scene.files && scene.files.length);

    React.useEffect(() => {
      if (!hasVideo) return;
      const place = () => {
        const toggle = document.getElementById("operation-menu");
        const menu = toggle && toggle.parentElement.querySelector(".dropdown-menu");
        if (!menu || menu.querySelector(".pts-frame-item")) return;
        const item = document.createElement("a");
        item.href = "#";
        item.setAttribute("role", "button");
        item.className = "dropdown-item bg-secondary text-white pts-frame-item";
        item.textContent = FRAME_ITEM_TEXT;
        item.addEventListener("click", (e) => {
          e.preventDefault();
          toggle.click(); // close the menu
          setOpen(true);
        });
        // next to Stash's own screenshot items (Delete stays last)
        const items = [...menu.querySelectorAll(".dropdown-item")];
        const near = items.filter((el) => /screenshot|thumbnail/i.test(el.textContent)).pop();
        if (near) near.after(item);
        else if (items.length) items[items.length - 1].before(item);
        else menu.appendChild(item);
      };
      place();
      const obs = new MutationObserver(place);
      obs.observe(document.body, { childList: true, subtree: true });
      return () => {
        obs.disconnect();
        document.querySelectorAll(".pts-frame-item").forEach((el) => el.remove());
      };
    }, [hasVideo]);

    return open ? h(FrameTagModal, { scene, onClose: () => setOpen(false) }) : null;
  }

  api.patch.after("ScenePage", function (...args) {
    const props = args[0] || {};
    const result = args[args.length - 1];
    return h(React.Fragment, null, result, h(FrameTagMenuItem, { scene: props.scene }));
  });
  // ---- Tags list: "Pick a new picture" in the ••• menu ----------------------
  // For the selected tags, the plugin picks each one's next picture (same
  // rules as the picture tasks) and the cards update straight away.
  const repick = { request: null, listeners: new Set() };

  function RepickHost() {
    const Toast = api.hooks.useToast();
    React.useEffect(() => {
      const run = async (ids) => {
        let changed = 0, none = 0;
        for (const id of ids) {
          // dim the card while its picture is being picked
          const cards = [...document.querySelectorAll(".tag-card")].filter((c) =>
            c.querySelector(`a[href="/tags/${id}"], a[href^="/tags/${id}?"]`)
          );
          cards.forEach((c) => c.classList.add("pts-repicking"));
          try {
            const d = await gql("mutation($p: ID!, $a: Map) { runPluginOperation(plugin_id: $p, args: $a) }", {
              p: PLUGIN_ID,
              a: { mode: "newpicture", tag_id: String(id) },
            });
            const link = d.runPluginOperation;
            if (link) {
              changed++;
              cards.forEach((c) => c.querySelectorAll("img.tag-card-image").forEach((img) => (img.src = link)));
            } else none++;
          } catch (e) {
            none++;
            console.warn("[Better Organizing Tools] new picture failed", e);
          }
          cards.forEach((c) => c.classList.remove("pts-repicking"));
        }
        const s = (n) => (n === 1 ? "" : "s");
        if (changed) Toast.success(`New picture for ${changed} tag${s(changed)}` + (none ? ` (${none} had no other picture)` : ""));
        else Toast.error(new Error(ids.length === 1 ? "This tag has no other picture to use" : "None of these tags has another picture to use"));
      };
      const fn = () => {
        const ids = repick.request;
        repick.request = null;
        if (ids && ids.length) run(ids);
      };
      repick.listeners.add(fn);
      return () => repick.listeners.delete(fn);
    }, []);
    return null;
  }

  api.patch.before("FilteredTagList", function (...args) {
    const props = args[0] || {};
    const op = {
      text: "Pick a new picture",
      isDisplayed: (result, filter, selectedIds) => !!selectedIds && selectedIds.size > 0,
      onClick: (result, filter, selectedIds) => {
        repick.request = [...(selectedIds || [])].map(String);
        repick.listeners.forEach((fn) => fn());
      },
    };
    return [Object.assign({}, props, { extraOperations: [...(props.extraOperations || []), op] }), ...args.slice(1)];
  });

  api.patch.after("FilteredTagList", function (...args) {
    const result = args[args.length - 1];
    return h(React.Fragment, null, result, h(RepickHost));
  });

  // ---- Auto tag this / Auto tag selected ------------------------------------
  // Adds the performers, studio and tags whose names are in the file path
  // (the same matching as Stash's Auto Tag, which itself can only be run on
  // whole folders). "Auto tag this" goes in the ⋮ menu of scene, image and
  // gallery pages (for a gallery: the gallery and its images); "Auto tag
  // selected" in the ••• menu of the scene, image and gallery lists. Stash
  // doesn't let plugins add to the page menus, so the item is put in whenever
  // the menu appears. A small component in the nav bar shows the results.
  const AUTOTAG_ITEM_TEXT = "Auto tag this (from file name)";
  const GALLERY_COPY_TEXT = "Tag images with this gallery's tags, performers & studio";
  const LIST_LIMIT = 500; // more than this runs as a background task
  const autotag = { request: null, listeners: new Set(), host: null };
  const KIND_BY_PATH = { scenes: "scene", images: "image", galleries: "gallery" };

  function requestAutotag(kind, ids, action) {
    autotag.request = { kind, ids: ids.map(String), action: action || "autotag" };
    autotag.listeners.forEach((fn) => fn());
  }

  // The scenes list (unlike images and galleries) has no way for plugins to add
  // to its ••• menu, so the item goes in when the menu opens with scenes selected.
  function selectedSceneIds() {
    const ids = new Set();
    document.querySelectorAll(".scene-card .card-check:checked, table input[type=checkbox]:checked").forEach((box) => {
      const holder = box.closest(".scene-card, tr");
      const link = holder && holder.querySelector('a[href^="/scenes/"]');
      const m = link && link.getAttribute("href").match(/^\/scenes\/(\d+)/);
      if (m) ids.add(m[1]);
    });
    return [...ids];
  }

  function placeSceneListItem(toggle) {
    {
      // the menu may be rendered next to the button or at the end of the page
      const menu = (toggle.parentElement && toggle.parentElement.querySelector(".dropdown-menu")) ||
        document.querySelector('.dropdown-menu[aria-labelledby="more-menu"]');
      if (!menu) return;
      menu.querySelectorAll(".bt-autotag-list-item").forEach((el) => el.remove());
      if ([...menu.querySelectorAll(".dropdown-item")].some((el) => /^Auto tag selected/.test(el.textContent))) return;
      if (!selectedSceneIds().length) return;
      const item = document.createElement("a");
      item.href = "#";
      item.setAttribute("role", "button");
      item.className = "dropdown-item bg-secondary text-white bt-autotag-list-item";
      item.textContent = "Auto tag selected (from file names)";
      item.addEventListener("click", (e) => {
        e.preventDefault();
        const ids = selectedSceneIds();
        toggle.click(); // close the menu
        if (ids.length) requestAutotag("scene", ids);
      });
      menu.appendChild(item);
    }
  }

  // when the ••• button is tapped (the menu appears a moment later)
  document.addEventListener("click", (e) => {
    const toggle = e.target.closest && e.target.closest("#more-menu");
    if (toggle) [0, 60, 200].forEach((ms) => setTimeout(() => placeSceneListItem(toggle), ms));
  }, true);

  function placeAutotagItems() {
    const m = location.pathname.match(/^\/(scenes|images|galleries)\/(\d+)(?:\/|$)/);
    if (!m) return;
    document.querySelectorAll("#operation-menu").forEach((toggle) => {
      const menu = toggle.parentElement && toggle.parentElement.querySelector(".dropdown-menu");
      if (!menu || menu.querySelector(".bt-autotag-item")) return;
      const item = document.createElement("a");
      item.href = "#";
      item.setAttribute("role", "button");
      item.className = "dropdown-item bg-secondary text-white bt-autotag-item";
      item.textContent = AUTOTAG_ITEM_TEXT;
      item.addEventListener("click", (e) => {
        e.preventDefault();
        toggle.click(); // close the menu
        const now = location.pathname.match(/^\/(scenes|images|galleries)\/(\d+)/);
        if (now) requestAutotag(KIND_BY_PATH[now[1]], [now[2]]);
      });
      const items = [item];
      if (m[1] === "galleries") {
        // copy the gallery's tags, performers and studio to its images
        const copy = document.createElement("a");
        copy.href = "#";
        copy.setAttribute("role", "button");
        copy.className = "dropdown-item bg-secondary text-white bt-autotag-item";
        copy.textContent = GALLERY_COPY_TEXT;
        copy.addEventListener("click", (e) => {
          e.preventDefault();
          toggle.click(); // close the menu
          const now = location.pathname.match(/^\/galleries\/(\d+)/);
          if (now) requestAutotag("gallery", [now[1]], "gallerytags");
        });
        items.push(copy);
      }
      // above Delete, which stays last
      const del = [...menu.querySelectorAll(".dropdown-item")].find((el) => /^delete/i.test(el.textContent.trim()));
      items.forEach((el) => (del ? del.before(el) : menu.appendChild(el)));
    });
  }

  function AutotagHost() {
    const Toast = api.hooks.useToast();
    const me = React.useRef({}).current;
    React.useEffect(() => {
      if (autotag.host) return; // only one host (the nav bar can render twice)
      autotag.host = me;
      placeAutotagItems();
      const obs = new MutationObserver(placeAutotagItems);
      obs.observe(document.body, { childList: true, subtree: true });

      const run = async ({ kind, ids }) => {
        const what = ids.length === 1
          ? (kind === "gallery" ? "this gallery and its images" : `this ${kind}`)
          : `${ids.length} ${kind === "gallery" ? "galleries and their images" : kind + "s"}`;
        const args = { mode: "autotag", kind, ids: ids.join(","), with_images: kind === "gallery" ? "1" : "" };
        try {
          if (ids.length > LIST_LIMIT) {
            await gql("mutation($p: ID!, $d: String, $a: Map) { runPluginTask(plugin_id: $p, description: $d, args_map: $a) }", {
              p: PLUGIN_ID, d: `Better Organizing Tools: auto tag ${ids.length} ${kind}s`, a: args,
            });
            Toast.success(`Auto tagging ${what} in the background. You can follow it under Settings → Tasks.`);
            return;
          }
          Toast.success(`Auto tagging ${what}…`);
          const d = await gql("mutation($p: ID!, $a: Map) { runPluginOperation(plugin_id: $p, args: $a) }", { p: PLUGIN_ID, a: args });
          const r = d.runPluginOperation || {};
          if (!r.changed) {
            Toast.success(`Auto tag: nothing new in the file name${r.items === 1 ? "" : "s"}`);
            return;
          }
          const list = (r.added || []).slice(0, 8).join(", ") + ((r.added || []).length > 8 ? ", …" : "");
          Toast.success(r.items === 1 ? `Auto tag added ${list}` : `Auto tag added ${list} on ${r.changed} of ${r.items} items`);
          // show the new performers/tags without a reload
          const client = api.utils && api.utils.StashService && api.utils.StashService.getClient && api.utils.StashService.getClient();
          if (client && client.refetchQueries) client.refetchQueries({ include: "active" });
        } catch (e) {
          Toast.error(e);
        }
      };
      // copy galleries' tags, performers and studio to their images: a task,
      // as big galleries take a while
      const copyGallery = async (ids) => {
        const what = ids.length === 1 ? "this gallery's" : `${ids.length} galleries'`;
        try {
          await gql("mutation($p: ID!, $d: String, $a: Map) { runPluginTask(plugin_id: $p, description: $d, args_map: $a) }", {
            p: PLUGIN_ID,
            d: `Better Organizing Tools: tag images with ${what} tags, performers & studio`,
            a: { mode: "gallerytags", gallery_ids: ids.join(",") },
          });
          Toast.success(`Tagging images with ${what} tags, performers & studio. You can follow it under Settings → Tasks.`);
        } catch (e) {
          Toast.error(e);
        }
      };
      const fn = () => {
        const req = autotag.request;
        autotag.request = null;
        if (!req || !req.ids.length) return;
        if (req.action === "gallerytags") copyGallery(req.ids);
        else run(req);
      };
      autotag.listeners.add(fn);
      return () => {
        obs.disconnect();
        autotag.listeners.delete(fn);
        autotag.host = null;
        document.querySelectorAll(".bt-autotag-item, .bt-autotag-list-item").forEach((el) => el.remove());
      };
    }, []);
    return null;
  }

  api.patch.after("MainNavBar.UtilityItems", function (...args) {
    const result = args[args.length - 1];
    return h(React.Fragment, null, result, h(AutotagHost));
  });

  for (const [component, kind] of [["FilteredImageList", "image"], ["FilteredGalleryList", "gallery"]]) {
    api.patch.before(component, function (...args) {
      const props = args[0] || {};
      const op = {
        text: "Auto tag selected (from file names)",
        isDisplayed: (result, filter, selectedIds) => !!selectedIds && selectedIds.size > 0,
        onClick: (result, filter, selectedIds) => requestAutotag(kind, [...(selectedIds || [])]),
      };
      const ops = [op];
      if (kind === "gallery")
        ops.push({
          text: "Tag images with their gallery's tags, performers & studio",
          isDisplayed: (result, filter, selectedIds) => !!selectedIds && selectedIds.size > 0,
          onClick: (result, filter, selectedIds) => requestAutotag("gallery", [...(selectedIds || [])], "gallerytags"),
        });
      return [Object.assign({}, props, { extraOperations: [...(props.extraOperations || []), ...ops] }), ...args.slice(1)];
    });
  }

  // ---- title ideas ----------------------------------------------------------
  // Under the Title box of a scene, image or gallery's edit form: titles made
  // from its performers, studio, tags, date and file name (Better Organizing AI
  // adds AI-written ones in a row of its own). Clicking one puts it in the box
  // (still unsaved, like any edit).
  const TITLE_PAGE = /^\/(scenes|images|galleries)\/(\d+)/;
  const KIND_OF = { scenes: "scene", images: "image", galleries: "gallery" };

  function setInputValue(input, value) {
    // React keeps its own copy of the value: go through the native setter
    // and fire "input" so the form sees the change
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }

  function titleIdeas(kind, id) {
    return gql("mutation($p: ID!, $a: Map) { runPluginOperation(plugin_id: $p, args: $a) }", {
      p: PLUGIN_ID,
      a: { mode: "title_ideas", kind, id },
    }).then((d) => d.runPluginOperation || {});
  }

  function mountTitleIdeas(input) {
    const m = location.pathname.match(TITLE_PAGE);
    if (!m) return;
    const kind = KIND_OF[m[1]], id = m[2];
    const row = document.createElement("div");
    row.className = "pts-suggest bt-title-ideas";
    row.dataset.item = kind + ":" + id;
    const label = document.createElement("span");
    label.className = "pts-label";
    label.textContent = "Title ideas";
    const chips = document.createElement("span");
    chips.className = "bt-title-chips";
    const note = document.createElement("span");
    note.className = "pts-ai-note";
    row.append(label, chips, note);
    input.insertAdjacentElement("afterend", row);

    const shown = new Set();
    const add = (titles) =>
      titles.forEach((t) => {
        if (!t || shown.has(t.toLowerCase())) return;
        shown.add(t.toLowerCase());
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pts-chip";
        b.textContent = t;
        b.title = "Click to use this title";
        b.addEventListener("click", () => setInputValue(input, t));
        chips.appendChild(b);
      });

    note.textContent = "…";
    titleIdeas(kind, id)
      .then((r) => {
        add(r.ideas || []);
        note.textContent = (r.ideas || []).length ? "" : "No ideas from its details yet";
      })
      .catch((e) => (note.textContent = "Couldn't load ideas: " + e.message));
  }

  let titleTimer = null;
  new MutationObserver(() => {
    clearTimeout(titleTimer);
    titleTimer = setTimeout(() => {
      const m = location.pathname.match(TITLE_PAGE);
      if (!m) return;
      document.querySelectorAll("form input#title").forEach((input) => {
        const next = input.nextElementSibling;
        if (next && next.classList.contains("bt-title-ideas")) {
          if (next.dataset.item === KIND_OF[m[1]] + ":" + m[2]) return;
          next.remove(); // another item (moved on without leaving the form)
        }
        mountTitleIdeas(input);
      });
    }, 150);
  }).observe(document.body, { childList: true, subtree: true });

  // ---- Settings → Tasks: this plugin's tasks in sections --------------------
  // Stash lists a plugin's tasks one after another. Put a heading above each
  // group that shows / hides its tasks (closed to start with; the page
  // remembers which you opened). The task rows themselves stay where Stash
  // put them, only hidden or shown.
  const TASK_GROUPS = [
    ["hierarchy", "Tag hierarchy", "Sort your tags into groups from a list an AI chat (Gemini, ChatGPT...) makes",
      ["Tag hierarchy: arrange tags from a list",
       "Tag hierarchy: undo the last arrangement"]],
    ["toptags", "Top tags", "Performers, studios and galleries get their most used tags; a studio's items get its tags",
      ["Top tags: tag performers with their top tags",
       "Top tags: tag studios with their top tags",
       "Top tags: tag galleries with their top tags",
       "Top tags: tag studios' items with the studio's tags",
       "Top tags: preview (no changes)",
       "Top tags: preview studio tags on their items (no changes)"]],
    ["titles", "Titles & dates", "Titles and dates from file names",
      ["Titles: fill in titles from file names",
       "Titles: redo titles made from file names",
       "Dates: fill in dates from file names",
       "Titles: preview from file names (no changes)",
       "Dates: preview from file names (no changes)"]],
    ["studios", "Studios", "Studios for the OnlyFans / Fansly / Instagram... account in a scene's file name or links (no AI)",
      ["Studios: find scenes' studios from file names and links"]],
    ["pictures", "Tag pictures", "Give tags a picture from your library",
      ["Tag pictures: give tags without one a picture from your library (by tags)",
       "Tag pictures: give tags that share a picture their own",
       "Tag pictures: give every tag a new one (replaces earlier picks)"]],
    ["descs", "Naming & descriptions", "Naming conventions, account studio names, tag capitalisation and tag descriptions",
      ["Naming: apply to performers, studios, galleries and titles",
       "Naming: capitalise tag names",
       "Naming: rename account studios to the chosen style",
       "Tag descriptions: fill in empty ones",
       "Naming: preview (no changes)",
       "Naming: preview tag capitalisation (no changes)",
       "Naming: preview renaming account studios (no changes)",
       "Tag descriptions: preview on 30 tags (no changes)"]],
    ["tidy", "Galleries", "Gallery images get the gallery's name, tags, performers and studio; numbered series become one gallery",
      ["Gallery images: tag them with the gallery's name",
       "Gallery images: add the gallery's tags, performers and studio",
       "Gallery images: preview the gallery's tags, performers and studio (no changes)",
       "Galleries: combine numbered series"]],
  ];
  const GROUP_OF = new Map();
  TASK_GROUPS.forEach(([key], g) => TASK_GROUPS[g][3].forEach((name) => GROUP_OF.set(name, key)));
  const OPEN_KEY = "bt-task-groups-open";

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
      .filter((h3) => GROUP_OF.has(h3.textContent.trim()))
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
          '<span class="bt-tg-count"></span><span class="bt-tg-help bt-help-link" role="link" tabindex="0">? Help</span><span class="bt-tg-blurb"></span>';
        head.querySelector(".bt-tg-title").textContent = title;
        head.querySelector(".bt-tg-blurb").textContent = blurb;
        const helpUrl = DOCS_BASE + "tasks-reference.md#" + docsAnchor(`Tools: ${title}`);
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
      // keep the heading just above the group's first task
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


  // ---- Settings → Plugins: the settings in sections ------------------------
  // Stash lists plugin settings alphabetically by their internal key; each row's
  // id is plugin-<id>-<key>, so they're put in sections by display order alone
  // (CSS order - Stash's own elements aren't moved), under headings.
  const SETTING_SECTIONS = [
    ["Top tags", ["topTagCount", "minUses", "skipImages", "excludeTags", "noAutoRefresh", "studioTopTags", "galleryTopTags"]],
    ["New items", ["titlesNewItems", "datesNewItems", "autoTagNew", "galleryNameTags", "galleryTagParent"]],
    ["Titles", ["titlesKeepNames", "titlesNoGallery"]],
    ["Tags", ["autoTagPictures", "titleCaseNewTags", "maxSuggestions"]],
    ["Naming", ["namingPerformers", "namingStudios", "namingGalleries", "namingTitles", "namingNew", "titleCaseSpellings"]],
  ];
  function arrangeSettings() {
    const rowOf = (k) => {
      let e = document.getElementById(`plugin-${PLUGIN_ID}-${k}`);
      while (e && e.parentElement && !e.parentElement.classList.contains("plugin-settings")) e = e.parentElement;
      return e && e.parentElement ? e : null;
    };
    const first = rowOf("topTagCount");
    const box = first && first.parentElement;
    if (!box || box.dataset.btArranged === "1") return;
    box.dataset.btArranged = "1";
    box.classList.add("bt-settings-arranged");
    SETTING_SECTIONS.forEach(([title, keys], i) => {
      const head = document.createElement("div");
      head.className = "bt-settings-head";
      head.style.order = String(i * 100);
      head.textContent = title;
      const help = document.createElement("a");
      help.className = "bt-help-link";
      help.href = DOCS_BASE + "settings-reference.md#" + docsAnchor(`Tools: ${title}`);
      help.target = "_blank";
      help.rel = "noopener";
      help.textContent = "? Help";
      help.title = "What these settings do (opens the docs)";
      head.appendChild(help);
      box.appendChild(head);
      keys.forEach((k, j) => {
        const row = rowOf(k);
        if (row) row.style.order = String(i * 100 + j + 1);
      });
    });
    [...box.children].forEach((c) => { if (!c.style.order) c.style.order = "9000"; });
  }

  let groupTimer = null;
  new MutationObserver(() => {
    clearTimeout(groupTimer);
    groupTimer = setTimeout(() => {
      groupTasks();
      ignoreSuggestions();
      arrangeSettings();
    }, 100);
  }).observe(document.body, { childList: true, subtree: true });

  // ---- Settings → Tasks → "Tag hierarchy: arrange tags from a list" --------------------
  // A Stash task can't take pasted text, so that task's button opens this window instead:
  // 1. copy your tags (with a prompt) for an AI chat to sort, 2. paste the outline it gives
  // back, 3. see what would change, then apply. Undo: the task "...undo the last arrangement".
  const OUTLINE_TASK = "Tag hierarchy: arrange tags from a list";
  const ask = (args) => gql("mutation($p: ID!, $a: Map) { runPluginOperation(plugin_id: $p, args: $a) }", { p: PLUGIN_ID, a: args })
    .then((d) => {
      const out = d.runPluginOperation || {};
      if (out.error) throw new Error(out.error);
      return out;
    });
  const OUTLINE_DRAFT = "bt-tag-outline-draft";

  function copyText(text) {
    // (the clipboard needs a secure page - Stash opened at its LAN address isn't one)
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise((resolve, reject) => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand && document.execCommand("copy");
      ta.remove();
      ok ? resolve() : reject(new Error("copying isn't allowed here - use Download instead"));
    });
  }
  function download(text, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function TagOutlineWindow({ onClose }) {
    const { Modal, Button, Form } = api.libraries.Bootstrap;
    const [exp, setExp] = React.useState(null);        // { text, count }
    const [note1, setNote1] = React.useState("");
    const [text, setText] = React.useState(() => { try { return localStorage.getItem(OUTLINE_DRAFT) || ""; } catch (e) { return ""; } });
    const [pv, setPv] = React.useState(null);           // the preview
    const [create, setCreate] = React.useState({});    // tags only in the list, ticked to make
    const [busy, setBusy] = React.useState("");
    const [err, setErr] = React.useState("");
    const [done, setDone] = React.useState(null);
    const plural = (n, w, ws) => `${n} ${n === 1 ? w : ws || w + "s"}`;
    React.useEffect(() => { ask({ mode: "tag_outline_export" }).then(setExp).catch((e) => setErr(e.message)); }, []);
    React.useEffect(() => { try { localStorage.setItem(OUTLINE_DRAFT, text); } catch (e) { /* fine */ } }, [text]);

    const copy = () => exp && copyText(exp.text).then(() => setNote1("Copied - paste it into the AI chat."))
      .catch((e) => setNote1(e.message));
    const check = () => {
      setBusy("check"); setErr(""); setDone(null);
      ask({ mode: "tag_outline_preview", text }).then((p) => { setPv(p); setCreate({}); })
        .catch((e) => { setPv(null); setErr(e.message); }).finally(() => setBusy(""));
    };
    const apply = () => {
      const names = Object.keys(create).filter((k) => create[k]);
      if (!window.confirm(`Move ${plural(pv.moves.length, "tag")} and make ${plural(pv.new_groups.length + names.length, "new tag")}? `
        + "You can undo it with the task \"Tag hierarchy: undo the last arrangement\".")) return;
      setBusy("apply"); setErr("");
      ask({ mode: "tag_outline_apply", text, create: names })
        .then((r) => { setDone(r); setPv(null); })
        .catch((e) => setErr(e.message)).finally(() => setBusy(""));
    };
    const undo = () => {
      setBusy("undo"); setErr("");
      ask({ mode: "tag_outline_undo" }).then((r) => setDone({ undone: r }))
        .catch((e) => setErr(e.message)).finally(() => setBusy(""));
    };
    const list = (items, render) => h("ul", { className: "bt-outline-list" }, items.map((x, i) => h("li", { key: i }, render(x))));
    const section = (title, count, open, body) => count > 0 && h("details", { className: "bt-outline-sec", open },
      h("summary", null, `${title} (${count})`), body);
    const where = (names) => names.length ? names.join(", ") : "top level";

    return h(Modal, { show: true, onHide: busy ? () => {} : onClose, size: "lg", className: "bt-outline" },
      h(Modal.Header, { closeButton: !busy }, h(Modal.Title, null, "Arrange tags from a list")),
      h(Modal.Body, null,
        h("p", { className: "bt-outline-intro" },
          "Sorting hundreds of tags into groups is easier for an AI chat such as Gemini or ChatGPT than by hand. "
          + "Copy your tags out, ask it to sort them, and paste its answer back here. Nothing changes until you press Apply; "
          + "tags the list leaves out keep their place, and nothing is deleted or renamed."),
        h("h6", null, "1. Copy your tags"),
        h("p", { className: "bt-outline-small" }, exp ? `${plural(exp.count, "tag")}, with a prompt that asks for an outline this window can read.`
          : "Reading your tags…"),
        h("div", { className: "bt-outline-btns" },
          h(Button, { variant: "secondary", disabled: !exp, onClick: copy }, "Copy my tags and the prompt"),
          h(Button, { variant: "secondary", disabled: !exp, onClick: () => download(exp.text, "stash-tags.txt") }, "Download as a file")),
        note1 && h("p", { className: "bt-outline-small" }, note1),
        h("h6", null, "2. Paste the sorted list"),
        h(Form.Control, { as: "textarea", rows: 8, value: text, placeholder: "Body\n  Hair\n    Blonde\n    Brunette\nSetting\n  Outdoors",
          onChange: (e) => { setText(e.target.value); setPv(null); setDone(null); } }),
        h("p", { className: "bt-outline-small" },
          "Indented lists, Markdown headings and bullets, \"Body > Hair > Blonde\" paths and \"Hair: Blonde, Brunette\" lines all work."),
        h("div", { className: "bt-outline-btns" },
          h(Button, { variant: "primary", disabled: !text.trim() || !!busy, onClick: check },
            busy === "check" ? "Checking…" : "3. Check what would change")),
        err && h("div", { className: "bt-outline-err text-danger" }, err),
        pv && h("div", { className: "bt-outline-preview" },
          h("p", { className: "bt-outline-sum" },
            `${plural(pv.moves.length, "tag")} would move, ${plural(pv.new_groups.length, "new group")} would be made`
            + ` · ${plural(pv.same, "tag")} already in place · ${plural(pv.left_out_count, "tag")} not in the list stay as they are.`),
          section("Would move", pv.moves.length, true,
            list(pv.moves, (m) => h(React.Fragment, null, h("b", null, m.name), m.listed_as ? ` (listed as ${m.listed_as})` : "",
              ` - ${where(m.from)} → ${where(m.to)}`))),
          section("New groups to make", pv.new_groups.length, false,
            h(React.Fragment, null, h("p", { className: "bt-outline-small" },
              "Made as new tags with Ignore Auto Tag on, so a group like \"Body\" isn't added to files with that word in their name."),
              list(pv.new_groups, (n) => n))),
          section("In the list but not in your Stash", pv.missing.length, true,
            h(React.Fragment, null, h("p", { className: "bt-outline-small" },
              "AI chats sometimes rename or invent tags. These are skipped unless you tick them to be made."),
              list(pv.missing, (n) => h(Form.Check, { type: "checkbox", id: "bt-oc-" + n, label: n, checked: !!create[n],
                onChange: (e) => setCreate((c) => Object.assign({}, c, { [n]: e.target.checked })) })))),
          section("Left out (a tag listed above and below itself)", pv.loops.length, true, list(pv.loops, (n) => n)),
          section("Not in the list - they stay as they are", pv.left_out_count, false,
            h("p", { className: "bt-outline-small" }, pv.left_out.join(", ") + (pv.left_out_count > pv.left_out.length ? " …" : "")))),
        done && !done.undone && h("div", { className: "bt-outline-done" },
          h("p", null, `✓ Done: ${plural(done.moved, "tag")} moved, ${plural(done.created, "new tag")} made.`),
          h(Button, { variant: "secondary", disabled: !!busy, onClick: undo }, busy === "undo" ? "Undoing…" : "Undo it")),
        done && done.undone && h("p", { className: "bt-outline-done" },
          `✓ Undone: ${plural(done.undone.restored, "tag")} back where they were, ${plural(done.undone.removed, "new tag")} removed`
          + (done.undone.kept.length ? ` (kept, in use now: ${done.undone.kept.join(", ")})` : "") + ".")),
      h(Modal.Footer, null,
        h(Button, { variant: "secondary", disabled: !!busy, onClick: onClose }, "Close"),
        pv && h(Button, { variant: "primary", disabled: !!busy || (!pv.moves.length && !Object.values(create).some(Boolean) && !pv.new_groups.length),
          onClick: apply }, busy === "apply" ? "Applying…" : `Apply - move ${plural(pv.moves.length, "tag")}`)));
  }

  function openTagOutline() {
    let host = document.getElementById("bt-outline-host");
    if (!host) {
      host = document.createElement("div");
      host.id = "bt-outline-host";
      document.body.appendChild(host);
    }
    const close = () => { api.ReactDOM.unmountComponentAtNode(host); host.remove(); };
    api.ReactDOM.render(h(TagOutlineWindow, { onClose: close }), host);
  }

  // ---- Settings → Tasks → "Galleries: combine numbered series" ----------------------------
  // Galleries that are parts of one series ("Family Values 1", "... 2") listed; Combine makes one
  // gallery with all their pages and a chapter per part, and tags the parts (they stay). Undo per series.
  const SERIES_TASK = "Galleries: combine numbered series";
  function SeriesWindow({ onClose }) {
    const { Modal, Button, Form } = api.libraries.Bootstrap;
    const [data, setData] = React.useState(null);
    const [err, setErr] = React.useState("");
    const [names, setNames] = React.useState({});    // sig -> name typed
    const [off, setOff] = React.useState({});        // sig -> {gallery id: true} left out
    const [state, setState] = React.useState({});    // sig -> {busy, done (the undo), error, undone}
    const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    React.useEffect(() => { ask({ mode: "series_list" }).then(setData).catch((e) => setErr(e.message)); }, []);
    const set1 = (sig, v) => setState((x) => Object.assign({}, x, { [sig]: Object.assign({}, x[sig], v) }));
    const combine = (sr) => {
      const name = (names[sr.sig] != null ? names[sr.sig] : sr.name).trim();
      const ids = sr.parts.filter((p) => !(off[sr.sig] || {})[p.id]).map((p) => p.id);
      if (!name) return set1(sr.sig, { error: "Give the series a name first." });
      if (ids.length < 2) return set1(sr.sig, { error: "Keep at least two parts to combine." });
      if (!window.confirm(`Make the gallery "${name}" from ${plural(ids.length, "part")}, with a chapter for each?\n\n`
        + "The parts stay as they are, tagged \"Combined into a series\". You can undo it here.")) return;
      set1(sr.sig, { busy: true, error: "" });
      ask({ mode: "series_combine", name, gallery_ids: ids, studio: sr.studio && sr.studio.id, performers: (sr.performers || []).map((p) => p.id) })
        .then((u) => set1(sr.sig, { busy: false, done: u, undone: false }))
        .catch((e) => set1(sr.sig, { busy: false, error: e.message }));
    };
    const undo = (sr) => {
      set1(sr.sig, { busy: true, error: "" });
      ask({ mode: "series_undo", undo: state[sr.sig].done }).then(() => set1(sr.sig, { busy: false, done: null, undone: true }))
        .catch((e) => set1(sr.sig, { busy: false, error: e.message }));
    };
    const busy = Object.values(state).some((x) => x.busy);
    return h(Modal, { show: true, onHide: busy ? () => {} : onClose, size: "lg", className: "bt-outline bt-series" },
      h(Modal.Header, { closeButton: !busy }, h(Modal.Title, null, "Combine numbered series")),
      h(Modal.Body, null,
        h("p", { className: "bt-outline-intro" },
          "Galleries named alike with a part number (\"Family Values 1\", \"Family Values 2\"...). Combining makes one new gallery with all "
          + "their pages in order and a chapter at the start of each part - Stash has no sub-galleries, so chapters stand in for them. "
          + "The parts stay as they are (a gallery made from files would come back anyway), tagged \"Combined into a series\" so you can filter them out."),
        err && h("div", { className: "text-danger" }, err),
        !data && !err && h("p", { className: "bt-outline-small" }, "Looking through your galleries…"),
        data && !data.series.length && h("p", null, `No numbered series among your ${plural(data.galleries, "gallery").replace("gallerys", "galleries")}.`),
        data && data.series.map((sr) => {
          const st = state[sr.sig] || {};
          const left = off[sr.sig] || {};
          const using = sr.parts.filter((p) => !left[p.id]);
          return h("div", { key: sr.sig, className: "card bt-series-card" },
            h("div", { className: "bt-series-covers" }, sr.parts.slice(0, 6).map((p) =>
              h("img", { key: p.id, src: `/gallery/${p.id}/cover`, alt: "", loading: "lazy", title: p.title, className: left[p.id] ? "bt-series-off" : "" }))),
            st.done ? h("div", { className: "bt-outline-done" },
              h("p", null, `✓ Made `, h("a", { href: `/galleries/${st.done.gallery}`, onClick: (e) => { e.preventDefault(); onClose(); window.history.pushState({}, "", `/galleries/${st.done.gallery}`); window.dispatchEvent(new PopStateEvent("popstate")); } },
                names[sr.sig] || sr.name), ` - ${plural(st.done.pages || 0, "page")}, ${plural(st.done.parts || 0, "chapter")}.`
                + ((st.done.mixed || []).length ? ` The pages of ${st.done.mixed.join(", ")} don't sort together, so their chapters start at their first page.` : "")),
              h(Button, { variant: "secondary", size: "sm", disabled: st.busy, onClick: () => undo(sr) }, st.busy ? "Undoing…" : "Undo"))
            : h(React.Fragment, null,
              h(Form.Control, { className: "bt-series-name", value: names[sr.sig] != null ? names[sr.sig] : sr.name, disabled: st.busy,
                onChange: (e) => { const v = e.target.value; setNames((n) => Object.assign({}, n, { [sr.sig]: v })); } }),
              h("div", { className: "bt-outline-small" }, [sr.studio && `Studio: ${sr.studio.name}`, sr.performers.length && `Performers: ${sr.performers.map((p) => p.name).join(", ")}`]
                .filter(Boolean).join(" · ") || "No studio or performers to copy"),
              h("ul", { className: "bt-outline-list bt-series-parts" }, sr.parts.map((p) => h("li", { key: p.id },
                h(Form.Check, { type: "checkbox", id: "bt-sp-" + p.id, checked: !left[p.id], disabled: st.busy,
                  label: `Chapter "${p.chapter}" · ${plural(p.count, "page")} (${p.title})`,
                  onChange: (e) => { const on = e.target.checked; setOff((o) => Object.assign({}, o, { [sr.sig]: Object.assign({}, o[sr.sig], { [p.id]: !on }) })); } })))),
              st.undone && h("p", { className: "bt-outline-small" }, "Undone - the combined gallery is deleted and the parts untagged."),
              st.error && h("p", { className: "text-danger" }, st.error),
              h(Button, { variant: "primary", size: "sm", disabled: st.busy || using.length < 2, onClick: () => combine(sr) },
                st.busy ? "Combining…" : `Combine ${plural(using.length, "part")}`)));
        })),
      h(Modal.Footer, null, h(Button, { variant: "secondary", disabled: busy, onClick: onClose }, "Close")));
  }
  function openSeries() {
    let host = document.getElementById("bt-series-host");
    if (!host) { host = document.createElement("div"); host.id = "bt-series-host"; document.body.appendChild(host); }
    const close = () => { api.ReactDOM.unmountComponentAtNode(host); host.remove(); };
    api.ReactDOM.render(h(SeriesWindow, { onClose: close }), host);
  }

  // these tasks' Run buttons open their window instead of running a task
  document.addEventListener("click", (e) => {
    if (!location.pathname.startsWith("/settings")) return;
    const btn = e.target instanceof Element && e.target.closest(".setting button");
    const h3 = btn && btn.closest(".setting").querySelector(":scope > div > h3");
    const name = h3 && h3.textContent.trim();
    if (name !== OUTLINE_TASK && name !== SERIES_TASK) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (name === OUTLINE_TASK) openTagOutline(); else openSeries();
  }, true);

  // ---- Settings → Plugins: suggestions under "Tags: never add or suggest these" -------------
  // Big tags that look like housekeeping (their name, or that they group
  // other tags; with Better Organizing AI also that their items don't look
  // alike). Tapping one adds it to the setting.
  let ignoreState = null; // { at, list } for this visit to the page
  function ignoreSuggestions() {
    const row = document.getElementById("plugin-" + PLUGIN_ID + "-excludeTags");
    if (!row) {
      ignoreState = null;
      return;
    }
    if (row.querySelector(".bt-ignore-suggest")) return;
    const box = document.createElement("div");
    box.className = "bt-ignore-suggest";
    (row.firstElementChild || row).appendChild(box);
    const load = ignoreState
      ? Promise.resolve(ignoreState.list)
      : gql("mutation($p: ID!, $a: Map) { runPluginOperation(plugin_id: $p, args: $a) }", { p: PLUGIN_ID, a: { mode: "ignore_suggest" } })
          .then((d) => d.runPluginOperation || []);
    load.then((list) => {
      ignoreState = { list };
      render();
    }).catch((e) => (box.textContent = "Couldn't look for housekeeping tags: " + e.message));

    function render() {
      box.innerHTML = "";
      const list = ignoreState.list;
      if (!list.length) return;
      const label = document.createElement("span");
      label.className = "bt-ignore-label";
      label.textContent = "Look like housekeeping:";
      box.appendChild(label);
      list.forEach((t) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pts-chip";
        b.textContent = "+ " + t.name;
        b.title = `On ${t.uses.toLocaleString()} items (${t.share}%) - ${t.why.join("; ")}`;
        b.addEventListener("click", () => add(t.name, b));
        box.appendChild(b);
      });
    }

    async function add(name, button) {
      button.disabled = true;
      try {
        const d = await gql("{ configuration { plugins } }");
        const mine = Object.assign({}, (d.configuration.plugins || {})[PLUGIN_ID] || {});
        const now = String(mine.excludeTags || "").split(",").map((x) => x.trim()).filter(Boolean);
        if (!now.some((x) => x.toLowerCase() === name.toLowerCase())) now.push(name);
        mine.excludeTags = now.join(", ");
        await gql("mutation($p: ID!, $i: Map!) { configurePlugin(plugin_id: $p, input: $i) }", { p: PLUGIN_ID, i: mine });
        ignoreState.list = ignoreState.list.filter((t) => t.name !== name);
        const shown = row.querySelector(".value span");
        if (shown) shown.textContent = mine.excludeTags;
        render();
        // so the page's own copy of the settings has it too (and editing
        // another setting doesn't put the old list back)
        const client = api.utils && api.utils.StashService && api.utils.StashService.getClient && api.utils.StashService.getClient();
        if (client && client.refetchQueries) client.refetchQueries({ include: "active" });
      } catch (e) {
        button.disabled = false;
        button.title = "Couldn't add it: " + e.message;
      }
    }
  }
})();
