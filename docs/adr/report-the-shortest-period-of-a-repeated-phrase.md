---
date: 2027-01-01
status: proposed
---

# Report the shortest period of a repeated phrase

## Context

A scan can yield many copies of a year in place of a caption.
The [character search](trace-long-runs-in-each-reading.md) can miss phrases.
A table can also repeat a name on purpose.

## Decision

Compare exact grapheme clusters at distances from 1 to 32 within each printed line.
Keep a count of consecutive matches at each distance and the last 32 clusters.
A run ends at a mismatch, a line break, or the end of the page.

Require at least two clusters and three copies.
Keep a partial copy at the end of the match.
Exclude a longer unit if a shorter one tiles it.
Apply the length filter to the shortest unit.

## Alternatives

Splitting on spaces misses adjoining words.
Normalizing punctuation can join distinct forms.
Keeping every suffix of a line increases memory use on long pages.

## Consequences

The search can miss longer patterns or copies with a single changed character.
Distinct runs can overlap.
Cite each match in one reading.

## Confirmation

Compare spans with an independent search.
Test line boundaries, combining marks, and long inputs.
