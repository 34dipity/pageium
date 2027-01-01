---
date: 2027-01-02
status: proposed
---

# Find passages with bounded edits

## Context

A page can contain two readings of a heading.

## Decision

Compare normalized spans on each page.
Count insertions, deletions, and substitutions of Unicode code points.
Limit the distance to three edits and require more than twice the chosen limit in the query.
Use the [same normalization as concordance](../analysis.md#search-and-compare).
Accept starts and ends at complete source boundaries.
For one page, accept an optional UTF-16 offset inside the match.
Apply the offset before ranking.
Keep the closest match per page.
Prefer the earliest start and then the longest span.
Tied matches keep trailing substitutions visible.
Rank pages by distance and preserve selection order for ties.

## Alternatives

Enumerating every span repeats work on overlapping passages.
Spelling rules would require a known list of substitutions.

## Consequences

Unrelated text can match.
Inspect the citation and original offsets before changing any text.

## Confirmation

Compare the selected span with exhaustive enumeration on short pages.
Test expansions, combined characters, repeated phrases, target offsets, and both readings.
Inspect results from the command and the Model Context Protocol server.
