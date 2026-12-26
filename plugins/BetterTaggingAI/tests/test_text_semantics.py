import pathlib
import sys
import contextlib
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import text_semantics as ts


class FakeStash:
    def call(self, query, variables=None):
        return {"findTags": {"tags": [{"id": "1", "name": "tattoo", "aliases": ["ink"]}]}}


class FakeImageStash:
    def __init__(self, custom_fields=None):
        self.custom_fields = custom_fields or {}
        self.mutations = []

    def call(self, query, variables=None):
        if "count" in query:
            return {"findImages": {"count": 1}}
        if "findImages" in query:
            return {"findImages": {"images": [{"id": "7", "custom_fields": self.custom_fields,
                "visual_files": [{"path": x, "basename": x} for x in ("a", "b", "c", "d")]}]}}
        self.mutations.append(variables["input"])
        return {"imageUpdate": {"id": "7"}}


class FakeEvalStash:
    def __init__(self):
        self.caption = "same caption"

    def call(self, query, variables=None):
        if "findTags" in query:
            return {"findTags": {"tags": [{"id": "1", "name": "tattoo", "aliases": ["ink"]}]}}
        if "count" in query:
            return {"findImages": {"count": 1}}
        return {"findImages": {"images": [{"id": "7", "title": "test", "tags": [],
            "custom_fields": {"caption": self.caption, "caption_lang": "en"}, "visual_files": []}]}}


