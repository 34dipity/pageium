---
date: 2027-01-01
status: proposed
---

# Compare warnings before and after joining lines

## Context

Page search removes line breaks.
A number next to katakana may come from a separate row in a table.
A line break can also split a word.

## Decision

Keep [page warnings and citations](keep-recognition-counts-and-citations-together.md) as the reference.
Run the same detector on each nonempty line of a page with a warning.
Treat a carriage return, a line feed, a line separator, and a paragraph separator as line breaks.
Compare the offsets of each match, including both ends of a bracket pair.
Let reviewers inspect the matches that depend on joining lines and the matches that persist within a line.
Keep blank pages and literal control characters in the group that stays the same.
Return both groups in page order by default.

## Alternatives

A rule can inspect three characters on each side of a match.
Checking adjacent characters for a line break misses that case.
Hiding matches across lines could hide a misspelled word.

## Consequences

The classification describes text layout.
The scan determines whether the warning calls for a correction.

## Confirmation

Compare each group with a separate count.
Check that the groups preserve every warning, page link, and text offset.
