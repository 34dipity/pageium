---
date: 2027-01-02
status: proposed
---

# Detect interleaved lines on scans

## Context

A reader can find every word on a page and still lose the thread when lines alternate between columns.

## Decision

Compare each line ending with the first character one and two lines ahead.
Count characters and adjacent pairs within lines on other selected pages.
Use the same text source for counts and comparisons.

Rank each page by its strongest passage of 12, 18, or 24 lines.
Require evidence from both columns and at least three distinct pairs.
Return the original offsets and a comparison for each column.

## Alternatives

Repeated words can span a legitimate line break.
Word boundaries can also depend on the order under investigation.

## Consequences

A page of parallel translations can resemble interleaved columns.
Check the scan before changing the text.

## Confirmation

Compare the results with direct counts.
Test interleaved passages, repeated lines, and page boundaries.
