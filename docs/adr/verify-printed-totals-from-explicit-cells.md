---
date: 2027-01-01
status: proposed
---

# Verify printed totals from explicit cells

## Context

A historical table can alternate male and female counts.
The last row can appear on the following page.
An ideographic comma can separate thousands in one column and fractions in another.

## Decision

Show numbered fields on each line.
Keep adjacent delimiters and report the location of each field in a cited reading.
Let the caller choose the separator, number format, and lines on each page.
Read the following page when the caller selects lines there.

Use the last selected cell as the printed total or sum the full series without a comparison.
Sum decimal values with integer arithmetic.
Keep missing values unknown.
Callers can choose to count blank fields and dashes as zero in the sum.
Report the difference and preserve the text.

## Alternatives

Guessing the layout can mix unrelated series.
Rounding to a fixed currency precision loses measurements.

## Consequences

A discrepancy calls for inspection of the scan.
A matching sum can hide errors that cancel each other.

## Confirmation

Test exact differences, missing fields, page boundaries, and citation offsets.
Compare the results with independent sums.
