---
date: 2026-12-31
status: proposed
---

# Preserve readings across the priority fix

## Context

The [extractor](prepare-book-text-on-the-library-server.md) revision covers the worker source and the PDF.js version.
A change to process priority can hide prepared books on a server that reads a copied database.
The next local scan can then discard [verified readings](keep-verified-readings-with-prepared-pages.md).

## Decision

Use the existing revision for the worker that respects an inherited lower priority.
Recognize the exact digest of the updated script and PDF.js dependency.
Keep the normal revision calculation for every other combination.

## Alternatives

Rebuilding a library would require a second review.
Ignoring the scheduling code in all future workers could hide a change in extraction behavior.

## Consequences

Both binaries can use the same database without rewriting a book.
The reader still requires the current book identifier.
A change to PDF.js or a different extractor still needs fresh preparation and review.

## Confirmation

Open a prepared reading from the previous worker.
Check the text after a scan and compare extraction at normal and low priority.
Check that a changed dependency and a changed worker invalidate the revision.
