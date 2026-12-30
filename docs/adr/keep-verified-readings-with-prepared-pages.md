---
date: 2026-12-31
status: proposed
---

# Keep verified readings with prepared pages

## Context

[Recognition checks](check-recognition-without-changing-the-page.md) suggest matches.
They can't tell whether the printed page contains an unusual spelling.
A verified reading needs to reach both the search index and the reader.

## Decision

Check the book identifier, page number, and digest of the current text before accepting a local edit.
Commit each batch in one [SQLite transaction](https://sqlite.org/lang_transaction.html).
Keep the first reading with each corrected page in the prepared book.
Use the corrected text in search and preserve the PDF for comparison.

## Alternatives

Changing the PDF would invalidate links and reading positions.
An independent corrections database would need a second transfer and a join on every read.

## Consequences

A fresh extraction needs a fresh review.
Length changes can shift highlight positions.
Revisit storage if corrected books outgrow the preparation limit.

## Confirmation

Reject stale, duplicate, and incomplete edits without writing part of a batch.
Test reversal, citations, and highlights before and after a correction.
