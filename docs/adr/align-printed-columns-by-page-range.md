---
date: 2027-01-01
status: proposed
---

# Align printed columns by page range

## Context

Scans can repeat columns without row labels.
[Key comparisons](compare-printed-rows-by-an-explicit-key.md) require labeled rows.
A detailed [total](verify-printed-totals-from-explicit-cells.md) covers 128 cells.

## Decision

Use an ordered sequence of disjoint line ranges with a starting column per range.
Align columns relative to that start.
Limit each selection to 16 ranges, 512 lines, 128 columns, and 32,768 cells.

Compare repeated fields by position and exact text.
Report missing and oversize fields as unknown.
For sums, reuse the decimal arithmetic and blank handling of the detailed totals.
Summarize each series and locate its first unresolved field.
Keep reading digests and links for inspection.

## Alternatives

Counting by key handles reordered rows when the keys are present.
Combining partial totals can hide missing entries.

## Consequences

Check the alignment.
A missing line can shift all later comparisons.
Revisit the choice if the scans require matching rows around gaps.

## Confirmation

Verify counts and sums across shifted columns.
Check both library formats, incomplete fields, repeated rows, leading zeros, and limits.
