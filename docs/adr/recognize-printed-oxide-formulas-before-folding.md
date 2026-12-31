---
date: 2027-01-01
status: proposed
---

# Recognize printed oxide formulas before folding

## Context

Search normalizes subscripts, lowercases letters, and joins lines.
In Fe₃O₄ the O then looks like a misread zero.
A damaged formula can have the same pattern.

## Decision

Check complete source tokens for five spellings found on printed pages.
Accept either ordinary digits or subscripts throughout a formula.
Keep the original case and require a boundary at each end.
Replace the O with a mark of equal length in the input to the number rule.
Share the rule between counts and citations.

## Alternatives

Ignoring every match after a capital letter hides damaged formulas and unrelated numbers.
Matching after normalization loses the difference between a capital O and a small o.

## Consequences

Reviewed formulas stay searchable.
Other formulas may still raise warnings.
A valid spelling can still name the wrong compound.

## Confirmation

Test boundaries, line breaks, and source offsets after normalization.
Compare both catalogs and inspect every warning that disappears.
