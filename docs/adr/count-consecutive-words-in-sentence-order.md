---
date: 2026-12-31
status: proposed
---

# Count consecutive words in sentence order

## Context

[Word searches](analyze-japanese-word-forms-in-the-local-worker.md) can find a passage with the right words in a different order.
Reviewers need examples of repeated words and particles in their original positions.

## Decision

Examine windows of two to six consecutive words within each sentence.
Keep their order and count each window once, even if it contains the query twice.
Include overlapping windows.
Compare surface forms, dictionary forms, or readings with the same rules as a word search.
Skip a window if a word lacks the requested form.

Rank sequences containing the query.
Use the same windows to cite every occurrence of a sequence.

## Alternatives

Counting individual neighbors loses their order.
Dropping unknown words can create false matches.

## Consequences

Dictionary segmentation and sentence boundaries affect the counts.
A frequent phrase can come from one page.
Report page and book counts with each frequency.

## Confirmation

Check particles, inflection, overlapping matches, and missing readings.
Compare ranks and citations with and without the [local index](reuse-word-analysis-for-exact-readings.md).
