---
date: 2027-01-02
status: proposed
---

# Find passages with bounded edits

## Context

A heading can differ from a passage by a few characters.
Exact searches miss such passages.

## Decision

Compare the normalized query with spans on each selected page.
Count insertions, deletions, and substitutions of Unicode code points.
Limit the distance to three edits and require more than twice the chosen limit in the query.
Use the [same normalization as concordance](../analysis.md#search-and-compare).
Accept starts and ends at complete source boundaries.
Keep the closest match per page.
Prefer the earliest start and then the longest span.
Tied matches keep trailing substitutions visible.
Rank pages by distance and preserve selection order for ties.

## Alternatives

Enumerating every span repeats work on overlapping passages.
Spelling rules would require a known list of substitutions.

## Consequences

Unrelated text can match.
A matching page may contain other occurrences.
The citation and original offsets let the reader inspect the match before changing any text.

## Confirmation

Compare the selected span with exhaustive enumeration on short pages.
Test compatibility expansions, combined characters, repeated phrases, and both readings.
Inspect results from the command and the Model Context Protocol server.
