"""Better Organizing AI - the tagging helpers that ask a local AI model
(Ollama) or the face helper: AI tags (checked against look-alikes you've
tagged), AI titles, studios and performers from watermarks, faces, and all
of it for new items after a scan. The work is in btt_core.py, which
Better Organizing Tools ships too; this script only picks what to run.
"""
import json
import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import btt_core as c  # noqa: E402

# what's been done, kept by Better Organizing Tools before the AI had a plugin
# of its own: copied over once, so finished work isn't done again
CARRY_OVER = ("ai_done.json", "handle_scan.json")


def carry_over(plugin_dir):
    old = os.path.join(os.path.dirname(os.path.abspath(plugin_dir)), c.BASE_ID)
    for name in CARRY_OVER:
        mine, theirs = os.path.join(plugin_dir, name), os.path.join(old, name)
        if not os.path.exists(mine) and os.path.exists(theirs):
            try:
                shutil.copyfile(theirs, mine)
            except OSError:
                pass


def main():
    if sys.argv[1:2] == ["--night-runner"]:  # the background process for tonight's run
        c.night_runner_main(sys.argv[2])
        return
    if sys.argv[1:2] == ["--tag-review"]:  # Review → Tags on a big library, worked out in the background
        c.PLUGIN_ID = c.AI_ID
        c._plugin_dir = c.base_dir(sys.argv[2])
        c.tag_review_job_main(sys.argv[2])
        return
    if sys.argv[1:2] == ["--semantic-refresh"]:
        c.PLUGIN_ID = c.AI_ID
        c._plugin_dir = c.base_dir(sys.argv[2])
        c.semantic_refresh_job_main(sys.argv[2])
        return
    if sys.argv[1:2] == ["--store-move"]:  # 1.13: the scan records moved into the database, in the background
        c.PLUGIN_ID = c.AI_ID
        c._plugin_dir = c.base_dir(sys.argv[2])
        c.store_move_main(sys.argv[2])
        return
    if sys.argv[1:2] == ["--night-track"]:  # follows tonight's queued jobs, notes how they went
        c.night_track_main(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "night")
        return
    payload = json.loads(sys.stdin.read())
    conn = payload.get("server_connection", {})
    stash = c.Stash(conn)
    args = payload.get("args", {})
    plugin_dir = conn.get("PluginDir") or os.path.dirname(os.path.abspath(__file__))
    c.PLUGIN_ID = c.AI_ID
    c._plugin_dir = c.base_dir(plugin_dir)  # titles made from file names: Better Organizing Tools' record
    mode = args.get("mode")
    read_only_preview = mode in ("text_semantics_preview", "text_semantics_preview_caption_translation")
    if not read_only_preview:
        carry_over(plugin_dir)
    # keep the night runner going when a night option is on (e.g. "Body tags
    # every night" was just turned on, or Stash restarted)
    try:
        cfg = c.settings(stash, None if read_only_preview else plugin_dir)
        if not read_only_preview and c.night_wanted(cfg):
            c.ensure_night_runner(stash, plugin_dir, cfg)
    except Exception:
        pass
    try:
        hook = args.get("hookContext")
        if hook:
            c.run_hook(stash, plugin_dir, hook)
        elif mode == "queued":
            c.run_queued(stash, plugin_dir)
        elif mode == "text_semantics_extract":
            import text_semantics as ts
            # Fail before scanning if this Stash version cannot read and update image custom fields.
            schema = stash.call('{ imageType: __type(name:"Image") { fields { name } } updateType: __type(name:"ImageUpdateInput") { inputFields { name } } }')
            image_fields = {x["name"] for x in schema["imageType"]["fields"]}
            input_fields = {x["name"] for x in schema["updateType"]["inputFields"]}
            if "custom_fields" not in image_fields or "custom_fields" not in input_fields:
                raise c.NotReady("this Stash version does not support Image.custom_fields and imageUpdateInput.custom_fields; upgrade Stash before extracting captions")
            ts.extract_image_text(stash, cfg, plugin_dir, overwrite=cfg.get("overwrite_captions", False))
        elif mode == "text_semantics_evaluate":
            import text_semantics as ts
            ts.evaluate_captions(stash, cfg, plugin_dir)
        elif mode == "text_semantics_preview":
            import text_semantics as ts
            ts.evaluate_captions(stash, cfg, plugin_dir, preview=True, limit=10)
        elif mode == "text_semantics_preview_caption_translation":
            import text_semantics as ts
            ts.preview_caption_translations(stash, cfg, plugin_dir, limit=10)
        elif mode == "text_semantics_feedback":
            import text_semantics as ts
            decisions = args.get("decisions")
            if decisions is None:
                decisions = [{"image_id": args.get("image_id"), "tag_id": args.get("tag_id"),
                              "action": args.get("action")}]
            print(json.dumps({"output": ts.record_feedback(plugin_dir, decisions)}))
        elif mode == "text_semantics_clear_history":
            import text_semantics as ts
            print(json.dumps({"output": ts.clear_feedback(stash, plugin_dir)}))
        elif mode == "text_semantics_clear":
            import text_semantics as ts
            counts = ts.clear_cache(plugin_dir)
            images = stash.call("{ findImages(filter: {per_page: -1}) { images { id custom_fields } } }")["findImages"]["images"]
            cleared = 0
            for image in images:
                fields = image.get("custom_fields") or {}
                if isinstance(fields, list):
                    fields = {x.get("name"): x.get("value") for x in fields if isinstance(x, dict)}
                remove = [k for k in ("caption", "caption_lang", "caption_translated", "text_extracted") if k in fields]
                if remove:
                    stash.call("mutation($input: ImageUpdateInput!) { imageUpdate(input: $input) { id } }",
                        {"input": {"id": image["id"], "custom_fields": {"remove": remove}}})
                    cleared += 1
            c.log("info", "Text semantics cache and Stash caption fields cleared from %d image(s): " % cleared +
                  ", ".join("%s=%d" % x for x in counts.items()))
        elif mode == "ai_untagged":
            c.run_ai(stash, plugin_dir, only_untagged=True)
        elif mode == "ai_all":
            c.run_ai(stash, plugin_dir)
        elif mode == "ai_preview":
            c.run_ai(stash, plugin_dir, preview=True)
        elif mode == "ai_suggest":
            print(json.dumps({"output": c.run_ai_suggest(stash, plugin_dir, args["kind"], args["id"])}))
        elif mode in ("ai_titles_scenes", "ai_titles_images"):
            c.run_ai_titles(stash, plugin_dir, [mode.rsplit("_", 1)[1][:-1]])
        elif mode == "ai_titles_preview":
            c.run_ai_titles(stash, plugin_dir, ["scene", "image"], preview=True, limit=10)
        elif mode == "ai_details":
            c.run_ai_details(stash, plugin_dir)
        elif mode == "ai_details_preview":
            c.run_ai_details(stash, plugin_dir, preview=True, limit=10)
        elif mode == "handle_studios":
            c.run_handle_studios(stash, plugin_dir, use_ai=True)
        elif mode == "handle_studios_preview":
            c.run_handle_studios(stash, plugin_dir, preview=True, limit=10)
        elif mode == "photo_studios_preview":
            c.run_photo_studios(stash, plugin_dir, in_galleries=True, preview=True, limit=10)
        elif mode == "photo_studios":
            c.run_photo_studios(stash, plugin_dir)
        elif mode == "photo_studios_all":
            c.run_photo_studios(stash, plugin_dir, in_galleries=True)
        elif mode == "night_run":
            c.run_night(stash, plugin_dir)
        elif mode in ("typical_preview", "typical_missing", "typical_all"):
            c.run_typical_pictures(stash, plugin_dir, mode.split("_", 1)[1])
        elif mode == "typical_review":  # task: works out what the Tag pictures page shows
            c.run_typical_review(stash, plugin_dir)
        elif mode == "tag_picture_list":
            print(json.dumps({"output": c.run_tag_picture_list(stash, plugin_dir)}))
        elif mode == "tag_picture_use":
            print(json.dumps({"output": c.run_tag_picture_use(stash, plugin_dir, args["tag"], args["where"])}))
        elif mode == "tag_picture_undo":
            print(json.dumps({"output": c.run_tag_picture_undo(stash, plugin_dir, args["tag"])}))
        elif mode == "tag_picture_keep":
            print(json.dumps({"output": c.run_tag_picture_keep(plugin_dir, args["tag"], args["hash"], bool(args.get("keep", True)))}))
        elif mode == "typical_one":
            # Asked by the Tags list (runPluginOperation)
            print(json.dumps({"output": c.run_typical_picture(stash, plugin_dir, args["tag_id"])}))
        elif mode == "looks_scan":
            c.run_look_scan(stash, plugin_dir)
        elif mode == "looks_preview":
            c.run_looks(stash, plugin_dir, preview=True, limit=10)
        elif mode == "looks_untagged":
            c.run_looks(stash, plugin_dir)
        elif mode == "look_suggest":
            print(json.dumps({"output": c.run_look_suggest(stash, plugin_dir, args["kind"], args["id"])}))
        elif mode == "look_suggest_many":
            print(json.dumps({"output": c.run_look_suggest_many(stash, plugin_dir, args["kind"], args.get("ids") or [])}))
        elif mode == "body_preview":
            c.run_body(stash, plugin_dir, preview=True, limit=10)
        elif mode == "body_all":
            c.run_body(stash, plugin_dir)
        elif mode == "body_redo":
            c.run_body(stash, plugin_dir, redo=True)
        elif mode == "faces_learn":
            c.update_face_index(stash, c.settings(stash, plugin_dir), plugin_dir)
        elif mode == "faces_preview":
            c.run_faces(stash, plugin_dir, ["scene", "image"], preview=True, limit=10)
        elif mode in ("faces_scenes", "faces_images"):
            c.run_faces(stash, plugin_dir, [mode.split("_")[1][:-1]])
        elif mode == "faces_scan":
            c.run_face_scan(stash, plugin_dir)
        elif mode == "faces_learn_tagged":
            c.run_face_learn_tagged(stash, plugin_dir)
        elif mode == "faces_duplicates":
            c.run_face_duplicates(stash, plugin_dir)
        elif mode == "look_similar":
            # Asked by Stash Suggestions (runPluginOperation)
            print(json.dumps({"output": c.run_look_similar(stash, plugin_dir, args["kind"], args["id"])}))
        elif mode == "face_similar":
            # Asked by Stash Suggestions (runPluginOperation)
            print(json.dumps({"output": c.run_face_similar(plugin_dir, args["id"])}))
        elif mode == "face_lookalikes":
            print(json.dumps({"output": c.run_face_lookalikes(stash, plugin_dir, args["id"])}))
        elif mode == "face_reject":
            print(json.dumps({"output": c.run_face_reject(plugin_dir, args["performer"], args.get("key"))}))
        elif mode == "studio_perf_review":
            print(json.dumps({"output": c.run_studio_perf_review(stash, plugin_dir, args.get("performer"),
                                                                 int(args.get("limit") or 40), args.get("skip") or [])}))
        elif mode == "studio_perf_create":
            print(json.dumps({"output": c.studio_perf_create(stash, plugin_dir, args["data"])}))
        elif mode == "studio_perf_uncreate":
            print(json.dumps({"output": c.studio_perf_uncreate(stash, args["id"])}))
        elif mode == "studio_perf_answer":
            print(json.dumps({"output": c.studio_perf_answer(plugin_dir, args["key"], bool(args.get("no", True)))}))
        elif mode == "face_review":
            print(json.dumps({"output": c.run_face_review(stash, plugin_dir, args.get("performer"),
                                                          int(args.get("limit") or 40), args.get("skip") or [],
                                                          bool(args.get("favourites")))}))
        elif mode == "tag_review":
            print(json.dumps({"output": c.run_tag_review(stash, plugin_dir, args.get("tag"),
                                                         int(args.get("limit") or 40), args.get("skip") or [],
                                                         fresh=bool(args.get("fresh")), order=args.get("order"))}))
        elif mode == "semantic_review":
            print(json.dumps({"output": c.run_semantic_review(stash, plugin_dir, args.get("tag"),
                                                              int(args.get("limit") or 40), args.get("skip") or [],
                                                              order=args.get("order"),
                                                              refresh_background=bool(args.get("refresh_background")))}))
        elif mode == "semantic_check_review":
            print(json.dumps({"output": c.run_semantic_check_review(
                stash, plugin_dir, int(args.get("limit") or 40), args.get("skip") or [],
                order=args.get("order"), group=args.get("group"))}))
        elif mode == "semantic_refresh_request":
            print(json.dumps({"output": c.request_semantic_refresh(
                stash, plugin_dir, force=bool(args.get("force")))}))
        elif mode == "semantic_tag_states":
            print(json.dumps({"output": c.run_semantic_tag_states(stash, plugin_dir)}))
        elif mode == "semantic_tag_state":
            print(json.dumps({"output": c.run_semantic_tag_state(
                plugin_dir, args.get("tag_id"), args.get("name"), args.get("choice"))}))
        elif mode == "video_scan":
            c.run_video_scan(stash, plugin_dir)
        elif mode == "video_markers":
            print(json.dumps({"output": c.run_video_markers(stash, plugin_dir, args["id"], bool(args.get("fresh")))}))
        elif mode == "marker_picture":
            print(json.dumps({"output": c.run_marker_picture(stash, args["scene"], args["seconds"], args.get("picture"))}))
        elif mode == "video_markers_preview":
            c.run_video_markers_all(stash, plugin_dir, preview=True, limit=5)
        elif mode == "video_markers_redo":
            c.run_video_markers_redo(stash, plugin_dir)
        elif mode == "video_markers_all":
            c.run_video_markers_all(stash, plugin_dir)
        elif mode in ("marker_tags_to_scenes", "marker_tags_to_scenes_preview"):
            c.run_marker_tags_to_scenes(stash, plugin_dir, preview=mode.endswith("preview"))
        elif mode == "face_card_picture":
            print(json.dumps({"output": c.run_face_card_picture(stash, plugin_dir, args["kind"], args["id"], args.get("at"), args.get("emb"))}))
        elif mode == "profile_ideas":
            print(json.dumps({"output": c.run_profile_ideas(stash, plugin_dir, args["id"], args.get("more") or 0)}))
        elif mode in ("item_links", "item_links_preview"):
            c.run_item_links(stash, plugin_dir, preview=mode.endswith("preview"))
        elif mode == "task_check":
            print(json.dumps({"output": c.run_task_check(stash, plugin_dir, args.get("task") or "")}))
        elif mode == "task_add_nightly":
            print(json.dumps({"output": c.run_task_add_nightly(stash, plugin_dir, args.get("task") or "")}))
        elif mode == "add_markers":
            print(json.dumps({"output": c.run_add_markers(stash, args["scene"], args.get("markers") or [])}))
        elif mode == "marker_suggest":
            print(json.dumps({"output": c.run_marker_suggest(stash, plugin_dir, args["scene"], args["start"])}))
        elif mode == "marker_add_manual":
            print(json.dumps({"output": c.run_marker_add_manual(stash, plugin_dir, args["scene"], args["start"], args.get("end"),
                                                                args.get("title"), args.get("trim_prev", True) is not False)}))
        elif mode == "marker_add_undo":
            print(json.dumps({"output": c.run_marker_add_undo(stash, args.get("undo"))}))
        elif mode == "tag_health":
            print(json.dumps({"output": c.run_tag_health(stash, plugin_dir)}))
        elif mode in ("tag_bars", "tag_bars_preview"):
            c.run_tag_bars(stash, plugin_dir, preview=mode == "tag_bars_preview")
        elif mode == "weights_test":
            c.run_weights_test(stash, plugin_dir)
        elif mode == "night_review":
            print(json.dumps({"output": c.run_night_review(stash, plugin_dir, args.get("tag"), int(args.get("limit") or 40),
                                                           args.get("skip") or [], int(args.get("nights") or 1))}))
        elif mode == "night_answer_many":
            print(json.dumps({"output": c.run_night_answer_many(plugin_dir, args.get("pairs") or [], bool(args.get("keep")),
                                                                bool(args.get("undo")))}))
        elif mode == "night_answer":
            print(json.dumps({"output": c.run_night_answer(plugin_dir, args["key"], args["tag"], bool(args.get("keep")),
                                                           bool(args.get("undo")))}))
        elif mode == "tag_find":
            print(json.dumps({"output": c.run_tag_find(stash, plugin_dir, args["tag"], args.get("kinds") or ("scene", "image"),
                                                       int(args.get("limit") or 30), args.get("skip") or [])}))
        elif mode == "tag_teachers":
            print(json.dumps({"output": c.run_tag_teachers(stash, plugin_dir, args["tag"])}))
        elif mode == "health_fix":
            print(json.dumps({"output": c.run_health_fix(stash, plugin_dir, args.get("fix") or {})}))
        elif mode == "rule_items":
            print(json.dumps({"output": c.run_rule_items(stash, plugin_dir, args["tag"])}))
        elif mode in ("face_bars", "face_bars_preview"):
            c.run_face_bars(stash, plugin_dir, preview=mode == "face_bars_preview")
        elif mode == "face_teachers":
            print(json.dumps({"output": c.run_face_teachers(stash, plugin_dir, args["performer"])}))
        elif mode == "tag_explain":
            print(json.dumps({"output": c.run_tag_explain(stash, plugin_dir, args["tag"])}))
        elif mode == "sprite_frames":
            c.run_sprite_frames(stash, plugin_dir, args.get("limit"))
        elif mode == "picture_search":
            print(json.dumps({"output": c.run_picture_search(stash, plugin_dir, args.get("pictures") or [], int(args.get("limit") or 40))}))
        elif mode == "marker_tag_review":
            print(json.dumps({"output": c.run_marker_tag_review(stash, plugin_dir, args.get("tag"), int(args.get("limit") or 40),
                                                                args.get("skip") or [], bool(args.get("fresh")))}))
        elif mode == "pose_review":
            print(json.dumps({"output": c.run_pose_review(stash, plugin_dir, args.get("tag"), int(args.get("limit") or 40),
                                                          args.get("skip") or [], bool(args.get("fresh")))}))
        elif mode == "capabilities":
            print(json.dumps({"output": c.run_capabilities(stash, plugin_dir)}))
        elif mode == "ai_search":
            print(json.dumps({"output": c.run_ai_search(stash, plugin_dir, args.get("text"), args.get("kinds"),
                                                        int(args.get("limit") or 60), args.get("min_aesthetic"))}))
        elif mode == "picture_facts":
            c.run_picture_facts(stash, plugin_dir)
        elif mode == "body_looks":
            c.run_body_looks(stash, plugin_dir)
        elif mode == "body_looks_preview":
            c.run_body_looks(stash, plugin_dir, preview=True)
        elif mode == "screenshot_crop":
            c.run_screenshot_crop(stash, plugin_dir)
        elif mode == "screenshot_crop_preview":
            c.run_screenshot_crop(stash, plugin_dir, preview=True)
        elif mode == "screenshot_restore":
            c.run_screenshot_restore(stash, plugin_dir)
        elif mode == "better_pictures":
            c.run_better_pictures(stash, plugin_dir)
        elif mode == "better_tag_pictures":
            c.run_better_pictures(stash, plugin_dir, what=("tags",))
        elif mode == "better_marker_pictures":
            c.run_better_pictures(stash, plugin_dir, what=("markers",))
        elif mode == "better_pictures_preview":
            c.run_better_pictures(stash, plugin_dir, preview=True, limit=40)
        elif mode == "pose_scan":
            c.run_pose_scan(stash, plugin_dir)
        elif mode == "gallery_chapters":
            print(json.dumps({"output": c.run_gallery_chapters(stash, plugin_dir, args["id"])}))
        elif mode == "tag_review_answer":
            print(json.dumps({"output": c.run_tag_review_answer(plugin_dir, args["key"], args["tag"], bool(args.get("no", True)))}))
        elif mode == "new_performers":
            print(json.dumps({"output": c.run_new_performers(stash, plugin_dir, int(args.get("limit") or 30), args.get("skip") or [],
                                                             fresh=bool(args.get("fresh")))}))
        elif mode == "new_perf_read":
            print(json.dumps({"output": c.run_new_perf_read(stash, plugin_dir, args.get("keys") or [])}))
        elif mode == "check":
            print(json.dumps({"output": c.run_check(stash, plugin_dir, int(args.get("limit") or 40), args.get("skip") or [],
                                                    fresh=bool(args.get("fresh")), group=args.get("group"),
                                                    only=args.get("only"))}))
        elif mode == "check_keep_many":
            print(json.dumps({"output": c.run_check_keep_many(plugin_dir, args.get("pairs") or [], bool(args.get("keep", True)))}))
        elif mode == "check_answer":
            print(json.dumps({"output": c.run_check_answer(plugin_dir, args["key"], args["what"], bool(args.get("keep", True)))}))
        elif mode == "review_no_many":
            print(json.dumps({"output": c.run_review_no_many(plugin_dir, args.get("kind"), args.get("pairs") or [], bool(args.get("no", True)))}))
        elif mode == "new_perf_lookalikes":
            print(json.dumps({"output": c.run_new_perf_lookalikes(plugin_dir, args.get("faces") or [])}))
        elif mode == "new_perf_answer":
            print(json.dumps({"output": c.run_new_perf_answer(plugin_dir, args.get("keys") or [], bool(args.get("no", True)))}))
        elif mode == "studio_review":
            print(json.dumps({"output": c.run_studio_review(stash, plugin_dir, int(args.get("limit") or 30), args.get("skip") or [],
                                                             kinds=args.get("kinds"))}))
        elif mode == "studio_apply":
            print(json.dumps({"output": c.run_studio_apply(stash, plugin_dir, args.get("action"), args.get("data"))}))
        elif mode == "studio_undo":
            print(json.dumps({"output": c.run_studio_undo(stash, plugin_dir, args.get("undo") or {})}))
        elif mode == "gallery_review":
            print(json.dumps({"output": c.run_gallery_review(stash, plugin_dir, int(args.get("limit") or 30), args.get("skip") or [],
                                                             kinds=args.get("kinds"), fresh=bool(args.get("fresh")))}))
        elif mode == "gallery_apply":
            print(json.dumps({"output": c.run_gallery_apply(stash, plugin_dir, args.get("action"), args.get("data"))}))
        elif mode == "gallery_undo":
            print(json.dumps({"output": c.run_gallery_undo(stash, plugin_dir, args.get("undo") or {})}))
        elif mode == "tag_groups":
            print(json.dumps({"output": c.run_tag_groups(stash, plugin_dir, int(args.get("limit") or 30), args.get("skip") or [],
                                                         fresh=bool(args.get("fresh")))}))
        elif mode == "semantic_tag_groups":
            print(json.dumps({"output": c.run_tag_groups(stash, plugin_dir, int(args.get("limit") or 30), args.get("skip") or [],
                                                         fresh=bool(args.get("fresh")), semantic_only=True)}))
        elif mode == "perf_pairs":
            print(json.dumps({"output": c.run_perf_pairs(stash, plugin_dir, int(args.get("limit") or 30), args.get("skip") or [])}))
        elif mode == "tag_pairs":
            print(json.dumps({"output": c.run_tag_pairs(stash, plugin_dir, int(args.get("limit") or 30), args.get("skip") or [])}))
        elif mode == "semantic_tag_pairs":
            print(json.dumps({"output": c.run_semantic_tag_pairs(
                stash, plugin_dir, int(args.get("limit") or 30), args.get("skip") or [], order=args.get("order"))}))
        elif mode == "tag_tidy_apply":
            print(json.dumps({"output": c.run_tag_tidy_apply(stash, plugin_dir, args.get("action"), args.get("data"))}))
        elif mode == "tag_tidy_undo":
            print(json.dumps({"output": c.run_tag_tidy_undo(stash, plugin_dir, args.get("undo") or {})}))
        elif mode == "diagnose":
            print(json.dumps({"output": c.run_diagnose(stash, plugin_dir)}))
        elif mode == "diagnose_models":
            print(json.dumps({"output": c.run_diagnose_models(stash, plugin_dir)}))
        elif mode == "diagnose_files":
            print(json.dumps({"output": c.run_diagnose_files(stash, plugin_dir)}))
        elif mode == "find_ollama":
            print(json.dumps({"output": c.run_find_ollama(stash, plugin_dir)}))
        elif mode == "diagnose_ai":
            print(json.dumps({"output": c.run_diagnose_ai(stash, plugin_dir)}))
        elif mode == "store_check":
            c.run_store_check(plugin_dir)
        elif mode == "store_move":
            c.run_store_move(plugin_dir)
        elif mode == "store_export":
            c.store_export_json(plugin_dir)
        elif mode == "diagnose_log":
            res = c.run_diagnose(stash, plugin_dir)
            mark = {"ok": "OK  ", "warn": "WARN", "fail": "FAIL", "info": "INFO"}
            for ch in res["checks"]:
                c.log("warning" if ch["status"] in ("warn", "fail") else "info",
                      f"[{mark[ch['status']]}] {ch['group']} - {ch['title']}: {ch['detail']}" + (f" -> {ch['fix']}" if ch["fix"] else ""))
            bad = sum(1 for ch in res["checks"] if ch["status"] == "fail")
            c.log("info", f"Setup check done: {bad} problem(s). The Setup & troubleshooting page (/ai-setup) shows the same, with fixes.")
        elif mode == "face_unreject":
            print(json.dumps({"output": c.run_face_unreject(plugin_dir, args["performer"], args.get("key"))}))
        elif mode == "face_confirm":
            print(json.dumps({"output": c.run_face_confirm(plugin_dir, args["performer"], args.get("emb"))}))
        elif mode == "face_suggest":
            print(json.dumps({"output": c.run_face_suggest(stash, plugin_dir, args["kind"], args["id"])}))
        elif mode == "perf_details":
            c.run_performer_details(stash, plugin_dir)
        elif mode == "perf_details_preview":
            c.run_performer_details(stash, plugin_dir, preview=True, limit=10)
        elif mode == "perf_details_one":
            print(json.dumps({"output": c.run_performer_details_one(stash, plugin_dir, args["id"])}))
        elif mode == "cover_ideas":
            print(json.dumps({"output": c.run_cover_ideas(stash, plugin_dir, args["id"], args.get("more") or 0)}))
        elif mode == "cover_use":
            print(json.dumps({"output": c.run_cover_use(stash, plugin_dir, args["id"], args["at"], args.get("stitch"))}))
        elif mode == "cover_undo":
            print(json.dumps({"output": c.run_cover_undo(stash, plugin_dir, args["id"])}))
        elif mode == "video_model_get":
            c.run_get_video_model(stash, plugin_dir)
        elif mode == "better_covers":
            c.run_better_covers(stash, plugin_dir)
        elif mode == "better_covers_preview":
            c.run_better_covers(stash, plugin_dir, preview=True, limit=10)
        elif mode == "restore_covers":
            c.run_restore_covers(stash, plugin_dir)
        elif mode == "nightly_jobs":
            c.run_nightly_jobs(stash, plugin_dir)
        elif mode == "after_scan_jobs":
            c.run_job_list(stash, plugin_dir, "scan")
        elif mode == "nightly_info":
            print(json.dumps({"output": c.run_nightly_info(stash, plugin_dir)}))
        elif mode == "nightly_save":
            print(json.dumps({"output": c.run_nightly_save(stash, plugin_dir, args.get("data"))}))
        elif mode == "details_ideas":
            print(json.dumps({"output": c.run_details_ideas(stash, plugin_dir, args["kind"], args["id"])}))
        elif mode == "title_ideas":
            print(json.dumps({"output": c.run_title_ideas(stash, plugin_dir, args["kind"], args["id"], True)}))
        else:
            raise RuntimeError(f'unknown task "{mode}"')
    except c.NotReady as e:  # something to do first (e.g. a scan): a short note, no traceback
        c.log("info", f"Better Organizing AI Add-on: {e}")
        print(json.dumps({"error": str(e)}))
    except Exception as e:
        c.log("error", f"Better Organizing AI Add-on failed: {e}")
        raise


if __name__ == "__main__":
    c.plugin_io()
    try:
        main()
    finally:
        c.plugin_done()
