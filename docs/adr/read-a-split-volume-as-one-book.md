---
date: 2026-12-31
status: proposed
---

# Read a split volume as one book

## Context

A catalog may index a single volume across many PDFs.
A reader needs one place to search, a stable page link, and one saved position.
The catalog controls which pages and originals a reader can open.

## Decision

Build the Pageium shelf and reader with [relative paths](https://vite.dev/guide/build.html#relative-base).
Keep the ordinary PDF path for single files.
Let a host map volume pages to numbered parts and file pages.
Open each part on demand through [PDF.js](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFDocumentProxy.html).
Offer [page text](keep-verified-readings-with-prepared-pages.md) on request.
Keep tools for managing a catalog outside the reading controls.

## Alternatives

Joining files on disk needs another copy and a new file after each import.
A separate viewer duplicates navigation, accessibility work, and progress handling.

## Consequences

A host must check access to each book, part, and page of text.
A destination inside one PDF can be ambiguous across parts.
Revisit the mapping if volumes need shared outlines.

## Confirmation

Cross a split from a search result, reopen the volume, and follow its page link.
Check direct access, missing parts, keyboard use, and [reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).
