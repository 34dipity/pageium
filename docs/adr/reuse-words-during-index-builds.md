---
date: 2027-01-02
status: proposed
---

# Reuse words during index builds

## Context

Small corrections change few readings.
Preparing another index repeats dictionary work for each unchanged page.
A previous index can also contain words from books that left the library.

## Decision

Read the visible books before consulting the local index.
Use the [same checks as word searches](reuse-word-analysis-for-exact-readings.md) for each distinct nonblank reading.
Use the dictionary when the entry or the index fails a check.
Rebuild the field table and word offsets from the words in scope.
Write to an unused path and keep the input file intact.

## Alternatives

A full dictionary pass repeats work on unchanged pages.
Copying the previous field table can keep names and phrases from removed books.

## Consequences

The output depends on the visible text and the current dictionary rules.
Reading and packing the words still costs time.
Use a trusted private file for the same library.
An index can disclose phrases even without the full text.

## Confirmation

Compare all rows and the field table with a fresh build.
Withdraw a book, change whitespace, damage one row, and change the dictionary rules.
Measure time and reuse on the same readings.
