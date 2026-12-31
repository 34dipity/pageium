# Pageium

Browse scanned PDFs on a NAS and read them continuously in your browser.

## Installation

```sh
# On macOS, install Poppler with `brew install poppler`.
# On Debian or Ubuntu, install Poppler with `sudo apt-get install poppler-utils`.
pdftoppm -v
mise trust
mise install
mise x -- just build
```

## Usage

```sh
mise x -- just serve /path/to/books
```

## Find a passage in a scan

Search the shelf for a phrase.
Pageium lists exact matches first, then spelling variants, then possible recognition errors.
For example, a search for `マイクロホン` can find `マイク口ホン`.
Open the result to see the original passage on the PDF page.
Enclose a phrase in double quotes or `「」` to exclude alternative readings.

Pageium checks the text layer during preparation.
It leaves the PDF, the extracted text, and your reading position intact.
An image without text needs optical character recognition before you can search it.
See [how to inspect the page checks](docs/verification.md#check-a-prepared-library).

## Analyze pages locally

Use [the analysis tools](docs/analysis.md) to inspect cited passages, compare vocabulary, and check readings.
[Trace inflections](docs/analysis.md#trace-an-inflection) to their pages and inspect the words around them.
[Check a name in context](docs/analysis.md#check-a-name-in-context) and compare different interpretations of a spelling.
[Reuse word analysis](docs/analysis.md#reuse-word-analysis) to speed up searches across a library.
[Locate words in one sentence](docs/analysis.md#find-words-in-one-sentence) and check the shortest passage on each page.
[Compare sequences of words](docs/analysis.md#compare-word-sequences) and trace each occurrence in order.
[Compare both readings](docs/analysis.md#trace-a-reviewed-change) and trace repeated corrections.
[Inspect long runs](docs/analysis.md#inspect-long-runs) of digits and punctuation and check the scan.
[Follow a quotation](docs/analysis.md#follow-a-quotation-across-pages) across pages and compare reviewed marks.
[Compare independent readings](docs/analysis.md#compare-independent-readings) with a scan and inspect each proposed change.
[Trace recognition warnings](docs/analysis.md#trace-a-warning-to-the-page) and compare punctuation with the surrounding text.
[Run analyses together](docs/analysis.md#run-analyses-together) to share a reading between searches and checks.
Run `mise x -- just analyze --list` to inspect the commands.
An assistant can use the same tools through a read-only Model Context Protocol (MCP) server.

## Compare a reading with a scan

Open **Page text** in **Contents** or **Find in book** to read a page alongside the scan.
Open **Imported text** on a corrected page to compare the readings.
The PDF keeps its original text layer.

Back up the prepared state and work on a private copy before publishing corrections.
Supply a JSON array on standard input with one object per page.
Use the 64-character book identifier from the reader URL for `book` and a page number starting at 1 for `page`.
Set `before` to the lowercase SHA-256 digest of the current page text in UTF-8, including whitespace.
Set `text` to the complete replacement.
A duplicate page, stale digest, or missing book cancels the entire batch.

```sh
mise x -- node web/src/review.mts .local/prepared/book-text.sqlite3 < readings.json
mise x -- node web/src/embed-library.mts .local/prepared/book-text.sqlite3 --check-only
mise x -- cargo run --locked -- --books /path/to/books --state .local/prepared --prepare only
```

The second command refreshes recognition checks.
The last command prepares the search index for the revised pages.
To undo a correction, submit the first reading from `originals` with the digest of the current reading.
Keep a copy of the batch and database before replacing a PDF or changing extractors.

## Connect a catalog

Serve `web/dist` from a directory URL ending in a slash.
Pageium resolves assets and requests relative to that directory.
The [client](web/src/api.ts) defines the response types and validation rules.
Check permissions on the server for every request, including byte ranges, previews, page records, and search results.

Return `managed: true` from `GET api/library` to replace scanning with a **Catalog** link to `catalog`.
The link carries the search phrase and selected collection as `q` and `series`.
Return a book with an ordered `sheets` array from `GET api/books/{id}`.
Each sheet identifies a PDF `part`, a `page` within that file, and a unique `citation` for the page record.
Number pages from 1 throughout the API.

Serve PDF ranges at `api/books/{id}/parts/{part}` and the cover at `api/books/{id}/preview/1`.
Return JSON from `api/books/{id}/text` with aligned `pages` and `citations` arrays and optional `originals` keyed by volume page number.
Link each citation to `pages/{citation}`.
Check the volume page, total, and citation on every `PUT api/books/{id}/progress`.
For readers with access to the text alone, return `text_only: true`, omit `sheets`, set `progress` to `null`, and deny file and position requests.

Return matches from `api/library/passages`.
A host can include `suggest` on a miss to pass the authorized scope to `related(query, scope, signal)` in `reader-assets/search.js`.
The reader validates the returned matches before displaying them.

## License

Licensed under the [Apache License, Version 2.0](LICENSE-APACHE) or the [Massachusetts Institute of Technology (MIT) license](LICENSE-MIT), at your option.

Contributions use both licenses unless you state other terms.
