---
date: 2027-01-02
status: proposed
---

# Trace digits between Japanese letters

## Context

A printer can place a genuine number between two letters.
Recognition can also turn a particle next to a kanji into two digits.
A group between hiragana misses the latter case.
A literal search can return the same digits inside a longer number.

## Decision

Keep the existing hiragana selection as the default.
Let callers choose all Japanese neighbors or the pairs outside the default selection.
Apply the [same boundary rule](inspect-readings-at-line-breaks.md) to each complete run and each reading comparison.
Group by the normalized letters and digits.
Use the same selection to cite each occurrence in reading order.

## Alternatives

Guessing a replacement from a frequent reading would obscure dates and quantities.
Expanding the default would change existing counts.

## Consequences

The two disjoint selections can share a page.
A caller can inspect the original reading, filter either neighbor, and trace a group across digit widths.
Each citation preserves the printed spelling and offsets.
Reviewers still need the scan.

## Confirmation

Compare groups with a separate pass over individual pages.
Check source offsets for combining marks, line breaks, and digits with leading zeros.
