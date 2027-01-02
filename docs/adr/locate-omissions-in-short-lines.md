---
date: 2027-01-02
status: proposed
---

# Locate omissions in short lines

## Context

A scan can lose a phrase between punctuation marks and leave a plausible sentence.
A second reading of the same image can miss the same words.

## Decision

Estimate the most frequent line length on each page of Japanese text.
Require a clear peak and at least one adjacent line close to the estimate.
On short lines, look for spaces after punctuation where the text continues.
Cite the line and the space in the selected reading.
Show the measured length, the estimate, and the counts behind the estimate.

## Alternatives

A single length for a whole book would mix captions, columns, and pages with different type sizes.
A dictionary can miss an omission that leaves the surrounding words intact.

## Consequences

Intentional spacing and changes in layout can produce similar gaps.
Check the scan before changing the text.
Pages with irregular lines may have no results.

## Confirmation

Compare the estimates with direct counts.
Test ordinary paragraph endings, mixed scripts, and ambiguous page layouts.
