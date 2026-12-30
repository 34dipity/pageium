---
date: 2026-12-31
status: proposed
---

# Rank visible pages with local embeddings

## Context

Word searches can miss paraphrases.
A catalog copy can outlive access.
The assistant needs citations from [visible pages](analyze-visible-pages-on-demand.md).

## Decision

Read visible text on each call.
Look up [Pageium embeddings](rank-related-pages-with-a-local-model.md) by the digest of the normalized text, model revision, and passage rule.
Rank matching entries with the local model and cite the current text.
Report how many pages lack embeddings.

Keep the model and index paths in local settings outside tool arguments.
Prepare vectors and digests outside the tools.
Keep one private index per library.

## Alternatives

Computing every embedding during a query avoids an index but exceeds the time limit on large collections.
Ranking a saved catalog can return withdrawn books.
Word searches remain available without the model.

## Consequences

Each call reads the selected books and loads the model.
Keep the index private because vectors can reveal information about the text.
Text changes can require fresh embeddings.

## Confirmation

Test a withdrawn book, changed text, missing vectors, and an invalid model.
Check that each excerpt maps to current source offsets.
Compare rankings for known topics and unrelated questions.
