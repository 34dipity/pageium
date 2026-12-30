---
date: 2026-12-30
status: proposed
---

# Check recognition without changing the page

## Context

A PDF can contain lookalike letters or omit characters.
The [reader](search-prepared-text-in-a-resident-process.md) needs the original spelling to highlight a result.

## Decision

Check each page locally when the search process loads a book.
Keep alternative readings separate from the prepared text.
Rank them after direct matches and known spellings.
Use the original passage for display and navigation.
Quoted phrases bypass alternatives.

## Alternatives

Reading each scan again could recover more text but requires images and another recognition engine.
Rewriting the text would lose the link to the printed passage.
Exact search alone misses damaged words.

## Consequences

Alternative readings cost memory and can match intentional spellings.
Revisit the rules if false matches obscure direct results or searches take over half a second.

## Confirmation

Test quoted phrases, short words, ambiguous characters, and page links.
Measure loading and search on prepared books.
