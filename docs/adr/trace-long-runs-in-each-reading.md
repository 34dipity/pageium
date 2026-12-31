---
date: 2026-12-31
status: proposed
---

# Trace long runs in each reading

## Context

A rule or a gap in a scan can produce hundreds of digits and dots.
A table of contents can have printed leaders.
The [warning count](../analysis.md#trace-a-warning-to-the-page) leaves both unexplained.

## Decision

Report maximal runs within one line of one reading.
Count grapheme clusters and cite the UTF-16 offsets on the selected page.
Look for a mixture of digits and marks or consecutive copies of a character.
The reviewer can choose an exact set of characters.

Keep reading order for pagination.
Count every match and keep the first longest run across the selection.

## Alternatives

Splitting on a change of symbol misses noisy stretches.
Replacing a long run automatically can erase a printed page number.

## Consequences

Counts depend on the chosen characters.
The reviewer needs the scan to interpret the result.

## Confirmation

Compare both readings with a separate count.
Check the cited edges, ties, blank lines, and runs over 512 UTF-16 units.
