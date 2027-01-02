---
date: 2027-01-02
status: proposed
---

# Match lines across readings

## Context

Two readings of a scan can put columns in different orders.
A missing phrase can leave few words in common.

## Decision

Look for two distinct lines of at least eight characters that both readings share.
Compare the remaining lines by their distinct pairs of adjacent characters.
Give extra weight to matching ends that cover the shorter line.
Require a clear lead in both directions.
Show the counts, scores, and original ranges on both sides.
Leave the text unchanged.

## Alternatives

Position can pair unrelated lines.
A search in one direction can reuse a line or hide a tie.

## Consequences

Repeated text or short pages can leave too little evidence for a comparison.
Shared headers can occur on unrelated pages.
Check the page identity and both readings on the scan.
A score measures similarity and gives no estimate of accuracy.

## Confirmation

Compare results with an exhaustive search.
Test reordered columns, repeated lines, missing phrases, and unrelated pages.
Verify that every range selects the original characters.
