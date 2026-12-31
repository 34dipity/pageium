---
date: 2027-01-01
status: proposed
---

# Pair Japanese terms with printed annotations

## Context

Two Japanese terms can share a printed abbreviation.
A kana annotation can also vary across pages.
Context helps explain each pair.

## Decision

Pair a run of kanji or katakana with a short Latin or kana note in matching parentheses.
Count distinct forms on each side within the selected pages.
Group compatible characters and keep Latin case.
Return the printed text, both spans, and a citation for each example.

Keep a pair on one line by default.
Provide a separate view for a term that crosses a line break or ends immediately before the break.
Keep all matches within one page.

## Alternatives

Folding both sides for search merges abbreviations that differ in case.
Joining every line can attach a list marker to the previous entry.

## Consequences

An observed term can include extra characters or start in the middle of a word.
A pairing establishes proximity.
Check the scan before using a pair to suggest a change.

## Confirmation

Compare pair counts with the cited occurrences.
Test separate books, imported readings, line endings, case, and character width.
