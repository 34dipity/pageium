---
date: 2026-12-31
status: proposed
---

# Share book readings within one request

## Context

Reviewers often search and check warnings in the same books.
Repeated [downloads](analyze-visible-pages-on-demand.md) cost time and can return different text.

## Decision

Accept up to six read-only analyses.
Check names and arguments before reading the library.
Run analyses in order in one worker.
Cache the catalog and each reading, including missing readings, until the call ends.

Count distinct books, pages and text including originals toward one selection limit.
Apply time and output limits to the group.
Return all results in order or one error.

## Alternatives

A persistent cache could show withdrawn books.
Concurrent downloads could compete with reading on small servers.

## Consequences

Shared pages agree within one request.
Different books can change between downloads.
Each download still requires access.

## Confirmation

Compare results with individual calls.
Count reads for overlapping selections.
Verify edits and withdrawals between calls.
Test combined limits and check that failures return no passages.
