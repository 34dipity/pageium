---
date: 2027-01-02
status: proposed
---

# Inspect readings at line breaks

## Context

A line break can separate a suspect reading from the letters that identify a phrase.
Removing all breaks can mix headings, columns, and paragraphs.

## Decision

Let reviewers select inline readings, readings next to one line break, or both.
Keep inline as the default.
Accept one LF, CR, CRLF, or line separator immediately before or after the reading.
Keep the reading and each sequence of surrounding letters intact.
Compare alternatives on a single line.
Exclude pages with the observed context in the selected layout by default.

## Alternatives

Joining every line would lose boundaries within the surrounding letters.
Matching two breaks could admit isolated page numbers.

## Consequences

The offsets of the reading keep pointing to the source.
The context span includes any intervening break.
Two neighboring lines can still belong to different columns.
Check the scan before accepting a change.

## Confirmation

Compare both layouts with independent counts.
Verify that their union preserves distinct page counts, example offsets, and evidence on other pages.
