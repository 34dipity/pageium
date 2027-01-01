---
date: 2027-01-01
status: proposed
---

# Require a phrase before ranking passages

## Context

A reviewer can know a name and have a question about the surrounding text.
A passage that omits the name may outscore the passage with the answer.

## Decision

Let `semantic_search` accept a phrase in `contains`.
Match the normalized phrase within each indexed passage before scoring.
Keep the selected pages as the reference for shared word weights.
Count matching passages and distinct pages before applying the relevance threshold.
Return the first match in the chosen passage as offsets in the current reading.

## Alternatives

Filtering pages would admit an unrelated passage.
Filtering the highest scoring passage per page would discard lower scoring passages that contain the phrase.

## Consequences

Overlapping passages can count twice.
A phrase may cross a boundary and fit neither passage.
Use `concordance` to locate matches across an entire page.

## Confirmation

Compare both rankings with passages selected by hand.
Verify raw offsets after normalization, overlap counts, and results without a phrase.
