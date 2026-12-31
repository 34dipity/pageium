---
date: 2026-12-31
status: proposed
---

# Trace unmatched passages on each side

## Context

A [comparison](compare-independent-readings-on-one-page.md) can return no suggestions when page edges or reordered columns leave too little shared text.
The reviewer needs to see where the comparison lacks evidence.

## Decision

Use the same matching rules for a page and one supplied reading.
Count each covered unit once on each side.
[Return uncovered passages](../analysis.md#check-comparison-coverage) with their own offsets and the page citation.
Keep suggestions and coverage separate.

## Alternatives

Pairing gaps across the two texts can imply a correspondence that the comparison can't establish.
A single percentage hides missing page headings.

## Consequences

A repeated line can lack unique context even when both texts agree.
Check the scan before interpreting a gap.
Revisit the match length if short captions dominate the results.

## Confirmation

Test page edges, overlapping matches, and reordered columns.
Check that the matches and the uncovered units account for each reading.
