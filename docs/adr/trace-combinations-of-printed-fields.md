---
date: 2027-01-02
status: proposed
---

# Trace combinations of printed fields

## Context

A dictionary can repeat a layout across pages.
A heading can interrupt the rows on each page.
[Grouping a table by one key](compare-printed-rows-by-an-explicit-key.md) requires known line ranges and omits empty keys.

## Decision

Select consecutive pages in one book and require an exact field count.
Group one to four fields in the order the caller gives.
Keep whitespace, empty strings, punctuation, and spelling intact.
Report counts for each exclusion reason.
Cite the first occurrence of each combination and let callers trace individual lines.
Stop before returning partial counts if the interval exceeds the work limit.

## Alternatives

Combining adjacent fields into a string could conflate different pairs.
Guessing column boundaries would obscure how a row qualified.

## Consequences

A heading with the requested width counts as a row.
The caller can inspect lines and refine the selection.
The operation keeps no index and shares the existing [table limits on cell length](verify-printed-totals-from-explicit-cells.md).

## Confirmation

Compare counts with an independent reading of a table across pages.
Check each selected field at its original offset.
Verify that empty strings, missing fields, and oversize fields remain distinct.
