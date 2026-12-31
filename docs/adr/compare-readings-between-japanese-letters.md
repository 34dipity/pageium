---
date: 2026-12-31
status: proposed
---

# Compare readings between Japanese letters

## Context

Recognition can turn a Japanese letter into a digit.
[Counting adjacent letters](keep-recognition-counts-and-citations-together.md) can reveal an extra mark but misses substitutions.

## Decision

Find the letters around a literal reading on [selected pages](analyze-visible-pages-on-demand.md).
Compare Japanese readings between the same letters, including an empty reading.
Respect [grapheme boundaries](https://unicode.org/reports/tr29/) and group letters by [canonical composition](https://unicode.org/reports/tr15/).
Preserve both examples and offsets.

For each context, exclude pages with the literal reading from alternative counts by default.
Reviewers can include those pages to check for local variation.
Rank alternatives by distinct pages before occurrences.

## Alternatives

Counting all matches can turn a repeated phrase into evidence for a shorter version of itself.
A dictionary alone lacks examples from the books.

## Consequences

Another reading can belong to a different word.
Reconsider the boundaries if line breaks hide relevant examples.

## Confirmation

Compare counts of overlapping phrases with a direct count.
Verify both citations and check scans before editing text.
