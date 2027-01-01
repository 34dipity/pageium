---
date: 2027-01-02
status: proposed
---

# Trace combinations of printed fields

## Context

A dictionary can repeat a layout across pages.
A spelling with arrows can exceed the 40 units used for amounts.
[Grouping a table by one key](compare-printed-rows-by-an-explicit-key.md) requires known line ranges and omits empty keys.

## Decision

Select consecutive pages in one book and require an exact field count.
Group one to four fields in the order the caller gives.
Keep each field intact, including empty strings.
Report counts for each exclusion reason.
Cite the first occurrence of each combination and let callers trace individual lines.
Stop if the range exceeds the work limit.

## Alternatives

Combining adjacent fields into a string could conflate different pairs.
Guessing column boundaries would obscure how a row qualified.

## Consequences

A heading with the requested width counts as a row.
The caller can inspect lines and refine the selection.
Text fields can span 128 UTF-16 units.
[Amount limits](verify-printed-totals-from-explicit-cells.md) stay in place.

## Confirmation

Compare counts with an independent reading of a table across pages.
Check each selected field at its original offset.
Verify that empty strings, missing fields, and oversize fields remain distinct.
