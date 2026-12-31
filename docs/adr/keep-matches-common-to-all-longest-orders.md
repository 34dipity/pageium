---
date: 2026-12-31
status: proposed
---

# Keep matches common to all longest orders

## Context

A short phrase may survive in different places in two readings.
On a scanned spread, one misplaced match crossed hundreds of pairs.
The [strict comparison](compare-independent-readings-on-one-page.md) lost the surrounding text.

## Decision

Keep the strict default.
Offer a second pass that keeps the pairs shared by every longest sequence in page and reading order.
Count matches by their starting positions.
Show how many crossed pairs the pass recovered.
Use the same rule for [coverage](trace-unmatched-passages-on-each-side.md).
Exclude suggestions across a discarded match on either side.

## Alternatives

A longer match lost context near recognition errors in the same sample.
Picking one longest sequence breaks ties between plausible orders.

## Consequences

Longer passages have more chances to match.
A long passage can move.
Check the scan and reconsider the rule if displaced columns generate false suggestions.

## Confirmation

List all longest sequences on short inputs and compare their intersection with the results.
Check both offsets and the strict default on reordered pages.
