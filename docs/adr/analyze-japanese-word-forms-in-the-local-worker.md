---
date: 2026-12-31
status: proposed
---

# Analyze Japanese word forms in the local worker

## Context

Word counts on [visible pages](analyze-visible-pages-on-demand.md) can split inflected forms of a verb.
A dictionary can group the forms, but its reading may differ from the printed text.
A reader needs the exact passage to verify the analysis.

## Decision

Load [Lindera](https://github.com/lindera/lindera/tree/v2.3.4/lindera-wasm) and its embedded [IPADIC dictionary](https://lindera.github.io/lindera/lindera-ipadic/dictionary_format.html) in the local worker when a request needs Japanese word forms.
Map byte offsets to the original page and check each surface form before citing it.
Keep unknown words and dictionary readings distinct.
Keep the analyzer outside the browser and server runtime.

## Alternatives

The existing segmenter needs no dictionary package but provides no base forms.
A separate Python analyzer can use other dictionaries but requires another installation and process.

## Consequences

The package adds a download to development builds.
Each analysis loads the dictionary and releases it when the worker stops.
Historical spellings and proper names can produce incorrect readings.
Use the printed page to check them.

## Confirmation

Test offsets across scripts, punctuation, and whitespace.
Check counts and cited examples on both library formats.
Verify that ordinary searches work without loading the dictionary.
