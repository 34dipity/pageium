---
date: 2027-01-01
status: proposed
---

# Select number conventions for printed tables

## Context

Scores can use both positional digits and kanji units.
A triangle can mark a decrease or a category.
The [table tools](verify-printed-totals-from-explicit-cells.md) preserve each field and its position.

## Decision

Keep the current interpretation by default.
Let the caller enable kanji units for integers and select a specific triangle for negative amounts.
Use the same choices across each call, including both sides of a comparison.
Report the choices with the results.

Require descending units in each group and descending powers of ten thousand between groups.
Keep incomplete groups, extra signs, and isolated marks unresolved.
Preserve the original field for keys, text comparisons, and citations.
Use integer arithmetic for all amounts.

## Alternatives

Guessing from totals can hide discrepancies.
Translating numbers in the reading changes the printed form and offsets.

## Consequences

Inspect the heading or legend first.
Check columns in separate calls when their conventions differ.
Revisit the supported forms if a table requires fractional unit expressions.

## Confirmation

Check signed amounts and malformed inputs through each tool.
Compare independent sums with exact results and verify the cited text.
