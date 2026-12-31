---
date: 2026-12-31
status: proposed
---

# Match quotations across consecutive pages

## Context

[Page checks](analyze-visible-pages-on-demand.md) can flag both ends of a valid quotation.
Recognition errors can also move a closing mark without changing the number of marks.

## Decision

Read Japanese quotation marks in order.
Compare each closing mark with the most recent unmatched opening mark.
Report different shapes as a mismatch and use each mark once.
Start again at each book, missing page, or blank reading.
Report unpaired marks as observations.
Cite both ends in the requested reading.

Compare both readings of reviewed pages.
Show edits touching quotation marks and distinguish ranges where alignment is uncertain.

## Alternatives

Counting marks misses reversed pairs.
Matching across gaps could join unrelated passages.

## Consequences

A selected range can omit a valid partner.
Readers can extend the range and check the scans.
The analysis can't establish an intended reading.

## Confirmation

Trace every mark to its page and UTF-16 offset.
Check nesting, moves, unchanged marks near edits, gaps, limits, and selections in both libraries.
