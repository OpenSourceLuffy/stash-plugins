import contextlib
import pathlib
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import text_semantics as ts


class FakeStash:
    url = "fake://stash"

    def __init__(self, images=None):
        self.images = images or []
        self.mutations = []

    def call(self, query, variables=None):
        if "findTags" in query:
            return {"findTags": {"tags": [
                {"id": "1", "name": "tattoo", "aliases": ["ink"]},
                {"id": "2", "name": "animal", "aliases": []},
            ]}}
        if "count" in query:
            return {"findImages": {"count": len(self.images)}}
        if "findImages" in query:
            return {"findImages": {"images": self.images}}
        self.mutations.append(variables["input"])
        return {"imageUpdate": {"id": "1"}}


def _image(iid, caption, tags=()):
    return {"id": str(iid), "title": "image %s" % iid,
            "tags": [{"id": str(t), "name": "tag %s" % t} for t in tags],
            "custom_fields": {"caption": caption, "caption_lang": "", "text_extracted": "true"},
            "visual_files": []}


class TextSemanticsTests(unittest.TestCase):
    def setUp(self):
        ts._MODEL_DIGEST_MEMORY.clear()
        ts._TAG_MEMORY.clear()
        self.temp = tempfile.TemporaryDirectory()
        self.plugin_dir = self.temp.name
        self.cfg = {"ai": {"url": "http://ollama", "model": "unused:latest"},
                    "embedding_model": "embed:latest", "sound_alike_w_max": 0.35,
                    "sound_alike_shrinkage_k": 5, "sound_alike_min_caption_chars": 30,
                    "sound_alike_medium_threshold": 0.35, "sound_alike_high_threshold": 0.45,
                    "max_suggestions_per_image": 3}

    def tearDown(self):
        self.temp.cleanup()

    def test_clear_cache_removes_cached_vectors_and_suggestions(self):
        db = ts._db(self.plugin_dir)
        try:
            db.execute("INSERT INTO extraction(item_id,text) VALUES('1','caption')")
            db.execute("INSERT INTO textless(item_id,fingerprint,model) VALUES('2','f','rapidocr')")
            db.execute("INSERT INTO evaluated(item_id,hash,model,digest) VALUES('1','h','old','d')")
            db.execute("INSERT INTO suggestions(item_id,tag_id,tier) VALUES('1','2','High')")
            db.execute("INSERT INTO text_embeddings VALUES('tag','tag-hash','tag-hash','embed','d',2,?,x'0000803f00000000')",
                       (ts._EMBED_PREFIX_VERSION,))
            for kind in ("caption_raw", "caption"):
                db.execute("INSERT INTO text_embeddings VALUES(?,?,?,?,?,?,?,x'0000803f00000000')",
                           (kind, "1", "caption-hash", "embed", "d", 2, ts._EMBED_PREFIX_VERSION))
            db.commit()
        finally:
            db.close()
        counts = ts.clear_cache(self.plugin_dir)
        self.assertEqual(counts["caption_embeddings"], 3)
        db = ts._db(self.plugin_dir)
        try:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM suggestions").fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM text_embeddings").fetchone()[0], 0)
        finally:
            db.close()

    def test_image_caption_embedding_cache_keeps_legacy_key_and_reuses_vector(self):
        db = ts._db(self.plugin_dir)
        try:
            document = ts._text_document("image_caption", "42", "caption text")
            with patch.object(ts, "_embed_pending", return_value=[("42", ts._unit_vector([1, 0]))]) as embed:
                vectors, inserted = ts._ensure_vector_cache(db, "http://ollama", None,
                    [document], "embed", "digest", 2)
                self.assertEqual(inserted, 1)
                self.assertEqual(vectors["42"], [ts._unit_vector([1, 0])])
                cached, inserted = ts._ensure_vector_cache(db, "http://ollama", None,
                    [document], "embed", "digest", 2)
                self.assertEqual(inserted, 0)
                self.assertEqual(cached["42"], vectors["42"])
                embed.assert_called_once()
            self.assertEqual(db.execute("SELECT kind,item_key FROM text_embeddings").fetchone(),
                             ("caption_raw", "42"))
        finally:
            db.close()

    def test_legacy_gemma_suggestions_are_hidden_until_evaluation_replaces_them(self):
        db = ts._db(self.plugin_dir)
        try:
            db.execute("INSERT INTO suggestions(item_id,tag_id,tier,rationale) VALUES('1','2','good','legacy')")
            db.commit()
        finally:
            db.close()
        self.assertEqual(ts.suggestions(self.plugin_dir), [])
        db = ts._db(self.plugin_dir)
        try:
            self.assertEqual(db.execute("SELECT count(*) FROM suggestions").fetchone()[0], 1)
        finally:
            db.close()

    def test_normalization_and_vector_guards(self):
        self.assertEqual(ts._text("e\u0301"), "é")
        self.assertIsNone(ts._unit_vector([0.0, 0.0]))
        self.assertIsNone(ts._unit_vector([float("nan"), 1]))
        with self.assertRaises(ValueError):
            ts._dot([1.0], [1.0, 0.0])
        self.assertAlmostEqual(ts._dot(ts._unit_vector([3, 4]), ts._unit_vector([3, 4])), 1.0)

    def test_source_aware_documents_keep_caption_cache_identity(self):
        caption = ts._text_document("image_caption", "42", "  caption text  ")
        transcript = ts._text_document("scene_transcript", "42", "  transcript text  ")

        self.assertEqual(caption.source, "image_caption")
        self.assertEqual(caption.source_id, "42")
        self.assertEqual(ts._embedding_entry(caption), ("caption_raw", "42", "caption text"))
        self.assertEqual(transcript.source, "scene_transcript")
        self.assertEqual(transcript.source_id, "42")
        self.assertEqual(ts._embedding_entry(transcript),
                         ("scene_transcript", "scene_transcript:42", "transcript text"))
        with self.assertRaises(ValueError):
            ts._text_document("scene_transcript", "", "text")

        db = ts._db(self.plugin_dir)
        try:
            entries = [caption, transcript]
            with patch.object(ts, "_embed_pending", side_effect=lambda _url, _model, pending:
                              [(key, [1.0, 0.0]) for key, _text in pending]):
                vectors, inserted = ts._ensure_vector_cache(db, "http://ollama", None,
                    entries, "embed", "digest", 2)
            self.assertEqual(inserted, 2)
            self.assertEqual(set(vectors), {"42", "scene_transcript:42"})
            self.assertEqual(set(db.execute("SELECT kind,item_key FROM text_embeddings")),
                             {("caption_raw", "42"), ("scene_transcript", "scene_transcript:42")})
        finally:
            db.close()

    def test_cjk_length_gate_counts_non_whitespace_characters(self):
        self.assertTrue(ts._eligible_caption("日本語" * 10, 30))
        self.assertFalse(ts._eligible_caption("短い文章です", 30))
        self.assertFalse(ts._eligible_caption("a" * 29 + " ", 30))

    def test_centroids_use_assigned_examples_and_explicit_no_shrinkage(self):
        names = {"1": {"id": "1", "name": "tag", "aliases": []}}
        records = [{"vectors": [[1.0, 0.0]], "tags": {"1"}},
                   {"vectors": [[0.8, 0.6]], "tags": {"1"}},
                   {"vectors": [[0.0, 1.0]], "tags": set()}]
        profile = ts._build_prototypes(names, records)["1"]
        self.assertEqual(profile["n"], 2)
        self.assertAlmostEqual(ts._dot(profile["centroid"], ts._unit_vector([1.8, 0.6])), 1.0)
        self.assertEqual(profile["negative_count"], 0)
        self.assertEqual(ts._negative_shrinkage(0), 0.0)
        self.assertLess(ts._negative_shrinkage(1), ts._negative_shrinkage(20))
        self.assertGreater(ts._negative_adjusted_score(0.6, 0.8, 1),
                           ts._negative_adjusted_score(0.6, 0.8, 20))

    def test_scoring_thresholds_exclusions_and_suggestion_cap(self):
        names = {str(index): {"id": str(index), "name": "tag %s" % index}
                 for index in range(1, 5)}
        records = [{"vectors": [[1.0, 0.0]], "tags": {tid}} for tid in names]
        prototypes = ts._build_prototypes(names, records)
        record = {"caption": "x" * 30, "vectors": [[1.0, 0.0]]}
        got = ts._score_record(record, prototypes, {"4"}, self.cfg)
        self.assertEqual([item["id"] for item in got], ["1", "2", "3"])
        self.assertTrue(all(item["sound_alike_tier"] == "High" for item in got))
        self.assertTrue(all(item["cosine"] == 1.0 for item in got))
        self.assertEqual(ts._score_record(record, prototypes, set(),
            {**self.cfg, "sound_alike_medium_threshold": 1.01}), [])

    @patch("text_semantics._model_digest", return_value="embed-digest")
    @patch("text_semantics._json")
    def test_evaluation_uses_only_embed_and_builds_cached_prototypes(self, mock_json, _digest):
        caption_tagged = "This caption contains tattoo dialogue and enough words for matching. " * 4
        caption_query = "This caption contains tattoo dialogue and enough words for matching too. " * 4
        stash = FakeStash([_image(1, caption_query), _image(2, caption_tagged, ["1"])])

        def embed(url, body=None, **kwargs):
            self.assertTrue(url.endswith("/api/embed"), url)
            out = []
            for value in body["input"]:
                if value.endswith("health check") or "tattoo" in value or "ink" in value:
                    out.append([1.0, 0.0])
                else:
                    out.append([0.0, 1.0])
            return {"embeddings": out}

        mock_json.side_effect = embed
        import btt_core
        with patch.object(ts, "_require_rapidocr", return_value=("http://ocr", "v1")), \
             patch.object(ts, "_fit_shared_directions", return_value={"method": "subtract-global-mean-and-top-centered-pc-v1",
                "captions": 2, "input_chunks": 2, "pc_sample_captions": 2, "pc_iterations": 32,
                "mean": [0.0, 0.0], "pc1": None}), \
             patch.object(btt_core, "tag_lookup", return_value=({"1": "tattoo", "2": "animal"}, set())), \
             patch.object(btt_core, "locked_tag_review_not", side_effect=lambda _p: contextlib.nullcontext({})), \
             patch.object(btt_core, "removed_tags", return_value=set()), \
             patch.object(btt_core, "implied_tags", return_value=set()):
            result = ts.evaluate_captions(stash, self.cfg, self.plugin_dir)
            self.assertEqual(result, 2)
            db = ts._db(self.plugin_dir)
            try:
                row = db.execute("SELECT tier,rationale,cosine FROM suggestions WHERE item_id='1' AND tag_id='1'").fetchone()
                self.assertEqual(row[0], "High")
                self.assertIn("eligible tagged caption", row[1])
                self.assertGreaterEqual(row[2], 0.45)
                self.assertEqual(db.execute("SELECT count(*) FROM evaluated").fetchone()[0], 2)
            finally:
                db.close()
            self.assertTrue(mock_json.called)
            self.assertTrue(all(call.args[0].endswith("/api/embed") for call in mock_json.call_args_list))
            calls = mock_json.call_count
            ts.evaluate_captions(stash, self.cfg, self.plugin_dir)
            self.assertEqual(mock_json.call_count, calls + 1)  # health probe only; both caption vectors and tag vectors are reused
            stash.images[0]["custom_fields"]["caption"] += " Changed."
            ts.evaluate_captions(stash, self.cfg, self.plugin_dir)
            self.assertEqual(mock_json.call_count, calls + 3)  # health probe plus the one changed caption

    @patch("text_semantics._model_digest", return_value="embed-digest")
    @patch("text_semantics._json")
    def test_preview_scores_ten_without_review_or_stash_mutations(self, mock_json, _digest):
        captions = [_image(i, ("This caption contains enough visible text for a preview run %s. " % i) * 4,
                           ["1"] if i == 2 else [])
                    for i in range(1, 13)]
        stash = FakeStash(captions)
        mock_json.side_effect = lambda url, body=None, **kw: {"embeddings": [[1.0, 0.0] for _ in body["input"]]}
        import btt_core
        with patch.object(ts, "_require_rapidocr", return_value=("http://ocr", "v1")), \
             patch.object(ts, "_fit_shared_directions", return_value={"method": "subtract-global-mean-and-top-centered-pc-v1",
                "captions": 12, "input_chunks": 12, "pc_sample_captions": 12, "pc_iterations": 32,
                "mean": [0.0, 0.0], "pc1": None}), \
             patch.object(btt_core, "tag_lookup", return_value=({"1": "tattoo"}, set())), \
             patch.object(btt_core, "locked_tag_review_not", side_effect=lambda _p: contextlib.nullcontext({})), \
             patch.object(btt_core, "removed_tags", return_value=set()), \
             patch.object(btt_core, "implied_tags", return_value=set()):
            self.assertEqual(ts.evaluate_captions(stash, self.cfg, self.plugin_dir, preview=True, limit=10), 10)
        self.assertEqual(stash.mutations, [])
        db = ts._db(self.plugin_dir)
        try:
            self.assertEqual(db.execute("SELECT count(*) FROM suggestions").fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT count(*) FROM evaluated").fetchone()[0], 0)
        finally:
            db.close()


if __name__ == "__main__":
    unittest.main()
