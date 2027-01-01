---
date: 2027-01-01
status: proposed
---

# Group revision candidates by phrase

## Context

One missing space can dominate [suggestions](look-for-reviewed-changes-on-other-pages.md).

## Decision

Keep the ranked matches as the default.
Group by surrounding letters, input, and output.
Include the book when evidence must come from the same book.
Order groups by their first match and cite it.
Count matches, distinct target pages, and agreements.
Return every match for an exact group key.

Treat an edit as a change to spacing if both strings agree after removing Unicode space separators.
Preserve competing readings.
Apply the filters before pagination.

## Alternatives

Grouping by output alone combines unrelated phrases.
An ordinal could point to a different phrase after the library changes.
Discarding spaces can hide missing word boundaries.

## Consequences

Support varies by target page.
Read the visible library on each call.
A group can disappear between calls.

## Confirmation

Compare every group with a partition of the ranked matches.
Check distinct pages, exact agreement, pagination, and competing readings.
Test both library formats with and without the book restriction.
