# Incremental Text Semantics Feedback

## Summary

After each semantic Review decision, update the affected tag’s model and refresh recommendations using cached caption embeddings. Track semantic Yes/No feedback separately from look-alike responses. Do not regenerate library embeddings for these updates.

## Implementation

- Before code changes, save this plan as the untracked Markdown file `incremental_text_semantics.md`.
- Add semantic feedback and per-tag profile state to `text_semantics.sqlite3`. Store each decision by image/tag, with the caption vector snapshot and embedding identity. Seed positive profiles from current Stash tag assignments; count a Yes only once through that assignment. Build negative profiles only from explicit semantic No responses.
- Score with a separate negative-prototype penalty: `positive cosine − 0.5 × (n / (n + 3)) × max(0, negative cosine)`. Apply the existing Medium/High thresholds to this adjusted score. With no negative examples, scores are unchanged. Keep these as internal v1 constants, not new settings.
- Add a semantic-specific feedback handler for Yes, No, Undo, and batch decisions. During evaluation, cache per-image/per-tag scores. After each single decision, update its tag profile and rescore that tag against all cached captions, then rebuild affected images' top suggestions from the cached scores. For a batch, ingest every decision first, then update affected profiles and rankings once.
- Refresh the pending semantic Review queue after each answer so its next cards reflect the new rankings. Preserve answered and skipped pairs. Undo reverses the feedback and refreshes again.
- Stop reading or writing `tag_review_not.json` for new semantic responses; keep that file’s history for look-alike use. Do not migrate its old entries because their source is unknown. Previously rejected semantic pairs in that file may therefore appear again.
- Keep semantic feedback through **Text Semantics: clear local cache**. Add a separate **Text Semantics: clear Yes/No training history** task that clears feedback, rebuilds profiles and suggestions from current Stash tags and cached vectors, and leaves Stash tags unchanged.

## Tests and acceptance

- Verify cached vectors are reused after Yes/No; no embedding API call occurs for an unchanged cached caption.
- Verify a No lowers scores for similar captions, suppresses that exact image/tag pair, and does not affect look-alike recommendations or bar learning.
- Verify positive-only scores stay unchanged, the penalty shrinks as examples accumulate, and existing thresholds and per-image suggestion limits still apply.
- Verify batch decisions are all ingested before one ranking refresh; Undo reverses the right records; the refreshed queue has no answered or skipped duplicates.
- Verify feedback survives local cache clearing, the new task clears it, and historical shared No rows remain look-alike-only.

## Assumptions

- Build on the current mean-centered matcher. When tag aliases change, rebuild profiles from raw cached vectors; when the active embedding identity differs, do not mix feedback vectors across models.
- Ordinary tagged captions remain positive examples. Explicit Yes is not double-counted; explicit No is the only negative training signal.

## Future text sources (Phase 2)

- The current matcher accepts an internal `TextDocument` with a source, stable source ID, normalized text, and cache identity. Image captions continue to use their existing `caption_raw` kind and image ID so saved vectors remain reusable.
- A scene transcript should be one document keyed to its scene ID. Do not split it into timestamped segments in the first audio phase. Transcription and scene-facing controls are outside the current implementation.
- Keep source identity in embedding and feedback records when transcript support is added. Do not combine transcript examples with caption prototypes until that choice is evaluated; reuse of the scoring engine does not require shared prototypes.
