---
date: 2027-01-01
status: proposed
---

# Separate dotted leaders from other runs

## Context

Printed dots can dominate a [run ranking](rank-pages-by-the-share-of-text-in-runs.md) on contents pages.
Reviewers use leaders to check page numbers.

## Decision

Select the layout after finding each maximal run.
A leader connects a label to numbers with three or more consecutive dots.
A mixed run can start with a closing bracket or a long vowel mark.
Require a preceding letter and trailing numbers on the same line.
The number can fall inside or after the run.

Apply the same selection to totals, rankings, and citations.
Keep the full page length for density and include all runs by default.

## Alternatives

Removing all dots would hide damaged text on pages without labels or numbers.
Classifying entire pages would hide unrelated runs beside a printed leader.

## Consequences

A number can denote a measurement.
A label on another line leaves a leader outside the selection.
Check the image before interpreting the layout.

## Confirmation

Partition the default runs by layout and compare every source offset.
Test both readings, numbers, line boundaries, and mixed layouts.
