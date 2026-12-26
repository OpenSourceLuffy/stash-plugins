import array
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
            "custom_fields": {"caption": caption, "caption_lang": ""}, "visual_files": []}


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

    def test_clear_cache_removes_caption_vectors_but_keeps_tag_vectors(self):
        db = ts._db(self.plugin_dir)
        db.execute("INSERT INTO extraction(item_id,text) VALUES('1','caption')")
        db.execute("INSERT INTO textless(item_id,fingerprint,model) VALUES('2','f','rapidocr')")
        db.execute("INSERT INTO evaluated(item_id,hash,model,digest) VALUES('1','h','old','d')")
        db.execute("INSERT INTO suggestions(item_id,tag_id,tier) VALUES('1','2','High')")
        db.execute("INSERT INTO text_embeddings VALUES('tag','tag-hash','tag-hash','embed','d',2,?,x'0000803f00000000')",
                   (ts._EMBED_PREFIX_VERSION,))
        db.execute("INSERT INTO text_embeddings VALUES('caption','1','caption-hash','embed','d',2,?,x'0000803f00000000')",
                   (ts._EMBED_PREFIX_VERSION,))
        db.commit(); db.close()
        counts = ts.clear_cache(self.plugin_dir)
        self.assertEqual(counts["caption_embeddings"], 1)
        db = ts._db(self.plugin_dir)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM suggestions").fetchone()[0], 0)
        self.assertEqual(db.execute("SELECT kind FROM text_embeddings").fetchall(), [("tag",)])
        db.close()

    def test_legacy_tag_vectors_are_migrated_only_for_matching_prefix(self):
        db = ts._db(self.plugin_dir)
        db.execute("CREATE TABLE vectors(key TEXT PRIMARY KEY,digest TEXT,dim INTEGER,prefix TEXT,data BLOB)")
        db.execute("INSERT INTO vectors VALUES('old','d',2,?,x'0000803f00000000')", (ts._EMBED_PREFIX,))
        db.commit(); db.close()
        db = ts._db(self.plugin_dir)
        self.assertEqual(db.execute("SELECT kind,item_key,model_digest FROM text_embeddings").fetchone(), ("tag", "old", "d"))
        self.assertIsNone(db.execute("SELECT name FROM sqlite_master WHERE name='vectors'").fetchone())
        db.close()

    def test_legacy_gemma_suggestions_are_hidden_until_evaluation_replaces_them(self):
        db = ts._db(self.plugin_dir)
        db.execute("INSERT INTO suggestions(item_id,tag_id,tier,rationale) VALUES('1','2','good','legacy')")
        db.commit(); db.close()
        self.assertEqual(ts.suggestions(self.plugin_dir), [])
        db = ts._db(self.plugin_dir)
        self.assertEqual(db.execute("SELECT count(*) FROM suggestions").fetchone()[0], 1)
        db.close()

    def test_normalization_and_vector_guards(self):
        self.assertEqual(ts._text("e\u0301"), "é")
        self.assertIsNone(ts._unit_vector([0.0, 0.0]))
        self.assertIsNone(ts._unit_vector([float("nan"), 1]))
        with self.assertRaises(ValueError):
            ts._dot([1.0], [1.0, 0.0])
        self.assertAlmostEqual(ts._dot(ts._unit_vector([3, 4]), ts._unit_vector([3, 4])), 1.0)

    def test_cjk_length_gate_counts_non_whitespace_characters(self):
        self.assertTrue(ts._eligible_caption("日本語" * 10, 30))
        self.assertFalse(ts._eligible_caption("短い文章です", 30))
        self.assertFalse(ts._eligible_caption("a" * 29 + " ", 30))

    def test_shrinkage_zero_k_and_large_counts(self):
        names = {"1": {"id": "1", "name": "tag", "aliases": []}}
        anchor = ts._unit_vector([1, 0])
        orthogonal = ts._unit_vector([0, 1])
        tag_vectors = {"tag-hash": anchor}
        names["1"]["name"] = "tag"
        tag_vectors[ts.hashlib.sha256(b"tag").hexdigest()] = anchor

        cold = ts._build_prototypes(names, tag_vectors, [])["1"]
        self.assertEqual(cold["n"], 0)
        self.assertEqual(cold["alpha"], 0)
        self.assertAlmostEqual(ts._dot(cold["aliases"][0]["prototype"], anchor), 1.0)

        k_records = [{"vectors": [orthogonal], "tags": {"1"}} for _ in range(5)]
        at_k = ts._build_prototypes(names, tag_vectors, k_records)["1"]
        self.assertAlmostEqual(at_k["alpha"], 0.175)
        expected = ts._unit_vector([0.825, 0.175])
        self.assertAlmostEqual(ts._dot(at_k["aliases"][0]["prototype"], expected), 1.0, places=5)

        many = ts._build_prototypes(names, tag_vectors,
            [{"vectors": [orthogonal], "tags": {"1"}} for _ in range(1000)])["1"]
        self.assertAlmostEqual(many["alpha"], 0.35 * 1000 / 1005)

    def test_alias_max_pool_thresholds_exclusions_and_cap(self):
        names = {}
        tag_vectors = {}
        for index in range(5):
            tid = str(index + 1)
            alias = "tag" + tid
            names[tid] = {"id": tid, "name": alias, "aliases": []}
            tag_vectors[ts.hashlib.sha256(alias.encode()).hexdigest()] = ts._unit_vector([1, 0])
        prototypes = ts._build_prototypes(names, tag_vectors, [])
        record = {"caption": "x" * 30, "vectors": [ts._unit_vector([1, 0])], "tags": set()}
        got = ts._score_record(record, prototypes, {"5"}, self.cfg)
        self.assertEqual([item["id"] for item in got], ["1", "2", "3"])
        self.assertTrue(all(item["sound_alike_tier"] == "High" for item in got))
        self.assertTrue(all(item["cosine"] == 1.0 for item in got))

        alias_name = "needle"
        tag = {"1": {"id": "1", "name": "broad", "aliases": [alias_name]}}
        anchors = {ts.hashlib.sha256(b"broad").hexdigest(): ts._unit_vector([0, 1]),
                   ts.hashlib.sha256(alias_name.encode()).hexdigest(): ts._unit_vector([1, 0])}
        alias_match = ts._score_record(record, ts._build_prototypes(tag, anchors, []), set(), self.cfg)[0]
        self.assertEqual(alias_match["matched_alias"], alias_name)

    @patch("text_semantics._model_digest", return_value="embed-digest")
    @patch("text_semantics._json")
    def test_evaluation_uses_only_embed_and_builds_cached_prototypes(self, mock_json, _digest):
        caption_tagged = "This caption contains tattoo dialogue and enough words for matching."
        caption_query = "This caption contains tattoo dialogue and enough words for matching too."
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
             patch.object(btt_core, "tag_lookup", return_value=({"1": "tattoo", "2": "animal"}, set())), \
             patch.object(btt_core, "locked_tag_review_not", side_effect=lambda _p: contextlib.nullcontext({})), \
             patch.object(btt_core, "removed_tags", return_value=set()), \
             patch.object(btt_core, "implied_tags", return_value=set()):
            result = ts.evaluate_captions(stash, self.cfg, self.plugin_dir)
            self.assertEqual(result, 2)
            db = ts._db(self.plugin_dir)
            row = db.execute("SELECT tier,rationale,cosine FROM suggestions WHERE item_id='1' AND tag_id='1'").fetchone()
            self.assertEqual(row[0], "High")
            self.assertIn("tagged captions", row[1])
            self.assertGreaterEqual(row[2], 0.45)
            self.assertEqual(db.execute("SELECT count(*) FROM evaluated").fetchone()[0], 2)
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
        captions = [_image(i, "This caption contains enough visible text for a preview run %s." % i, ["1"] if i == 2 else [])
                    for i in range(1, 13)]
        stash = FakeStash(captions)
        mock_json.side_effect = lambda url, body=None, **kw: {"embeddings": [[1.0, 0.0] for _ in body["input"]]}
        import btt_core
        with patch.object(ts, "_require_rapidocr", return_value=("http://ocr", "v1")), \
             patch.object(btt_core, "tag_lookup", return_value=({"1": "tattoo"}, set())), \
             patch.object(btt_core, "locked_tag_review_not", side_effect=lambda _p: contextlib.nullcontext({})), \
             patch.object(btt_core, "removed_tags", return_value=set()), \
             patch.object(btt_core, "implied_tags", return_value=set()):
            self.assertEqual(ts.evaluate_captions(stash, self.cfg, self.plugin_dir, preview=True, limit=10), 10)
        self.assertEqual(stash.mutations, [])
        db = ts._db(self.plugin_dir)
        self.assertEqual(db.execute("SELECT count(*) FROM suggestions").fetchone()[0], 0)
        self.assertEqual(db.execute("SELECT count(*) FROM evaluated").fetchone()[0], 0)
        db.close()


if __name__ == "__main__":
    unittest.main()
