---
date: 2027-01-02
status: proposed
---

# Compare readings beside punctuation

## Context

A stray stroke before a comma can resemble a numeral.
A closing bracket can precede a number in a price list.
[Comparing readings between letters](compare-readings-between-japanese-letters.md) misses both cases.

## Decision

Keep letters on both sides by default.
Let reviewers require one punctuation mark immediately before or after a reading.
Count the mark toward the width on its side.
Require Japanese letters in the remaining positions and in any nonempty alternative.
Match the same punctuation mark on the same side.
Preserve the [layout rules](inspect-readings-at-line-breaks.md) and the source offsets for every example.

## Alternatives

Ignoring punctuation would join separate clauses.
Accepting marks on both sides could group unrelated entries in a list.

## Consequences

A comma and a full stop give separate counts.
A frequent alternative still needs a check on the scan.

## Confirmation

Compare overlapping matches with a direct search in both layouts.
Check the offsets of the literal and each alternative, including empty forms.
Repeat the search on other pages to check the evidence for each context.
