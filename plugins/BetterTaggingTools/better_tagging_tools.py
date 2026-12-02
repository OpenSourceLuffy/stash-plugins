"""Better Organizing Tools - tagging helpers without AI (see btt_core.py).

The work is in btt_core.py, which Better Organizing AI ships too; this script
only picks what to run.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import btt_core as c  # noqa: E402


def main():
    payload = json.loads(sys.stdin.read())
    conn = payload.get("server_connection", {})
    stash = c.Stash(conn)
    args = payload.get("args", {})
    plugin_dir = conn.get("PluginDir") or os.path.dirname(os.path.abspath(__file__))
    c.PLUGIN_ID = c.BASE_ID
    c._plugin_dir = plugin_dir
    mode = args.get("mode")
    try:
        hook = args.get("hookContext")
        if hook:
            c.run_hook(stash, plugin_dir, hook)
        elif mode in ("account_names", "account_names_preview"):
            c.run_account_studio_names(stash, plugin_dir, preview=mode == "account_names_preview")
        elif mode == "queued":
            c.run_queued(stash, plugin_dir)
        elif mode == "bulktag":
            c.run_bulktag(stash, args)
        elif mode == "gallerynames":
            c.run_gallery_all(stash, plugin_dir)
        elif mode in ("gallerytags", "gallerytags_preview"):
            ids = [i for i in str(args.get("gallery_ids") or "").split(",") if i]
            c.run_gallery_tags_to_images(stash, plugin_dir, preview=mode == "gallerytags_preview", gallery_ids=ids or None)
        elif mode in ("studiotags", "studiotags_preview"):
            split = lambda key: [i for i in str(args.get(key) or "").split(",") if i]
            c.run_studio_tags_to_items(stash, plugin_dir, preview=mode == "studiotags_preview",
                                       studio_ids=split("studio_ids") or None, tag_ids=split("tag_ids") or None,
                                       kinds=split("kinds") or None)
        elif mode == "studiotagplan":
            # Asked by the studio page (runPluginOperation)
            print(json.dumps({"output": c.studio_tag_plan(stash, plugin_dir, args["studio_id"])}))
        elif mode in ("tagdescs", "tagdescs_preview"):
            c.run_tag_descriptions(stash, plugin_dir, preview=mode == "tagdescs_preview",
                                   limit=30 if mode == "tagdescs_preview" else None)
        elif mode == "ignore_suggest":
            # Asked by the settings page (runPluginOperation)
            print(json.dumps({"output": c.ignore_suggestions(stash, plugin_dir)}))
        elif mode == "tagpictures":
            c.run_tag_pictures(stash, plugin_dir)
        elif mode == "uniquepictures":
            c.run_unique_pictures(stash, plugin_dir)
        elif mode == "newpictures":
            c.run_new_pictures(stash, plugin_dir)
        elif mode == "newpicture":
            print(json.dumps({"output": c.run_new_picture(stash, plugin_dir, args["tag_id"])}))
        elif mode == "frame":
            print(json.dumps({"output": c.run_frame(stash, args)}))
        elif mode == "titlecase":
            c.run_title_case(stash, dry_run=False)
        elif mode == "titlecase_preview":
            c.run_title_case(stash, dry_run=True)
        elif mode in ("naming", "naming_preview"):
            c.run_naming(stash, plugin_dir, preview=mode.endswith("preview"))
        elif mode == "handle_studios_text":
            c.run_handle_studios(stash, plugin_dir, use_ai=False)
        elif mode == "title_ideas":
            print(json.dumps({"output": c.run_title_ideas(stash, plugin_dir, args["kind"], args["id"], False)}))
        elif mode in ("retitles", "retitles_preview"):
            c.run_redo_titles(stash, preview=mode == "retitles_preview")
        elif mode in ("titles", "titles_preview"):
            c.run_titles(stash, preview=mode == "titles_preview")
        elif mode in ("dates", "dates_preview"):
            c.run_dates(stash, preview=mode == "dates_preview")
        elif mode == "autotag":
            ids = [i for i in str(args.get("ids") or "").split(",") if i]
            result = c.run_autotag_items(stash, plugin_dir, args["kind"], ids, bool(args.get("with_images")))
            print(json.dumps({"output": result}))
        elif mode == "tag_outline_export":  # (the Tag hierarchy window)
            print(json.dumps({"output": c.run_tag_outline_export(stash)}))
        elif mode == "tag_outline_preview":
            print(json.dumps({"output": c.run_tag_outline_preview(stash, args.get("text") or "")}))
        elif mode == "tag_outline_apply":
            print(json.dumps({"output": c.run_tag_outline_apply(stash, plugin_dir, args.get("text") or "", args.get("create") or [])}))
        elif mode == "tag_outline_undo":
            out = c.run_tag_outline_undo(stash, plugin_dir)
            print(json.dumps({"output": out}))
        elif mode == "series_list":  # (the "combine numbered series" window)
            print(json.dumps({"output": c.run_series_list(stash, plugin_dir)}))
        elif mode == "series_combine":
            print(json.dumps({"output": c.combine_series(stash, plugin_dir, args.get("name"), args.get("gallery_ids") or [],
                                                         args.get("studio"), args.get("performers") or [])}))
        elif mode == "series_undo":
            print(json.dumps({"output": c.series_undo(stash, plugin_dir, args.get("undo") or {})}))
        elif mode == "series_open":
            c.log("info", "Galleries: open Settings → Tasks → Better Organizing Tools → \"Galleries: combine numbered series\" "
                          "and press its button - it opens a window listing the series it found.")
        elif mode == "tag_outline_open":  # (the task run some other way than its button: say where it is)
            c.log("info", "Tag hierarchy: open Settings → Tasks → Better Organizing Tools → \"Tag hierarchy: arrange tags from a list\" "
                          "and press its button - the window it opens takes the list you paste in.")
        elif mode == "gallerytagids":
            # Asked by the page (runPluginOperation): tags that are just a
            # gallery's name, so suggestions can leave them out
            print(json.dumps({"output": sorted(c.gallery_only_tag_ids(stash, plugin_dir), key=int)}))
        elif mode in ("apply_studios", "apply_galleries"):
            c.run_all(stash, plugin_dir, dry_run=False, owners=(mode.split("_")[1],))
        elif mode == "dryrun_all":
            c.run_all(stash, plugin_dir, dry_run=True, owners=("performers", "studios", "galleries"))
        elif mode in (None, "apply", "dryrun"):
            c.run_all(stash, plugin_dir, dry_run=mode == "dryrun")
        else:
            raise RuntimeError(f'unknown task "{mode}" (AI tasks are in the Better Organizing AI plugin)')
    except c.NotReady as e:  # something to do first (e.g. a scan): a short note, no traceback
        c.log("info", f"Better Organizing Tools: {e}")
        print(json.dumps({"error": str(e)}))
    except Exception as e:
        c.log("error", f"Better Organizing Tools failed: {e}")
        raise


if __name__ == "__main__":
    c.plugin_io()
    try:
        main()
    finally:
        c.plugin_done()
