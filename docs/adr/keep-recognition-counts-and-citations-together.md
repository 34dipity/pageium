---
date: 2026-12-31
status: proposed
---

# Keep recognition counts and citations together

## Context

A page can have more than one [recognition warning](check-recognition-without-changing-the-page.md).
A mismatched closing bracket can be far from the opening bracket.
An extra mark can also interrupt a word without causing a mismatch.

## Decision

Use the same rules for the summary and each occurrence.
Keep offsets for both ends of a mismatched pair.
Map [normalized text](https://unicode.org/reports/tr15/) back to complete [source clusters](https://unicode.org/reports/tr29/) for citations.
Keep blank readings as page findings.

Compare a literal mark between Japanese letters with the same letters side by side.
Report both counts and show examples from the [current selection](analyze-visible-pages-on-demand.md).
Keep the comparison separate from the warning totals.

## Alternatives

Separate copies of the rules could disagree.
A frequency threshold could turn valid speech and punctuation into false alarms.

## Consequences

Grouping similar passages can help a reviewer find a repeated mistake.
Reviewers still need to inspect the printed page.
A rule file change can refresh prepared counts at the next indexing run.

## Confirmation

Compare category totals with every occurrence.
Check both ends of each pair and examples on each side of a comparison.
Verify that changing the catalog can remove a result.
