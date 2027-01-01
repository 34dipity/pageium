---
date: 2027-01-01
status: proposed
---

# Distinguish lookalikes at the start of a line

## Context

A line number beside katakana can look like part of a word.
A misread character can also occur at the end of a line.
[Comparing whole pages with their lines](compare-warnings-before-and-after-joining-lines.md) finds both cases.

## Decision

Keep the page detector and its citations.
For lookalikes, let the caller select a position in the source text.
Skip tabs and Unicode space separators at the start of each line.
Separate the first character followed by a tab or space separator from other first characters.
Group remaining matches within the line.

Count layouts across the full selection.
Count positions within the selected layout before pagination.
Keep the default response unchanged.

## Alternatives

Dropping line numbers could hide an error in the first word.
Counting positions after normalization loses the spaces.

## Consequences

A reviewer can inspect a word across two lines and return to the starts later.
Reviewers still need the scan to distinguish a numeral from katakana.

## Confirmation

Partition the citations by their original offsets.
Compare both layouts and all three positions with the unfiltered results.
Include indentation, expanded characters, and joined words.
