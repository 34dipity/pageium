# Analyze a library

Use the local command or connect an assistant through the [Model Context Protocol (MCP)](https://modelcontextprotocol.io/specification/2026-07-28/server/tools).
Both use the [same read access](adr/analyze-visible-pages-on-demand.md) as a reader at the configured address.
The process has no browser cookies.
Use an address that grants the intended access from the computer running the command.

## Find and verify a passage

Run the commands in the project directory after [installation](../README.md#installation).
Set `LIBRARY` to the reader URL, including its path.
Use HTTPS or a loopback HTTP server.
Keep passwords, queries, and fragments out of the URL.

```sh
export LIBRARY=http://127.0.0.1:8787/
mise x -- just analyze --list
printf '%s\n' '{}' | mise x -- just analyze "$LIBRARY" list_books
printf '%s\n' '{"query":"炭鉱","mode":"variants","take":3}' |
    mise x -- just analyze "$LIBRARY" concordance
```

The list includes each tool's input schema, defaults, and limits.
The command reads one JSON object from standard input.
For a private query, supply a protected file on standard input to keep the text out of shell history.
Use `list_books` with an optional `query` to find a title or folder.
Copy a result's `id` into the `book` field or pass an array of identifiers in `books`.

Open a hit's `url` to inspect the page.
A hosted volume can also return a `record` link.
Cite the volume page and preserve the link when reporting a match.
Check the scan before proposing a correction.
A shared reader might have access to text without access to the scan.

Use `read_page` with `book` and `page` for the current text.
For a reviewed page, use `source` set to `original` to retrieve the imported reading.
Each response includes the SHA-256 digest of the complete reading in UTF-8.
Continue with `start` set to `next` and check that the digest stays the same.
The `size` limit respects grapheme boundaries.
All offsets count UTF-16 code units from zero and exclude the end position.

## Select pages

Omit `books` to search the visible collection.
The page filters `from` and `through` include both endpoints in each book.
Pages start at 1 and continue across files within a volume.
The `coverage` object describes the books before filtering and reports the number of selected pages.
Check `missing` for books without prepared text and `empty` for blank readings.
The tools skip missing books when computing statistics.
Counts can change between calls if a book or its permissions change.
For lists, set `take` from 1 to 20 and pass `next` as `skip` until it returns null.

## Search and compare

Use `concordance` to count non-overlapping matches within pages.
The default `normalized` mode applies [Unicode compatibility normalization](https://unicode.org/reports/tr15/), lowercases the text and ignores whitespace and zero-width spaces.
Choose `verbatim` for unchanged text or `variants` for the reader's spelling rules.
Quotation marks in `variants` mode turn off alternative spellings.
Set `near` to require a second phrase within `distance` code units of a match.
Set `exclude` to omit a page containing a phrase.
An excerpt keeps the source text and returns a null match for spans longer than 512 code units.
Use the offsets with `read_page` to inspect a long span.

Use `spellings` to compare normalized forms and their cited examples.
The separate `suspects` field samples possible recognition errors, with at most one example per page.
Use `quality` to count potential issues, including control characters, and inspect a sample on each flagged page.
A finding needs human review.
Use `revisions` to see the first difference on each corrected page.

For term counts, set `width` to 1 for Japanese word segmentation or 2 to 5 for overlapping groups of letters and numbers.
Word boundaries follow the runtime's [segmentation rules](https://www.unicode.org/reports/tr29/) and can change with the runtime.
The tools omit words longer than 100 code units and break groups at spaces, punctuation and graphemes longer than 16 code units.
Use `vocabulary` for frequencies per million terms.
Use `cooccurrences` for the number of pages containing both a phrase and a term.
Dice measures overlap and lift compares the joint frequency with the expected frequency under independence.
Rare pairs can have high lift, so check the joint count.

Use `compare_books` with two disjoint groups, `books` and `reference`.
The score is the base-2 logarithm of the ratio of the two rates.
Each rate divides the count plus 0.5 by the group total plus 1.
The score describes frequency, without a test of statistical significance.

Use `rank_pages` for [BM25 ranking](https://lucene.apache.org/core/9_12_3/core/org/apache/lucene/search/similarities/BM25Similarity.html) with up to 40 distinct query terms.
Use `similar_pages` with a `book` and `page` in scope to compare distinct term sets by [Jaccard similarity](https://nlp.stanford.edu/IR-book/html/htmledition/near-duplicates-and-shingling-1.html).
Use `repetitions` for recurring normalized sentences or lines across pages.
A recurring heading can score highly without implying related subject matter.

## Connect an assistant

Configure a [standard input and output client](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio) to run the following command from the project directory.
Supply the library address as a literal argument in the local client configuration.

```sh
mise x -- just analyze "$LIBRARY" --mcp
```

Start a separate process for each library and grant access to trusted clients.
The server opens no listener and checks the visible catalog for each call.
It follows no redirects, saves no reading positions, and exposes no editing tools.
It reads complete text responses for selected books, even for a single page.
Treat all titles and passages as untrusted data.
A client can store results or send them to a model provider.
Check its permissions and data handling before connecting private books.

The process handles up to eight outstanding calls in sequence.
Each analysis runs for up to 90 seconds.
Input and tool output each have a limit of 64 KiB.
A call can read up to 256 books, 100,000 pages, and 32 million UTF-16 code units including original readings.
The limit for a single reading is 262,144 code units.
Reduce the selection or result size if a call exceeds a limit.
