---
date: 2026-12-31
status: proposed
---

# Keep name candidates tied to source spellings

## Context

A dictionary can classify the same spelling as a person, place, or ordinary word.
Names in historical text can also be missing from the dictionary.

## Decision

Group [IPADIC](https://lindera.github.io/lindera/lindera-ipadic/dictionary_format.html) proper nouns by spelling and [classification](https://taku910.github.io/mecab/posid.html).
Show the original passage, offsets, and component tags.
Treat readings and roles as dictionary suggestions.

Offer a separate grouping for a family name before a given name or a place before a geographic suffix.
Keep horizontal spaces within the printed span.
Use [current visible pages](analyze-visible-pages-on-demand.md) and keep books separate in the counts.
Count pairs once per sentence with citations for both names.

## Alternatives

Merging spellings hides ambiguity.
Assigning identities needs evidence beyond a shared name.
An external service would disclose passages.

## Consequences

Different people can share a spelling.
A missed name still appears in a literal search.
Co-occurrence provides context but can't establish a relationship.

## Confirmation

Compare counts with a separate scan.
Test alternative roles, line breaks, page boundaries, and withdrawal of access.
Verify each returned span on the cited page.
