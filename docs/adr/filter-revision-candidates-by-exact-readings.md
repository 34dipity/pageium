---
date: 2027-01-01
status: proposed
---

# Filter revision candidates by exact readings

## Context

A reviewer can identify an ambiguous reading before searching for [similar edits](look-for-reviewed-changes-on-other-pages.md).
Other phrases can exhaust the suggestion limit.

## Decision

Match the imported string and replacement independently.
Keep leading zeros, spaces, and combining marks.
An empty string represents an insertion or deletion.

Restrict the search to relevant phrases before scanning targets.
Apply [group keys](group-revision-candidates-by-phrase.md) at the same stage.
Keep all outputs of a selected phrase when counting alternatives on other pages.
Count suggestions after filtering and preserve the limit on indexed edits across the selection.

## Alternatives

Filtering a ranked list can fail before finding a match.
Discarding other outputs during indexing can hide conflicting readings.

## Consequences

A narrow query can succeed when a broader one exceeds the limit.
Each request still reads the visible books.
A match calls for inspection of the scan.

## Confirmation

Compare results with a separate scan for each target page.
Check empty strings, competing readings, repeated phrases, and exact group keys.
Test both sides of each limit.
