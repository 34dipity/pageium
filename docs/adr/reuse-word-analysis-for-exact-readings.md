---
date: 2026-12-31
status: proposed
---

# Reuse word analysis for exact readings

## Context

Word and sentence searches segment the same text.
Even whitespace can move citations.

## Decision

Build a private [SQLite](https://nodejs.org/api/sqlite.html) index on the analysis machine.
Share [IPADIC fields](https://lindera.github.io/lindera/lindera-ipadic/dictionary_format.html) across pages.
Store word boundaries and field references.
Recover spellings from [visible text](analyze-visible-pages-on-demand.md).

Match the exact UTF-16 text, analyzer version, segmentation rules, and Unicode data.
Check the field table and each page with [SHA-256](https://nodejs.org/api/crypto.html#cryptocreatehashalgorithm-options).
Use the dictionary for missing, stale, or damaged entries.

## Alternatives

Repeated scans save space but delay searches.
Per-page dictionaries duplicate common fields.
Cached results could outlive permissions.

## Consequences

The index can reveal words and their order.
Keep a trusted private file per library.
Checksums detect damage but can't authenticate writers.
Rebuild at an unused path.

## Confirmation

Compare words and citations with direct scans.
Test whitespace edits, corruption, and withdrawn access.
Measure repeated searches.