class TextSemanticsTests(unittest.TestCase):
    def setUp(self):
        ts._MODEL_DIGEST_MEMORY.clear()
        ts._TAG_MEMORY.clear()
        ts._VECTOR_MEMORY.clear()
        self.temp = tempfile.TemporaryDirectory()
        self.plugin_dir = self.temp.name
        self.cfg = {"ai": {"url": "http://ollama", "model": "judge:latest"},
                    "embedding_model": "embed:latest", "sound_alike_top_k": 20,
                    "tag_matching_language": "en"}

    def tearDown(self):
        self.temp.cleanup()

    def test_clear_cache_keeps_tag_vectors(self):
        db = ts._db(self.plugin_dir)
        db.execute("INSERT INTO extraction(item_id,text) VALUES('1','caption')")
        db.execute("INSERT INTO textless(item_id,fingerprint,model) VALUES('2','f','vision')")
        db.execute("INSERT INTO translations(hash,target,text) VALUES('h','en','caption')")
        db.execute("INSERT INTO evaluated(item_id,hash,model,digest) VALUES('1','h','judge','d')")
        db.execute("INSERT INTO suggestions(item_id,tag_id,tier) VALUES('1','2','good')")
        db.execute("INSERT INTO vectors(key,digest,dim,prefix,data) VALUES('v','d',1,'p',x'00000000')")
        db.commit(); db.close()
        counts = ts.clear_cache(self.plugin_dir)
        self.assertEqual(counts["extraction"], 1)
        db = ts._db(self.plugin_dir)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM suggestions").fetchone()[0], 0)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM vectors").fetchone()[0], 1)
        db.close()

    @patch("text_semantics._embed")
    @patch("text_semantics._json")
    def test_match_validates_judged_ids_and_keeps_tier(self, mock_json, mock_embed):
        mock_json.side_effect = [
            {"digest": "digest-a"},
            {"response": '{"matches":[{"id":"1","tier":"good","rationale":"Visible word"},{"id":"999","tier":"strong"},{"id":"1","tier":"weak"}]}'},
        ]
        mock_embed.side_effect = [[[1.0, 0.0]], [[0.9, 0.1], [0.8, 0.2]]]
        got = ts.match_text(FakeStash(), self.cfg, self.plugin_dir, "tattoo text", "en", item_key="image:5")
        self.assertEqual(len(got), 1)
        self.assertEqual(got[0]["sound_alike_tier"], "good")
        self.assertEqual(got[0]["rationale"], "Visible word")
        self.assertEqual(got[0]["digest"], "digest-a")
        self.assertGreaterEqual(ts.last_stage_timings()["judge"], 0)

    def test_text_is_nfc_normalized(self):
        self.assertEqual(ts._text("e\u0301"), "é")

    def test_chunks_overlap(self):
        chunks = ts._text_chunks("x" * 2700, size=1200, overlap=180)
        self.assertGreaterEqual(len(chunks), 3)
        self.assertTrue(chunks[0][-180:] == chunks[1][:180])

    def test_png_dimensions_and_downscale_threshold(self):
        small = b"\x89PNG\r\n\x1a\n" + b"\0" * 8 + (1200).to_bytes(4, "big") + (800).to_bytes(4, "big")
        self.assertEqual(ts._image_dimensions(small), (1200, 800))
        unchanged, did_resize = ts._downscale_image(None, small, 2048)
        self.assertIs(unchanged, small)
        self.assertFalse(did_resize)

    @patch("text_semantics.subprocess.run")
    def test_large_image_downscales_to_configured_long_edge(self, run):
        import btt_core
        large = b"\x89PNG\r\n\x1a\n" + b"\0" * 8 + (6000).to_bytes(4, "big") + (4000).to_bytes(4, "big")
        run.return_value = type("Proc", (), {"returncode": 0, "stdout": b"smaller-png", "stderr": b""})()
        with patch.object(btt_core, "ffmpeg_path", return_value="ffmpeg"):
            resized, did_resize = ts._downscale_image(FakeEvalStash(), large, 1600)
        self.assertEqual(resized, b"smaller-png")
        self.assertTrue(did_resize)
        command = run.call_args.args[0]
        self.assertIn("scale=w='min(1600,iw)':h='min(1600,ih)':force_original_aspect_ratio=decrease", command)

    @patch("text_semantics._downscale_image", side_effect=lambda _stash, data, _max: (data, False))
    @patch("text_semantics._image_bytes")
    @patch("text_semantics._json")
    def test_extraction_reads_each_file_isolates_failures_and_deduplicates_text(self, mock_json, mock_bytes, _mock_downscale):
        mock_bytes.side_effect = [(b"one", "f1"), (b"one", "f1"), (b"two", "f2"), RuntimeError("bad file")]
        mock_json.side_effect = [
            {"response": '{"text":"First word","language":"en"}'},
            {"response": '{"text":"Deux mots","language":"fr"}'},
        ]
        stash = FakeImageStash()
        got = ts.extract_image_text(stash, {"ai": {"url": "http://ollama", "model": "judge"}, "vision_model": "vision"}, self.plugin_dir)
        self.assertEqual(got["done"], 1)
        self.assertEqual(got["failed"], 1)
        fields = stash.mutations[0]["custom_fields"]["partial"]
        self.assertEqual(fields["caption"], "First word\n\nDeux mots")
        self.assertEqual(fields["caption_lang"], "mul")

    @patch("text_semantics._downscale_image", side_effect=lambda _stash, data, _max: (data, False))
    @patch("text_semantics._image_bytes", return_value=(b"same", "fingerprint"))
    @patch("text_semantics._json", return_value={"response": '{"text":"","language":"en"}'})
    def test_textless_cache_uses_file_fingerprint_and_model_and_keeps_existing_caption(self, mock_json, _mock_bytes, _mock_downscale):
        stash = FakeImageStash({"caption": "keep this"})
        cfg = {"ai": {"url": "http://ollama", "model": "judge"}, "vision_model": "vision"}
        ts.extract_image_text(stash, cfg, self.plugin_dir, overwrite=True)
        ts.extract_image_text(stash, cfg, self.plugin_dir, overwrite=True)
        self.assertEqual(mock_json.call_count, 1)
        self.assertEqual(stash.mutations, [])
        cfg["vision_model"] = "vision-next"
        ts.extract_image_text(stash, cfg, self.plugin_dir, overwrite=True)
        self.assertEqual(mock_json.call_count, 2)

    @patch("text_semantics._embed")
    @patch("text_semantics._json")
    def test_translation_is_cached_and_embedded_with_original(self, mock_json, mock_embed):
        mock_json.side_effect = [
            {"digest": "d"}, {"response": "tattoo"},
            {"response": '{"matches":[{"id":"1","tier":"strong","rationale":"Text says tattoo"}]}'},
        ]
        mock_embed.side_effect = [[[1.0, 0.0]], [[0.8, 0.2], [0.9, 0.1]], [[0.9, 0.1]]]
        result = ts.match_text(FakeStash(), self.cfg, self.plugin_dir, "日本語の文字", "ja", item_key="image:7")
        self.assertEqual(result[0]["sound_alike_tier"], "strong")
        translations = [call.args[2] for call in mock_embed.call_args_list]
        self.assertIn(["classification: tattoo"], translations)
        self.assertEqual(mock_json.call_args_list[1].args[0], "http://ollama/api/generate")
        db = ts._db(self.plugin_dir)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM translations").fetchone()[0], 1)
        db.close()

    @patch("text_semantics.match_text")
    @patch("text_semantics._model_digest", side_effect=lambda _url, model: model + "-digest")
    @patch("text_semantics._embed", return_value=[[1.0, 0.0]])
    def test_evaluated_cache_skips_only_semantic_work_and_invalidates(self, _embed, _digest, match):
        import btt_core
        stash = FakeEvalStash()
        cfg = dict(self.cfg)
        cfg["ai"] = dict(self.cfg["ai"])
        with patch.object(btt_core, "tag_lookup", return_value=({"1": "tattoo"}, set())), \
             patch.object(btt_core, "locked_tag_review_not", side_effect=lambda _p: contextlib.nullcontext({})), \
             patch.object(btt_core, "removed_tags", return_value=set()), \
             patch.object(btt_core, "implied_tags", return_value=set()), \
             patch.object(btt_core, "load_look_index") as look_analysis:
            match.return_value = [ts.SemanticTagMatch(id="1", name="tattoo", sound_alike_tier="good", rationale="shown",
                language="en", model="judge:latest", embedding_model="embed:latest", digest="d", cosine=.8)]
            ts.evaluate_captions(stash, cfg, self.plugin_dir)
            ts.evaluate_captions(stash, cfg, self.plugin_dir)
            self.assertEqual(match.call_count, 1)
            stash.caption = "caption changed"
            ts.evaluate_captions(stash, cfg, self.plugin_dir)
            self.assertEqual(match.call_count, 2)
            cfg["ai"]["model"] = "judge-next:latest"
            ts.evaluate_captions(stash, cfg, self.plugin_dir)
            self.assertEqual(match.call_count, 3)
            look_analysis.assert_not_called()
        self.assertFalse(pathlib.Path(self.plugin_dir, "ai_done.json").exists())


if __name__ == "__main__":
    unittest.main()
