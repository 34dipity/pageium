---
date: 2027-01-01
status: proposed
---

# Look for reviewed changes on other pages

## Context

[Reading alternatives](compare-readings-between-japanese-letters.md) need a literal.
[Changes](derive-edit-spans-from-visible-readings.md) can supply one.

## Decision

Find short changes between the same Japanese letters in both readings.
Look for the imported phrase in selected pages.
Exclude all evidence from the target page.
Rank by distinct supporting pages, then occurrences.
Cite both pages and readings.

Default to two letters per side and two supporting pages.
Offer a comparison within each book.
Check suggestions on reviewed originals after ranking.
Exclude coarse spans from training and evaluation.

## Alternatives

A global replacement can change a name or remove printed punctuation.
A stored index of corrections needs invalidation when books or page permissions change.

## Consequences

Bound the number of indexed changes and candidates.
A repeated scan can inflate counts.
Agreement with earlier edits measures consistency.
Inspect the scan before changing a reading.
Revisit the defaults if short contexts mislead.

## Confirmation

Compare the results with a separate scan that removes one target page at a time.
Check competing edits, repeated matches on one page, insertions, and grapheme boundaries.
