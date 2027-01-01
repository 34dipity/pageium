---
date: 2027-01-02
status: proposed
---

# Verify printed ratios by row

## Context

Tables can give a count per household or a rate per hundred or per ten thousand.
Rounding and truncation can give different results from the same amounts.
Column headings can show different units and decimal marks.

## Decision

Reuse [aligned ranges](align-printed-columns-by-page-range.md) and [printed units](check-amounts-with-printed-units.md).
Require three distinct columns and explicit choices for scale, decimal places, and rounding.
Compute the scaled quotient with integer arithmetic and round once.
Compare the result with the unrounded printed value.
Keep the three source fields with each comparison.

## Alternatives

Inferring a rule from the closest result could hide a misplaced digit.
Floating point division can move a value across a rounding boundary.
A spreadsheet export separates discrepancies from their original citations.

## Consequences

Reviewers can compare hypotheses in separate calls.
Missing fields and zero denominators leave a comparison incomplete.
A discrepancy requires inspection of the page before a correction.

## Confirmation

Test exact ties, negative signs, incomplete inputs, and the limits of field precision.
Compare the results with independent calculations across both readings.
