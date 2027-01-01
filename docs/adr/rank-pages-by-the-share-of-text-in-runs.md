---
date: 2027-01-01
status: proposed
---

# Rank pages by the share of text in runs

## Context

Digits can fill a short page.
Printed leaders can fill much of a contents page.
The [run list](trace-long-runs-in-each-reading.md) puts the earliest run first.

## Decision

Offer one result per matching page in `text_runs`.
Rank pages by the share of grapheme clusters in matching runs.
Include spaces and line breaks in the denominator.
Compare the fractions by cross multiplication.
The [selection limit](../../web/src/analysis/corpus.mts) keeps both products below 2⁵³.

Also support ranking by matched characters or run count.
Keep reading order for ties and cite the first longest run on each page.
Preserve the default list and the totals across the selection.

## Alternatives

Sorting individual runs misses pages with many shorter runs.
Client aggregation repeats scans and transfers more private text.

## Consequences

Ranking stores one summary per matching page.
A high share can reflect an intentional divider.
Reviewers still need the source image.

## Confirmation

Compare all three rankings with independent counts on both shelf formats.
Check tied fractions, spaces, line breaks, and combined characters.
Verify that pagination preserves the totals and the selected reading.
