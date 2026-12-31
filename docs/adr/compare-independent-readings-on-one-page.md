---
date: 2026-12-31
status: proposed
---

# Compare independent readings on one page

## Context

Recognition engines can omit words or share mistakes.
PDF text can use radical characters in place of kanji.

## Decision

[Compare](../analysis.md) one visible page with two to four readings.
Match four consecutive [grapheme clusters](https://www.unicode.org/reports/tr29/) to locate short differences.
Compare each cluster in [Normalization Form C](https://www.unicode.org/reports/tr15/) by default.
Offer compatibility normalization for width differences and radicals.
Require unique matches in both readings and exclude matches that cross.
Require a strict majority for each alternative at the same location.

Return the source, offsets, and supporting readings for review.
Leave the page unchanged.

## Alternatives

A full alignment can confuse repeated headings.
Checking known confusions misses omissions.

## Consequences

Repeated passages, page edges, and large gaps can hide changes.
Compatibility normalization can hide distinctions such as superscripts.
Distinct engine names can't establish independence.
Check the scan before editing a page.

## Confirmation

Test a missing phrase and a damaged character among repeated lines.
Compare citations with the page and each supplied reading.
Revisit the matching rule if reordered columns produce false agreement.
