---
date: 2026-12-31
status: proposed
---

# Trace dates to the printed form

## Context

A scan can lose a digit in a date.
Readers need to compare the printed date with nearby dates and the [imported text](trace-long-runs-in-each-reading.md).
A literal search misses variant spellings.

## Decision

Find dates on one page at a time.
Keep offsets in the chosen reading and return the exact text.
Read digits and Japanese numerals as numbers for filtering.
Accept single characters as era abbreviations in compact dates with a month and a day.
Keep the era absent when the text omits it.
Flag numbers outside the range of each component.

## Alternatives

Converting dates to one calendar requires assumptions about the era and the calendar in use.
Discarding unusual numbers hides evidence of recognition errors.

## Consequences

A match can describe a date, a duration, or an unrelated series of numbers.
A day between one and 31 may still be impossible for the month.
Review the scan before correcting any match.
Reconsider the patterns when a recurring printed form escapes detection.

## Confirmation

Compare the matches with dates read from scans.
Check the offsets on both readings and compare the two analysis clients.
