---
date: 2027-01-01
status: proposed
---

# Keep chronology entries with their headings

## Context

Some chronologies print the year in a heading and the month and day in each row.
The [date detector](trace-dates-to-the-printed-form.md) expects a year within the date.

## Decision

Read a year heading and a section heading on the same selected page as each entry.
Report their exact locations alongside the printed row.
Preserve unknown fields, ranges, and the order on the page.

Group complete dates across books for comparison after checking Gregorian month lengths.
Use the four digits of the printed year.
Keep an era label as printed without converting it.

## Alternatives

Carrying the year across a page boundary risks assigning a date from another table.
Converting incomplete dates to the first day of a month creates false matches.

## Consequences

A chronology can record the day a newspaper reported an event.
An entry can refer to an earlier date.
Two books can copy the same source.

## Confirmation

Compare the rows with a separate transcription.
Check every citation and count each book once per date.
