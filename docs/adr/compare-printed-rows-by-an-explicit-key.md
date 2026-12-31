---
date: 2027-01-01
status: proposed
---

# Compare printed rows by an explicit key

## Context

Matching totals can hide differences by location.
A table can repeat its headings on each page.

## Decision

Select ordered, disjoint line ranges per table.
Reuse the page citations, field boundaries, and exact decimal values from [printed totals](verify-printed-totals-from-explicit-cells.md).
Group rows by the trimmed text of one column.
Strip a literal prefix when the caller specifies one.
Report and cite rows with unusable keys.

Count rows or sum a second column per key.
Keep an unreadable amount unknown throughout its group.
Compare two tables on request.
Identify absent groups even when the caller counts them as zero.

## Alternatives

A comparison by row number breaks when a heading or repeated key shifts the rows.
Folding punctuation and converting keys to numbers can merge distinct entries.

## Consequences

The caller identifies data lines and key columns.
A difference can reflect the scope of the printed tables.
Inspect the cited entries before proposing an edit.

## Confirmation

Check both library formats, repeated keys, unknown amounts, and missing groups.
Compare group counts, sums, and line offsets with independent results.
