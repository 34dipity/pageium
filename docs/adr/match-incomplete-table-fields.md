---
date: 2027-01-02
status: proposed
---

# Match incomplete table fields

## Context

A missing letter can sit at either end of a label.
Neighboring letters can occur in an unrelated column.
One spelling can also refer to more than one record.

## Decision

Select two columns by page and line range in one book and reading.
Match a marked field with complete entries of the same length.
Each marker stands for one grapheme cluster.
Compare the known clusters in Unicode Normalization Form C.
Keep spaces within a field unless the caller asks to ignore ASCII spaces.
Cite every matching row and count distinct spellings.
Keep fields with no matches visible and leave the text unchanged.

## Alternatives

A search for letters on both sides misses gaps at the ends.
Selecting one row can hide competing spellings and repeated entries.

## Consequences

A match can point to a different record.
The scan can still hide the missing text.
A gap of unknown length can exclude the intended entry.
Check both fields on the scans.

## Confirmation

Compare results with an independent search across short fields.
Check exact source ranges, repeated entries, and pagination at the selection limits.
