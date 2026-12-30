---
date: 2026-12-31
status: proposed
---

# Derive edit spans from visible readings

## Context

The first difference can hide later corrections on a page.
The [stored readings](keep-verified-readings-with-prepared-pages.md) preserve two texts but omit the order of individual edits.
The same misread sequence can have different corrections.

## Decision

Compare visible readings on demand without normalization.
Align [extended grapheme clusters](https://www.unicode.org/reports/tr29/) with a bounded [Myers search](https://neil.fraser.name/writing/diff/myers.pdf).
Group adjacent insertions and deletions and cite both source ranges.

When the search exceeds its budget, return the changed middle as one coarse span.
Exclude coarse spans from substitution counts.
Show alternatives and keep suspected errors separate from reviewed edits.

## Alternatives

A full distance table finds a shortest alignment but can exhaust memory on long pages.
An edit log preserves intent but can't recover earlier actions.
A single preview remains useful for browsing reviewed pages.

## Consequences

Repeated text can have two equally short alignments.
The observed changes describe the text and can't establish the editor's intent.
Revisit the budget if coarse spans hide recurring errors.

## Confirmation

Reconstruct both readings and compare short cases with a distance table.
Check citations, combined characters, long pages, alternative readings, and distinct page counts.
