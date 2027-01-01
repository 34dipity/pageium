---
date: 2027-01-02
status: proposed
---

# Check amounts with printed units

## Context

A table can print a counter after each count or `%` after each rate.
A middle dot can separate decimal places, dates, and items in a list.
Reviewers need a value and a citation of the complete field.

## Decision

Extend the [number conventions](select-number-conventions-for-printed-tables.md) with two independent choices.
Let callers require one exact suffix from a list of units.
Require the same unit on terms and totals.
Keep percentages in the printed scale.
Treat a middle dot as a decimal point when the caller selects that convention.
Leave both options off by default.

## Alternatives

Removing arbitrary endings could turn an incomplete reading into a valid amount.
Guessing the unit from the first row could hide a change of unit further down the table.

## Consequences

Check columns with different units in separate calls.
A missing or different unit leaves the amount unresolved.
Blank and dash policies still apply to the complete field.
Keys, comparisons, and offsets keep the printed suffix.

## Confirmation

Compare totals with independent counts.
Test missing labels, mixed punctuation, and citations at the field length limit.
