---
date: 2027-01-02
status: proposed
---

# Rank substitutions by neighboring letters

## Context

[Exact matches](look-for-reviewed-changes-on-other-pages.md) miss repeated errors between different letters.

## Decision

Learn short replacements between Japanese letters.
Require one Japanese letter as the result.
Preserve numeric dates, minute counts, and katakana in passages without nearby hiragana.

Exclude the target page from every count.
By default, require the edit on two pages.
Skip a phrase if either observed pair occurs on more than two pages.
If the observed phrase occurs on $n$ pages, require the proposed phrase on at least $2(n+1)$ pages.
Multiply that support by the edit count in pages and divide by $n+1$.

## Alternatives

Edit frequency alone favors familiar words.

## Consequences

One page can support both an edit and a phrase.
Check the cited scans before changing text.

## Confirmation

Compare results with direct searches and saved edits.
Test book boundaries, citations, and limits.
