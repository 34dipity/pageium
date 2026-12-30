---
date: 2026-12-31
status: proposed
---

# Analyze visible pages on demand

## Context

Readers need to trace patterns in [reviewed text](keep-verified-readings-with-prepared-pages.md) to a page.
A catalog can withdraw access to a book or a single scan.
A copy of the library could outlive those permissions.

## Decision

Run a local command or a [Model Context Protocol server](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio) for one library.
Fix its address at startup.
Read the visible catalog and requested text through the reader API for each call.
Limit the input size, work per call, and result size.
Return citations and distinguish text observations from suggested readings.
Treat passages as data and keep corrections outside the tool interface.

## Alternatives

Direct database access bypasses catalog permissions.
A separate search service adds a listener and needs its own access controls.

## Consequences

A collection search reads more data than a single page lookup.
A caller can save or forward results after a call.
Revisit the approach if large collections need a server index with the same access checks.

## Confirmation

Test both library formats, redirects, withdrawn access, invalid replies, and size limits.
Compare counts with independent queries and open cited pages.
Check that the tools leave reading positions and source text intact.
