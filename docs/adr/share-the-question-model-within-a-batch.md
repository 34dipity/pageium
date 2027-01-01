---
date: 2027-01-02
status: proposed
---

# Share the question model within a batch

## Context

Each semantic search verifies and opens a local model.
A [batch](share-book-readings-within-one-request.md) shares a time limit across up to six searches.

## Decision

Open the model when the first search finds an eligible passage.
Keep one encoder for the rest of the request.
Check the directory before reuse.
Compute a fresh vector for each question and compare it with the current index for the selected pages.
End reuse when the worker exits.

## Alternatives

A persistent model could hide changes to the files between requests.
Loading a model for every batch would charge other tools for semantic search.

## Consequences

Repeated searches share the first verified model and its thread pool.
File changes in the same directory take effect on the next request.
A model failure still stops the batch without returning partial results.

## Confirmation

Count loads for repeated questions and verify that a fresh request observes a changed model.
Compare results and citations with individual searches on both library formats.
