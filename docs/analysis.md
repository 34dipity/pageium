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

## Run analyses together

Use `analyze_batch` to [share the first reading of each book](adr/share-book-readings-within-one-request.md) across one to six analyses.
For example, compare a warning count with the first three affected passages.

```sh
mise x -- just analyze "$LIBRARY" analyze_batch <<'JSON'
{
  "calls": [
    {"tool": "quality", "arguments": {"take": 1}},
    {"tool": "quality_hits", "arguments": {"kind": "bracket", "take": 3}}
  ]
}
JSON
```

Each entry takes the usual arguments for its tool.
Use `{}` for the defaults.
Choose independent analyses and keep batches separate.
The command checks names and arguments before reading the catalog.
Each entry in `results` contains the tool name and its `result` in request order.
Check `coverage.missing` for books without text.
An error stops the group and returns no partial results.

The [limits](#connect-an-assistant) apply to the entire call.
Each distinct book counts once, even when two tools request it.
The worker reads the catalog once and downloads each selected book at most once.
Different books can change between downloads.
The next call reads the catalog again, including after a change in access.

Group `semantic_search` calls for questions about the same books.
The first search with an eligible passage [opens the local model](adr/share-the-question-model-within-a-batch.md).
Later searches in the batch reuse the model.
Each search checks the current index and computes a separate vector if it finds an eligible passage.
Start a separate request after replacing the model files.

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

## Find a passage with missing or misread characters

Use `approximate_passages` when a transcription may differ from a known phrase.
Start with the default of one edit.
An edit inserts, deletes or replaces one Unicode code point after [normalization](#search-and-compare).
Set `edits` to a value from 0 to 3.
The query must contain at most 120 code points before and after normalization.
The normalized length must exceed twice the edit limit.

```sh
echo '{"query":"春の夕暮れ","edits":2,"source":"original"}' |
    mise x -- just analyze "$LIBRARY" approximate_passages
```

The default source is `current`.
The `original` option uses the current reading when the page has no separate original.
Check `source` on each hit.
To inspect a repeated phrase at a known position, select one book in `books` and set `from` and `through` to the same page.
Set `at` to a zero-based UTF-16 offset in the chosen reading.
The match must include the position, with `start <= at < end`.
An offset past the last character yields no hit.

The tool returns the [closest complete span](adr/find-passages-with-bounded-edits.md) on each matching page.
Ties favor the earliest start and then the longest span.
Pages appear in order of increasing distance, with ties in selection order.
Use `total` for matching pages and `exact` for pages with zero edits.
Pass `next` as `skip` to continue.
If `match` is null, inspect the cited range in the selected reading.
Check the printed page before proposing a correction.

## Find a passage by meaning

Use `semantic_search` when you can describe a topic but lack an exact quotation.
The [local model](adr/rank-visible-pages-with-local-embeddings.md) needs the [pinned model files](raspberry-pi.md#find-related-pages) and a private index for each library.
Keep the index outside shared directories.
Vectors and text digests can reveal information about the books.

Prepare an unused path on the computer that runs the command.
Use a separate shell or client configuration for each library.

```sh
umask 077
export PAGEIUM_ANALYSIS_MODEL="$PWD/.local/prepared/semantic"
export PAGEIUM_ANALYSIS_INDEX="$PWD/.local/passages.sqlite3"
mise x -- node web/src/analysis/prepare.mts "$LIBRARY" "$PAGEIUM_ANALYSIS_INDEX"
printf '%s\n' '{"query":"How do plants survive a dry summer?","take":3}' |
    mise x -- just analyze "$LIBRARY" semantic_search
```

Preparation reads the visible collection and reports counts.
The `missing` count covers books without a text response.
Pages with identical normalized text share an entry.
For an update, pass an unused destination and supply the previous index as the last argument.
The command reuses valid matching vectors and leaves the previous index intact.
It rebuilds a page when a stored entry has the wrong type, length, or vector norm.
A database read error stops preparation.
An interrupted run can leave a partial index.
Use it as input for another run and select the completed file in `PAGEIUM_ANALYSIS_INDEX`.
Restart the local server after changing its environment.

Each query reads current text and looks up the selected pages in the index.
A damaged entry for a selected page causes an index error.
Run preparation with the previous file to repair individual entries.
Build from scratch if the database itself is unreadable.
Check `analysis.indexed`, `analysis.blank`, and `analysis.unindexed` before interpreting the results.
A query covers up to 100,000 indexed passages.
Rebuild the index after a text change or search the current text with `rank_pages`.

The model compares the question with passages of up to 400 normalized characters, with 64 characters of overlap.
Each passage receives a `score` based on cosine `similarity` and shared terms.

The default `hybrid` ranking applies the similarity threshold before choosing the highest score on each page.
The threshold depends on the query and shared terms.
For a broader search, set `ranking` to `nearest`.
Each eligible page contributes its closest passage by cosine similarity.
The tool skips the term bonus and returns suggestions even for unrelated questions.
If you omit `contains`, `total` counts indexed pages in this mode.
Check `analysis.filtered` and each passage's `meetsThreshold` flag.
The flag uses the threshold for similarity alone in `nearest` mode.

```sh
printf '%s\n' '{"query":"How do plants survive a dry summer?","ranking":"nearest","take":3}' |
    mise x -- just analyze "$LIBRARY" semantic_search
```

The threshold can omit relevant pages and admit unrelated ones.
The tool returns the highest score per page.
The scores don't measure the probability of a correct answer.
Compare each `context` with the page before quoting it.
Use `read_page` at `context.start` when a match exceeds 512 source units.

### Require a phrase in a passage

If you know a name or a short phrase, pass it in `contains` and ask your question in `query`.

```sh
printf '%s\n' '{"query":"How do plants survive a dry summer?","contains":"roots","ranking":"nearest","take":3}' |
    mise x -- just analyze "$LIBRARY" semantic_search
```

Both rankings [require the phrase before scoring](adr/require-a-phrase-before-ranking-passages.md).
The search uses Unicode Normalization Form KC, converts letters to lowercase, and ignores whitespace, `U+200B`, and `U+FEFF`.
A passage can match even when a higher scoring passage on the page omits the phrase.
The question and the pages used to weight shared terms stay the same.

Check `analysis.matching.pages` and `analysis.matching.passages` before interpreting `total`.
The counts include overlapping passages and precede the relevance threshold.
With `nearest`, `total` counts matching pages.
With `hybrid`, a matching page can fall below the threshold.
Each hit includes `focus.start`, `focus.end`, and `focus.match` for the first occurrence in the chosen passage.
The UTF-16 offsets refer to the current page and include whole grapheme clusters.
A match longer than 512 units has a null `focus.match`.

A long phrase can cross a passage boundary even with the overlap.
Use `concordance` for a search across the full text of each page, including pages without vectors.

## Trace an inflection

Use [local dictionary analysis](adr/analyze-japanese-word-forms-in-the-local-worker.md) for inflections and nearby words.
For example, search for forms of the verb `渡る` or inspect the words within three positions of it.

```sh
printf '%s\n' '{"query":"渡る","part":"動詞"}' |
    mise x -- just analyze "$LIBRARY" lemma_search
printf '%s\n' '{"query":"渡る","distance":3}' |
    mise x -- just analyze "$LIBRARY" nearby_terms
```

Use `morphology` with a `book`, a `page`, and an optional `start` offset to inspect individual words.
Set `source` to `original` for the imported text of a reviewed page.
Each item keeps the printed form separate from the [IPADIC fields](https://lindera.github.io/lindera/lindera-ipadic/dictionary_format.html).
The reading is a dictionary estimate.
Check the source for historical spellings, names, and dialect forms.

Use `lemma_search` for a single word.
The default `field` is `lemma`.
Choose `surface` to search the text of a whole token, including unknown words.
Choose `reading` for kana.
The search treats common hiragana and katakana forms alike.
Matching ignores character width and case.
Use the Japanese `part` and `subtype` from `morphology` to narrow a search.
The `surfaces` summary includes the ten most frequent spellings in the full selection.
Use `concordance` for phrases or to check what the dictionary missed.

Use `word_forms` to count base forms by part of speech and subtype.
Unknown words keep their spelling.
Set `status` to `unknown` or `known` to count one group.
The tool reports rates per million words after filtering and before applying `min`.
Use `nearby_terms` for directed pairs within 1 to 12 words of a match.
Counts include each pair, even when one neighbor appears within range of two matches.
The window stops at page boundaries, paragraph breaks, and sentence punctuation.
A window can span a single line break.

The `analysis` object identifies the package version.
Its counts include punctuation, unknown tokens, and tokens over 120 UTF-16 code units.
Long tokens have a null surface in results.
Frequencies and nearby pairs use tokens of up to 120 code units that contain letters or numbers.
A longer token breaks the window.
The dictionary worker accepts up to 64 KiB of UTF-8 text per selected page.

## Reuse word analysis

Repeated searches can reuse [word boundaries and dictionary fields](adr/reuse-word-analysis-for-exact-readings.md).
Prepare a separate [SQLite](https://nodejs.org/api/sqlite.html) file for each library on the analysis machine.
Choose an unused path in a private directory.
Keep the file as private as the books.
The sequence of entries can reveal names and phrases.

```sh
umask 077
mkdir -p "$PWD/.local"
export PAGEIUM_ANALYSIS_WORDS="$PWD/.local/words.sqlite3"
mise x -- node web/src/analysis/index-words.mts "$LIBRARY" "$PAGEIUM_ANALYSIS_WORDS"
printf '%s\n' '{"part":"名詞","take":5}' |
    mise x -- just analyze "$LIBRARY" word_forms
```

Preparation reads the visible books and stores word data once for each distinct nonblank reading.
The initial token count covers distinct readings.
Query counts include every selected occurrence.
All word tools read the current catalog and selected books on each call.
A page can reuse offsets when its entire text, dictionary rules, and runtime versions match.
The tool takes the spelling, page number, and citation from the current response.
Changes to whitespace invalidate a match.

Check `analysis.reused` for matching pages and `analysis.analyzed` for pages handled directly, including empty pages.
The tools use the dictionary if the index is missing or invalid.
[SHA-256 checksums](https://nodejs.org/api/crypto.html#cryptocreatehashalgorithm-options) can detect accidental damage.
Use files from a trusted source because a writer can also change the checksums.

When you rebuild the index, the command can [reuse words from the current file](adr/reuse-words-during-index-builds.md).
Leave `PAGEIUM_ANALYSIS_WORDS` set to a trusted file for the same library.
Pass an unused path as the destination.

```sh
mise x -- node web/src/analysis/index-words.mts "$LIBRARY" "$PWD/.local/rebuilt.sqlite3"
```

The command reads the visible books and checks the current file for each distinct reading.
It uses the dictionary for changed text and for missing, damaged, or incompatible entries.
The command packs words and dictionary fields from the current readings.
The command leaves the original file intact.
The `reused` and `analyzed` counts add up to `distinct`.
All three counts exclude blank pages and duplicates.
Check `books`, `pages`, and `missing` before switching files.
Unset `PAGEIUM_ANALYSIS_WORDS` before a build to analyze all readings from scratch.
Point `PAGEIUM_ANALYSIS_WORDS` at the completed file and restart any local MCP session.
Unset the variable for direct analysis.

## Find words in one sentence

Use `find_passages` to locate two to six distinct words in any order.
For example, search for a noun and a verb within a span of ten words.

```sh
printf '%s\n' '{"terms":["海","渡る"],"span":10}' |
    mise x -- just analyze "$LIBRARY" find_passages
```

Each term must match one dictionary token.
Choose `lemma`, `surface`, or `reading` for the whole query with `field`.
Use `surface` for unknown words.
Check the tokens with `morphology` if a compound fails to match.
The search uses the word and sentence boundaries of `nearby_terms`.
The span includes both endpoints and counts words between them.
It defaults to 20 and ranges from the number of terms to 64.

The result counts matching sentences in `matches` and matching pages in `total`.
Each page contributes its shortest span, with ties going to the first occurrence.
The shortest spans come first.
Check each entry in `terms` for the spelling and offsets in query order.
Read `context` for the words in printed order and the page link.
Read the passage before drawing conclusions about how the words relate.

## Compare word sequences

Use `word_sequences` to [count consecutive words](adr/count-consecutive-words-in-sentence-order.md) that include a given word.
Set `width` to a number from 2 to 6.
The default is 3.
For example, look for a particle between a noun and a verb.

```sh
printf '%s\n' '{"query":"渡る","width":3,"min":2}' |
    mise x -- just analyze "$LIBRARY" word_sequences
printf '%s\n' '{"terms":["海","を","渡る"]}' |
    mise x -- just analyze "$LIBRARY" sequence_hits
```

Choose `lemma`, `surface`, or `reading` with `field`.
The default is `lemma`.
The windows follow the sentence boundaries of `nearby_terms`.
They keep particles and ignore punctuation within a sentence.
A missing dictionary form breaks a window in `lemma` mode.
A missing reading does the same in `reading` mode.
A normalized word with whitespace or more than 120 code points also breaks a window.
Use `surface` for unknown words.

The `matches` and `distinct` counts cover all matching windows before the `min` filter.
The count includes overlapping windows.
A window with two copies of the query counts once.
Each entry gives the occurrence, page, and book counts in order of ranking priority.
Ties follow the order of first appearance.
The `sample` offsets cover the first occurrence.
The tool accepts up to 1,250,000 distinct sequences.
Together the keys can contain up to 24,000,000 UTF-16 units, including a space between words.

Pass one entry's `terms` to `sequence_hits` with the same `field` and selection.
The tool preserves word order and accepts repeated terms.
Its `total` should match the entry's `count` if the readings stay the same.
Each hit includes a passage and the original spelling and offsets of every word.
For a span over 512 UTF-16 code units, `context.match` is null.
Use `read_page` at `context.start` to check the text between words.

## Compare terms with printed notes

Use `annotation_pairs` to compare [Japanese terms and notes in parentheses](adr/pair-japanese-terms-with-printed-annotations.md).
For example, `vary: "term"` finds a note that follows two or more different terms.
Select `vary: "annotation"` to look for two or more notes beside one term.
Choose `either` for both patterns or keep the default `all` for every pair.

```sh
printf '%s\n' '{"annotation":"Cu","vary":"term"}' |
    mise x -- just analyze "$LIBRARY" annotation_pairs
printf '%s\n' '{"annotation":"Cu","term":"銅"}' |
    mise x -- just analyze "$LIBRARY" annotation_hits
```

A term is a run of kanji or katakana before the opening parenthesis.
Up to eight spaces, fullwidth spaces, or tabs can separate the term and the note.
The parentheses must match in width.
Choose `kind: "kana"` for hiragana and katakana or `kind: "latin"` for a note with at least one Latin letter.
A Latin note can include accented letters, Greek symbols, digits, subscript digits, and symbols such as a hyphen or a plus sign.
Single spaces can separate words when the note includes two adjacent Latin letters.
A middle dot can separate parts of a Latin or kana note.
Use the entire note in a filter.
For example, `Magnetite:Fe₃O₄` matches `Magnetite:Fe3O4`.
The default includes both kinds.

Each side supports 1 to 24 code points before and after [Unicode compatibility normalization](https://unicode.org/reports/tr15/) with `NFKC`.
Matching preserves Latin case and groups compatible characters, so `Ｃｕ` matches `Cu`.
The default `line` layout keeps each pair on one line.
Use `layout: "joined"` to inspect a single line break inside a term or immediately after it.
An annotation after a split word can appear in both views with different terms.
Keep the counts separate.

Each row gives the number of distinct `terms` for its note and the number of distinct `annotations` for its term.
Both counts use the selected pages, source, layout, and kind before the exact `term` and `annotation` filters.
The limit is 50,000 distinct pairs before those filters.
The result reports the matching pairs in `total` and their combined frequency in `occurrences`.
Pairs rank by frequency, then page count, then first occurrence.

Pass both fields from a row to `annotation_hits` with the same selection, source, layout, and kind.
Compare its `total` with the row's `count`.
Each hit and each `sample` cites the original span of the term from `start` to `termEnd` and the note from `noteStart` to `noteEnd`.
Offsets count UTF-16 code units and exclude the end.
Use `source: "original"` for imported text.
Pages without a separate import report `source: "current"`.
Check the scan before interpreting any pair.
A term can start midword, and a kana note can be a comment or a list marker.

## Check a name in context

Use `name_candidates` to rank proper nouns by spelling and [dictionary role](adr/keep-name-candidates-tied-to-source-spellings.md).
Each row reports occurrences, distinct pages, distinct books, and a cited example.
Set `min` to 3 to find names that occur at least three times.
Use `kind` for `person`, `place`, `organization`, or `other`.
Use `role` for `family`, `given`, `country`, or `general`.
A single spelling can have more than one classification.
Set `minInterpretations` to 2 to find such spellings.
The count covers all observed combinations of kind and role before filtering.

```sh
printf '%s\n' '{"minInterpretations":2,"take":5}' |
    mise x -- just analyze "$LIBRARY" name_candidates
printf '%s\n' '{"query":"山田太郎","mode":"joined","role":"full"}' |
    mise x -- just analyze "$LIBRARY" name_mentions
printf '%s\n' '{"anchor":"山田太郎","mode":"joined","kind":"place"}' |
    mise x -- just analyze "$LIBRARY" name_pairs
```

The default `single` mode counts individual words.
In `joined` mode a family name and given name form a `full` name.
A place and a geographic suffix form an `area`.
A joined name replaces both components in the counts.
Spaces and tabs can separate the parts.
The span must fit in 120 UTF-16 code units on one line.
The term omits the spaces and tabs.
The citation preserves them.

A space can change a dictionary tag.
If a family name precedes another proper noun across a space, the tool can check the spelling without the space.
It accepts a second reading when the two words keep their boundaries and form a family name and given name.
Look for `joinedSpelling` in `basis` and check the original tags in `parts`.
The `reclassified` count covers the mentions from the second reading.
For pairs, it covers the first companion per sentence.

Pass a term as `query` to `name_mentions` with the same mode.
Inspect the cited passage and the offsets of each component.
Omit the filters for kind and role to compare all interpretations.
Use `concordance` for words the dictionary missed.

Use `name_pairs` to find a different spelling in the same sentence as an `anchor`.
Limit the anchor with `anchorKind` and `anchorRole`.
Filters for `query`, `kind`, and `role` apply to the companion.
The tool counts each companion classification once per sentence and cites the first occurrence of both names.
Check `sentences` for the number of sentences containing the anchor.
Shared spellings can refer to different people.
Read both passages before inferring a connection.

## Compare a possible omission

Use `context_variants` with phrases in `left` and `right`.
Within each page, each left phrase pairs with the nearest right phrase within `gap` normalized text units.
A unit preserves a complete source grapheme and any adjacent characters that normalize together.
The default is three units.
Choose a gap from zero to twelve.
The tool ranks observed forms by distinct page count and then by occurrences.
An empty form can represent adjacent phrases or intervening whitespace.
Check the cited `sample` to distinguish them.
A common form can still be wrong for a particular passage.

## Find alternative readings in context

Use `reading_alternatives` when you know the suspect text but need to find the [phrases around it](adr/compare-readings-between-japanese-letters.md).
For example, a scan can read a letter as a digit.
Start with a literal from `digit_contexts` or `revision_patterns`.

```sh
printf '%s\n' '{"reading":"10","take":5}' |
    mise x -- just analyze "$LIBRARY" reading_alternatives
printf '%s\n' '{"reading":"11","width":1,"gap":1,"minPages":1,"source":"original"}' |
    mise x -- just analyze "$LIBRARY" reading_alternatives
```

The literal contains one to eight Unicode code points.
Omit whitespace, control characters, and format characters.
Case and character width matter.
Each match starts and ends on a grapheme boundary.
Choose `width` from one to four characters on each side.
Each character is a Japanese letter by default.
The default is two.
By default, spaces, punctuation, and line breaks interrupt a sequence of letters.

Each item pairs an `observed` reading with an `alternative` between the same `left` and `right` contexts.
The comparison groups letters by [Unicode Normalization Form C](https://unicode.org/reports/tr15/).
The tool excludes alternatives with the same canonical form as the literal.
Set `gap` from zero to four to limit the number of letters in an alternative.
The default is three.
An empty `form` means the two sides are adjacent.
The tool counts overlapping occurrences.
Two alternatives can start at the same position and end at different positions.

By default, `evidence` is `other_pages`.
For each context, the tool excludes pages with the literal in that context from the alternative counts.
Use `all` to include them.
For a single page, also set `minPages` to 1.
By default, each alternative must appear on at least two pages.
The tool ranks alternatives by distinct pages and then by occurrences.

Check `occurrences`, `pages`, and `contexts` for the literal before filtering.
The `total` field counts qualifying pairs of a context and an alternative.
The tool accepts up to 50,000 contexts and 50,000 pairs before filtering by `minPages`.

Each `sample` preserves the text and its citation.
The offsets `start` and `end` cover the reading.
The offsets `from` and `to` include both sides of the context.
Set `source` to `original` to compare imported readings where available.
Use the source on each sample with `read_page`.
A frequent alternative can belong to another word.
Check the scans before changing a reading.

Use `reading_examples` to follow every occurrence in a row.
Keep the same selection, source, boundary, layout, and evidence setting.
Pass the row's `left`, `right`, and the literal `reading`.
Both sides must have the same number of characters.
Omit `alternative` for the literal matches.
Set it to `alternative.form` to inspect that form, including an empty string for adjacent characters.

```sh
printf '%s\n' '{"reading":"10","left":"学校","right":"来る"}' |
    mise x -- just analyze "$LIBRARY" reading_examples
printf '%s\n' '{"reading":"10","left":"学校","right":"来る","alternative":"に"}' |
    mise x -- just analyze "$LIBRARY" reading_examples
```

If the literal no longer occurs in the same context, the query returns no examples.
Check the selection and repeat the comparison if counts change.

### Compare readings beside punctuation

Set `boundary` to `punctuation` to [use one punctuation mark in the context](adr/compare-readings-beside-punctuation.md).
The default is `letters`.
A single [Unicode punctuation character](https://www.unicode.org/reports/tr44/#General_Category_Values) replaces the nearest letter on one side.
Count the mark in `width`.
Use Japanese letters for the rest of the context and for any nonempty alternative.

For example, a stray stroke before a comma can resemble the numeral `一`.
Compare the literal with the same context without the stroke.
Then follow the examples of the empty form.

```sh
printf '%s\n' '{"reading":"一","boundary":"punctuation","width":1,"gap":0}' |
    mise x -- just analyze "$LIBRARY" reading_alternatives
printf '%s\n' '{"reading":"一","boundary":"punctuation","left":"い","right":"、","alternative":""}' |
    mise x -- just analyze "$LIBRARY" reading_examples
```

The comma and a full stop lead to separate counts.
A mark on the left, such as a closing bracket before a number, stays on the left in the comparison.
Keep the same `boundary` and `layout` for both tools.
The context offsets include the mark.
Check the scan before removing a stroke.
It can be part of a printed number.

### Inspect readings next to a line break

Set `layout` in [`digit_contexts`](#inspect-digits-between-hiragana), `reading_alternatives`, and `reading_examples` to [check a reading at a line boundary](adr/inspect-readings-at-line-breaks.md).
The default `inline` requires the reading and both sides to share one line.
Choose `wrapped` for one break immediately before or after the reading.
Choose `all` to combine both layouts.

```sh
printf '%s\n' '{"digits":"10","layout":"wrapped"}' |
    mise x -- just analyze "$LIBRARY" digit_contexts
printf '%s\n' '{"reading":"10","width":1,"layout":"wrapped"}' |
    mise x -- just analyze "$LIBRARY" reading_alternatives
```

A line feed, carriage return, CRLF pair, or Unicode line separator counts as one break.
Spaces, blank lines, paragraph separators, and breaks on both sides keep the reading out of the results.
A break within the literal or within either side of the context also interrupts the match.
Check the scan for a heading, a printed number, or a change of column.

In a sample of the literal, `start` and `end` cover the reading.
In `reading_alternatives` and `reading_examples`, `from` and `to` include the context and any intervening break.
The grouped contexts omit the break.
Each page counts once across both layouts in `all`.
Keep the same layout when checking examples.
By default, a page with the literal in the selected layout provides no alternatives for the same context.
Alternative forms and their contexts must always share a line.

## Trace a reviewed change

Use `revisions` for the first difference on each reviewed page.
Use `revision_spans` to see later changes and inspect `original` and `current` with their own offsets.
A span groups adjacent insertions and deletions.
An empty match marks a position between characters or a page boundary.
Use `read_page` at the returned start when a match exceeds 512 UTF-16 units.

The [comparison](adr/derive-edit-spans-from-visible-readings.md) preserves punctuation, spaces, and combined characters.
It aligns extended grapheme clusters after skipping the common prefix and suffix.
A page gets one coarse span if the search needs more than 128 insertions and deletions or more than 250,000 matching steps.
A coarse span can include unchanged text.
Repeated characters can yield different valid alignments.

Use `revision_patterns` to group identical pairs of readings.
Each side can contain up to 32 Unicode code points.
Check `coarse` and `long` for excluded spans across the selected pages.
The results rank pairs by distinct pages and then occurrences.
Each item's `alternatives` counts all observed outputs for its input, including the displayed output.

```sh
printf '%s\n' '{"imported":"00","take":5}' |
    mise x -- just analyze "$LIBRARY" revision_patterns
printf '%s\n' '{"imported":"00","replacement":"っ","take":5}' |
    mise x -- just analyze "$LIBRARY" revision_spans
```

The `imported` and `replacement` filters match literal text and exclude coarse spans.
An empty `imported` selects insertions and an empty `replacement` selects deletions.
The `coarse` count covers the selection before filtering.
The comparison describes differences between readings.
An edit history can include other intermediate changes.

## Find other pages to check

Use `revision_candidates` to [look for the same phrase](adr/look-for-reviewed-changes-on-other-pages.md) without supplying a suspect reading.
The tool looks for the imported text of a short edit between matching Japanese letters.
It preserves the spelling of both sides and checks character boundaries.

```sh
printf '%s\n' '{"target":"unreviewed","take":5}' |
    mise x -- just analyze "$LIBRARY" revision_candidates
printf '%s\n' '{"kind":"replacement","evidence":"same_book","minPages":1}' |
    mise x -- just analyze "$LIBRARY" revision_candidates
printf '%s\n' '{"target":"original","width":3}' |
    mise x -- just analyze "$LIBRARY" revision_candidates
```

Start with the current text.
Set `target` to `unreviewed` to search pages without a separate imported reading.
The book selection and page range apply to both targets and examples.
Use `same_book` to keep examples within each book.
By default, the search uses the whole selection and requires two other pages with the same edit.

Each result cites the `target` and a `sample` edit on another page.
Inspect the `target` and `sample` scans before deciding whether `output` fits `target.match`.
The rank uses the number of supporting pages, then the number of occurrences.
Both counts exclude the entire target page.
The `competing` count includes other outputs on the remaining pages even below `minPages`.
Repeated scans can inflate support.
A quotation mark or a different name can be correct in context.

Choose `insertion`, `deletion`, or `replacement` with `kind` to narrow the search.
An insertion has an empty match and a deletion has an empty output.
The `width` setting requires one to four unchanged Japanese letters on each side, with two by default.
Each changed string can span up to four Unicode code points.
The search skips controls, format characters, invalid surrogates, line separators, and paragraph separators.

Set `target` to `original` to compare ranked suggestions with recorded changes.
The comparison excludes pages with a coarse difference.
A suggestion counts toward `sameEdit` when the imported offsets and output agree exactly.
Compare `sameEdit` with `total` to measure consistency with earlier edits.
Other targets return `null` for agreement.
Each suggestion counts once, even when two suggestions overlap.

Each call supports 50,000 indexed edits, 50,000 suggestions, and 500,000 comparisons of an output with a target page for a phrase.
Narrow the selection or increase the context width if a call reaches a limit.

### Check a specific change

Pass the exact `imported` text from `revision_patterns`.
Add `replacement` to check one suggestion or use it on its own to find other inputs for the same reading.

```sh
printf '%s\n' '{"imported":"01","width":1,"view":"groups"}' |
    mise x -- just analyze "$LIBRARY" revision_candidates
printf '%s\n' '{"imported":"01","replacement":"に","width":1,"minPages":1}' |
    mise x -- just analyze "$LIBRARY" revision_candidates
```

The [filters](adr/filter-revision-candidates-by-exact-readings.md) preserve leading zeros, spaces, and combining marks.
An empty `imported` selects insertions.
An empty `replacement` selects deletions.
Each string has the same four code point limit as a suggested change.
When following a group, any supplied strings must match its `input` and `output`.

The tool filters phrases before counting comparisons and suggestions.
The `indexed` count and limit cover all eligible edits before filtering by string, spacing, or group.
The `competing` count still includes other readings for the selected phrase.
A suggestion can match the requested replacement and still conflict with other examples.

### Review repeated suggestions together

Set `view` to `groups` to [group matches by phrase and output](adr/group-revision-candidates-by-phrase.md).
Try `spacing` set to `exclude` to find changes to letters, digits, or punctuation.
Use `only` to check word boundaries.
The default `all` includes both.

```sh
printf '%s\n' '{"view":"groups","spacing":"exclude","take":5}' |
    mise x -- just analyze "$LIBRARY" revision_candidates
printf '%s\n' '{"spacing":"exclude","group":{"left":"海辺","input":"0","right":"温泉","output":"の"}}' |
    mise x -- just analyze "$LIBRARY" revision_candidates
```

A change to spacing leaves the same text after removing Unicode space separators from both strings.
Replacing a digit with a space still changes the text.
The filter preserves the counts of indexed changes and competing readings.

Each `group` contains the exact `left`, `input`, `right`, and `output` strings.
With `evidence` set to `same_book`, the key includes the book.
Groups follow the order of their first ranked match.
Inspect the target and example in `first` before following a suggestion.
Support can vary across the target pages.

Each item reports `matches`, distinct target `pages`, and `sameEdit` for the group.
The summary counts suggestions in `total` and distinct groups in `groups`.
Compare `sameEdit` with `total` for the whole search or with `matches` for one group.

Use the default `matches` view to follow a group.
Copy its `group` object and keep the search settings.
Start with `skip` at zero.
Pass `next` as `skip` to continue in the same view.
If the library changes, refresh the groups.

### Check the same replacement in another phrase

Use `substitution_candidates` when the same error occurs [between different letters](adr/rank-substitutions-by-neighboring-letters.md).
Suppose a scan reads `山11登る` and another reads `海11行く`.
If both reviews change `11` to `に`, look for a third use such as `庭11咲く`.
The tool also checks how many other pages contain `庭に咲`.

```sh
printf '%s\n' '{"imported":"11","replacement":"に","take":5}' |
    mise x -- just analyze "$LIBRARY" substitution_candidates
printf '%s\n' '{"evidence":"same_book","target":"original","take":5}' |
    mise x -- just analyze "$LIBRARY" substitution_candidates
```

Compare the suspect `target`, an earlier edit in `sample`, and the proposed wording in `phrase`.
The last two examples may come from the same page.
Check the print before changing a reading.
A number in parentheses may mark a list item.

Start with `target` set to `current`.
Use `unreviewed` for pages without a separate original.
Use `original` to [compare with saved edits](#find-other-pages-to-check) through `sameEdit`.
The tool skips pages with coarse differences when learning edits or checking originals.
The current reading on those pages can still supply examples of a phrase.
The search uses the selected books and page range for both evidence and targets.
Set `evidence` to `same_book` to restrict each example and its support counts to the book that contains the target.
The default is `selection`.

The tool learns edits between two unchanged Japanese letters.
The `imported` field accepts one to three letters, marks, decimal digits, or mathematical symbols.
A digit can also appear in parentheses or before a period or colon.
The replacement must be one Japanese letter.
The tool excludes the Japanese numerals from zero through nine as replacements.
The tool protects numbers such as `7月11日` at the end of a sentence and times such as `同三十分`.
A date followed by more letters still needs review.
A change from one katakana character to hiragana requires hiragana within seven code points on either side.

Every support count excludes the entire target page.
The edit must appear on at least `minPages` other pages.
The default is two.
The `maxPairPages` setting limits how often each pair can occur in the current text.
By default, each pair, such as `庭11` or `11咲`, can occur on at most two other pages.
The tool returns both counts as `leftPages` and `rightPages`.
If `observed` pages contain `庭11咲`, at least twice as many as `observed + 1` must contain `庭に咲`.
The score is `pages * proposed / (observed + 1)`, where `pages` counts pages with the edit and `proposed` counts pages with the proposed phrase.
The score determines the review order.
A high score can still point to a correct reading.

A call supports 50,000 indexed edits, 50,000 suggestions, and 2,000,000 comparisons across both passes.
The tool first checks how often each neighboring pair occurs.
A pair on more than `maxPairPages + 1` distinct pages rules out every target that contains the pair.
Each remaining occurrence costs one comparison per recorded replacement on each pass.
The detailed comparison supports up to 500,000 distinct pairs and phrases combined per evidence group.
Select fewer pages or set `imported` to narrow the search.

## Inspect digits between hiragana

Use `digit_contexts` to [trace one to four digits](adr/trace-digits-between-japanese-letters.md) between Japanese letters.
The default search reads the current text and requires a hiragana letter on each side.
Set `neighbors` to `other` to check the remaining pairs or `all` to search both sets.
A page can contain both kinds of pairs.
Set `layout` to `all` to include [matches at a single line break](#inspect-readings-next-to-a-line-break).

For example, find groups with the digits 01, then trace each occurrence between two specific letters.

```sh
printf '%s\n' '{"digits":"01","neighbors":"all","layout":"all"}' |
    mise x -- just analyze "$LIBRARY" digit_contexts
printf '%s\n' '{"digits":"01","neighbors":"all","layout":"all","view":"hits","left":"第","right":"章"}' |
    mise x -- just analyze "$LIBRARY" digit_contexts
```

Set `digits` to an ASCII string to keep leading zeros.
The grouping combines full-width and ASCII digits and uses [Unicode Normalization Form C](https://www.unicode.org/reports/tr15/) for each letter.
Groups sort by distinct pages, then by occurrences, with ties in reading order.
The first `sample` in each group keeps the source spelling.
Use `left` or `right` to select one neighbor.
To follow a group, copy its `left`, `digits`, and `right` into the same query and set `view` to `hits`.
The hit view lists individual matches in reading order.
Its `total` field counts matches.
Pass `next` as `skip` to continue.

Set `source` to `original` to check the imported text on reviewed pages.
Citations on pages without a separate reading use `current`.
The UTF-16 offsets `start` and `end` enclose the digits.
The wider range from `from` to `to` includes the neighbors and any line break.

Check the number of distinct pages and inspect the scan.
A date, quantity, or label can appear inside a phrase.
A frequent substitution can be wrong on another page.
The `revision_patterns` and `digit_contexts` tools each support up to 50,000 distinct groups.

## Locate a printed date

Use `date_mentions` to [trace a date to its wording](adr/trace-dates-to-the-printed-form.md).
Start with the current text.
For reviewed pages, set `source` to `original` to repeat the search on the imported text.
Each item gives the reading, passage, and UTF-16 offsets.

```sh
printf '%s\n' '{"era":"昭和","year":8,"month":5,"day":3}' | mise x -- just analyze "$LIBRARY" date_mentions
printf '%s\n' '{"unmarkedYear":1933,"line":"wrapped"}' | mise x -- just analyze "$LIBRARY" date_mentions
printf '%s\n' '{"range":"out_of_range","source":"original"}' | mise x -- just analyze "$LIBRARY" date_mentions
```

The first query matches `昭和八年五月三日` and `昭8・5・3`.
A year can use digits, Japanese numerals, or `元` for the first year of an era.
Set `era` to `明治`, `大正`, `昭和`, `平成`, `令和`, or `unmarked`.
The last choice finds dates that lack an era.
A single initial can mark an era in a compact date.

In `昭和八（一九三三）年` and `一九三三（昭和八）年`, `year` is 8 and `unmarkedYear` is 1933.
For `一九三三年`, both fields hold 1933.
For `昭和八年`, `unmarkedYear` is null.
The tool preserves the numbers on the page without converting between calendars.

Set `format` to `marked` for dates with `年` or `compact` for dates with two matching separators.
Compact dates without an era need four year digits and one or two characters each for the month and day.
Use `precision` to select `fiscal` for `年度`, `year` for a year alone, `month` for a year and month, or `day` for a complete date.
The default search stays on a single line.
Set `line` to `wrapped` to check marked dates that span one line break on a page.
Check the layout for breaks between unrelated columns.

Use `range` to select `in_range` or `out_of_range`.
The tool flags zero years, months outside 1 to 12, and days outside 1 to 31.
The `outside` field lists the affected components.
An impossible date such as February 31 can pass the numeric check.
Compare the results with the scan before editing a page.

## Compare chronology entries

Use `timeline_entries` to [link a row to its year and section](adr/keep-chronology-entries-with-their-headings.md).
Search event text with `query` or narrow a section heading with `section`.
Both filters use [normalized text](#search-and-compare).
The text filter excludes the date label.

```sh
printf '%s\n' '{"query":"開通","year":1930,"take":3}' |
    mise x -- just analyze "$LIBRARY" timeline_entries
```

Look for a year heading such as `一九三〇(昭五)`, `一九三〇年(昭和五年)` or `1930年`.
A section starts with `月日` and a title or ends in `関係事項`.
Both headings must appear on the selected page.
The tool can skip a sentence fragment after a section title.
It leaves undated lines out of the results.
Each item cites the whole line, the year in `heading`, and the title in `section`.
Check the three spans and the page image before using a date.

The `label` field keeps the printed date.
The default `kind` is `all`.
Choose `day` for a complete date such as `三・二一` or `month` for a month such as `3・`.
Choose `range` for months such as `3～5`.
Use `unclear` to check labels with missing digits such as `三・□`, `1・2□`, and `三～□十`.
A field that includes `□`, `〓`, or the Unicode replacement character has a null value.
Read the next row under the same headings.
Use `invalid` for a number outside its range, such as April 31 in the Gregorian calendar.

Use `year` for the four printed digits.
The tool preserves the era label without converting it.
A `month` filter checks the starting month of a range.
The last month appears in `throughMonth`.
A `day` filter checks the printed day.
A missing number returns null.
The `counts` object reports each kind before the kind filter and pagination.
The `total` and `pages` fields include the kind filter.

Use `timeline_overlap` to compare complete dates from at least two books.
Raise `minBooks` to require more books.
To compare one volume with the rest, pass its identifier as `anchorBook`.
Include the volume in `books` if you limit the selection.
The first sample for each matching date comes from the selected volume.
Check `list_books` if you get no matches.
Both tools accept the same date filters and `source`.
Select `original` to use imported readings where available.
Check each citation for the reading that supplied the row.

```sh
printf '%s\n' '{"year":1930,"take":3}' |
    mise x -- just analyze "$LIBRARY" timeline_overlap
```

The `entries` and `dates` fields count rows and distinct dates before applying `minBooks` and `anchorBook`.
The comparison supports up to 50,000 distinct dates.
The `matchedEntries` and `total` fields count rows and dates after applying both filters.
Each result includes two samples from different books.
Pass the year, month and day to `timeline_entries` with `kind` set to `day` to read every matching row.

The date can refer to a newspaper report.
Check whether both books describe the same event and whether they share a source.

## Follow era years across pages

Use `era_timeline` to [trace each month to its printed era year](adr/trace-chronology-months-to-printed-era-years.md).
Select one book with `book` and the inclusive page range of one chronology with `from` and `through`.
Set `BOOK` to the identifier from `list_books`.
For example, search the events in the sixth month of the eighth year of `昭和`.

```sh
printf '{"book":"%s","from":3,"through":5,"era":"昭和","year":8,"month":6,"query":"学校"}\n' "$BOOK" |
    mise x -- just analyze "$LIBRARY" era_timeline
```

Each row starts with a label, an ideographic space, and an event.
A `printed` row gives an era year such as `昭和八` or a year and month such as `昭和八・五`.
Use a full era name from `明治` through `令和`.
The first year can use `元`.
The parser accepts Arabic digits, fullwidth digits, and kanji numbers through 99.
It keeps the era and the number on the page without converting the date.
A year without a month has a null `month`.

A `carried` row gives a month without a year.
It takes the year from the last valid year label in a continuous run of rows.
A run can cross a page boundary.
The tool stops at a blank line, a different line format, or a gap between pages.
An explicit year starts a fresh run.
Compare the event and its `yearLabel` with the scans.
Adjacent tables can share a layout.

A `backward` row gives a lower month than the preceding row.
Check `previous` for the preceding label.
An `invalid` row gives year zero or a month outside 1 through 12.
Both conditions stop the run.
The tool preserves the printed numbers and leaves the year blank when the row gives a month without a year.
A month without a year to draw on has kind `missing`.

The tool reads the sequence before applying the `era`, `year`, `month`, and `query` filters.
The query searches the event text and excludes the date label.
The `counts` object reports each kind before the `kind` filter and pagination.
Use `source` set to `original` to inspect imported text where available.
Check the source on each citation.
For chronologies with year and section headings, use `timeline_entries`.

## Compare independent readings

Use `compare_ocr` to [compare a page with independent readings](adr/compare-independent-readings-on-one-page.md) from two to four optical character recognition engines.
Run the engines on the same scan before calling the tool.
The tool compares the supplied text in memory.
It sends no readings to the library and makes no edits.

Save a request like the following in a private file.
Replace `BOOK_ID` with an identifier from `list_books` and use the engines' actual output.
Set `source` to `original` for the imported text on a reviewed page.

```json
{
  "book": "BOOK_ID",
  "page": 1,
  "source": "current",
  "readings": [
    {"engine": "paper", "text": "The blue boat left port."},
    {"engine": "ink", "text": "The blue boat left port."}
  ]
}
```

```sh
mise x -- just analyze "$LIBRARY" compare_ocr < readings.json
```

If the page reads `The blue bat left port.`, both readings suggest a missing `o` after `b`.
Compare `before`, `match`, and `after` with the scan.
Each entry in `support` cites offsets and text in one supplied reading.
An empty span marks a possible insertion or deletion.
The `match` and `text` fields return null for spans over 512 code units.
Repeat the request with the same readings and `next` as `skip` to continue.
Verify the page digest with `read_page`.

Each engine name must be unique and start with a lowercase ASCII letter.
Use up to 32 lowercase letters, digits, and hyphens.
Each reading accepts up to 16,384 code points.
The selected page and the whole request each have a separate limit of 64 KiB.

The comparison counts [grapheme clusters](https://www.unicode.org/reports/tr29/) in `units`, ignoring whitespace and zero-width spaces.
It uses [Unicode Normalization Form C](https://www.unicode.org/reports/tr15/) per cluster.
Set `normalization` to `NFKC` to compare widths or radical characters with their equivalents.
Compatibility normalization can hide superscripts and other distinctions.
Each cluster still counts as one unit even if it expands.
The result preserves the original text and offsets.

A shared sequence of four units must occur once in each reading.
For each engine, `crossed` counts sequences that disagree on order.
The default `alignment` of `strict` excludes all such sequences.
The `matched` count covers distinct page units in the remaining sequences.
The tool compares short gaps between matches in order.
After trimming equal ends, it accepts up to 12 page units and 60 supplied units.
The `required` count is a strict majority of all supplied engines.
An engine with few matches still counts toward the threshold.

A zero total can mean too little shared context.
Check the scan for differences near the edges, columns, and repeated passages.
Different labels can refer to the same engine, and different engines can agree on a mistake.

### Retry a comparison with crossing matches

Check the column order on the scan first.
A phrase at the start of one reading can match a phrase near the end of another.
One such pair can cross an entire paragraph.

Set `alignment` to `longest` to [recover shared context](adr/keep-matches-common-to-all-longest-orders.md).
The comparison keeps a match if it belongs to every longest chain of matches in page and reading order.
Length counts matched starting positions, including overlaps.
A tie between two possible orders leaves out the disputed matches.
The tool skips suggestions that span a discarded match in either text.

Check `recovered` for each engine.
It counts the pairs among `crossed` that now contribute to the comparison.
Compare `matched` in both modes to see the effect on page coverage.
A long passage can move, so check the positions on the scan before accepting a suggestion.

## Compare lines in different orders

Use `ocr_line_differences` to [match lines across readings](adr/match-lines-across-readings.md) when columns move or text disappears inside a line.
Check the page number and use a second reading of the same scan.
Keep the request in a private file.
Replace `BOOK_ID` with an identifier from `list_books` and supply the engine label and text.

```json
{
  "book": "BOOK_ID",
  "page": 1,
  "reading": {"engine": "scan", "text": "The tide rose.\nWe saw a small boat.\nThe rain stopped."}
}
```

```sh
mise x -- just analyze "$LIBRARY" ocr_line_differences < scan.json
```

If the page also has the lines about the tide and the rain, the tool can pair `We saw a boat.` with `We saw a small boat.` in any order.
Read both lines on the scan before editing.
The score measures similarity between lines.
Either reading can be wrong.

The default source is `current`.
Choose `original` to compare the imported text of a reviewed page.
Each side accepts up to 512 lines and 64 KiB of text in UTF-8.
The request has a separate limit of 64 KiB.
A final line break adds no extra line.
The supplied reading also has the [engine and length limits](#compare-independent-readings).

The comparison removes whitespace and applies Unicode Normalization Form C to each line.
The `sharedLines` count covers distinct lines of at least eight code points in both readings.
A count below two stops the comparison.
Common headers can pass the test on unrelated pages.
The tool skips every occurrence of an exact match and any line shorter than five code points.

The `pairs` count on each line covers distinct pairs of adjacent code points.
Two lines need at least two pairs in common.
To calculate the score, multiply the `shared` count by 200 and divide by the sum of both counts.
Round down to an integer.
A single insertion between matching ends can explain some differences.
In such cases, `inside` is true and the score is at least 90.
Each line must rank first for the other.
The score must reach 60 and beat the strongest alternative on either side by at least 10.
The `runnerUp` field reports the strongest competing score or zero if none qualifies.

Results follow page order.
Each item cites a `page` line and a `reading` line.
Each side gives a line number starting at 1, its normalized `length`, and the original `text`.
Offsets in UTF-16 include `start` and exclude `end` in the corresponding input.
A span longer than 512 code units has a null `text` field and retains both offsets.
Pass `next` as `skip` with the same inputs to continue.
An empty result can mean a tie or too little shared text.

## Check comparison coverage

Use `ocr_gaps` to [locate uncovered passages](adr/trace-unmatched-passages-on-each-side.md) when you have one reading or need to investigate a comparison.
Pass `book`, `page`, and one `reading` object with `engine` and `text`.
Use the same source, normalization, alignment, and text as in `compare_ocr`.

If the page reads `Spring rain` and the engine reads `rain`, the tool returns `Spring` at the start of the page.
The shared word covers four units on each side.
The gap has six units and spans offsets 0 to 6 on the page.

Check `analysis.page` and `analysis.reading` for the number of units on each side and how many are `matched` or `unmatched`.
Overlapping matches cover a unit once.
Each side can have a different count.
The `analysis.crossed` count includes every pair that disagrees on order.
The [second pass](#retry-a-comparison-with-crossing-matches) reports `analysis.recovered` when `alignment` is `longest`.
Layouts with columns can cause gaps on both sides.

Results include both sides in descending order of gap length.
For ties, page gaps come first and each side follows the order of its text.
Set `side` to `page` or `reading` to inspect one text.
Set `min` to 12 to return gaps of at least 12 units.
The filters apply to `total` and the results.
The counts in `analysis` cover both complete texts.

A gap can occur at the `start`, in the `middle`, or at the `end`.
A `whole` gap means that no match covers any of the units on that side.
A side with no units has no gaps.
Check `side` before using a result's offsets.
They refer to the original text of that side and include any whitespace between the first and last uncovered units.
A `match` longer than 512 code units returns null.
Check the scan before interpreting a gap.
Repeated passages can lack a unique match even when both readings agree.

## Trace a warning to the page

Use `quality` to count possible errors by kind.
The summary shows one example on each flagged page.
Choose a key from `counts` as the required `kind` for `quality_hits` to inspect every occurrence.

```sh
printf '%s\n' '{"take":3}' | mise x -- just analyze "$LIBRARY" quality
printf '%s\n' '{"kind":"bracket","take":3}' |
    mise x -- just analyze "$LIBRARY" quality_hits
```

By default, `total` in `quality_hits` equals the count for the requested kind in `quality` for the same selection.
The `counts` object omits kinds with zero hits.
The `pages` field counts distinct pages with a hit.
The [recognition rules](adr/keep-recognition-counts-and-citations-together.md) can match across spaces and line breaks.
Each citation keeps the full source span.
A blank reading has null offsets and a null match.

The `number` rule checks for `O`, `o`, or `〇` between digits after normalization.
It [recognizes five printed oxides](adr/recognize-printed-oxide-formulas-before-folding.md) before normalization.
Fe₂O₃, Fe₃O₄, Al₂O₃, Cr₂O₃, and P₂O₅ can also use ordinary digits throughout, as in Fe3O4.
Each formula must use the case shown and stand apart from Latin letters, numbers, combining marks, format characters, and underscores.
A period or comma followed by a digit can extend a number.

The rule still flags Fe3O1, Fe3o4, and Fe3O followed by a line break and 4.
Use `concordance` with `mode` set to `verbatim` to find the printed formulas.

For a bracket mismatch, check the closing mark and the cited `opening`.
The `expected` character is the closing mark for the normalized opening.
The rule checks mismatched pairs within a page.
An isolated mark can belong to a quotation on another page.
Check the scan before deciding which character to change.

Set `layout` to [compare warnings before and after joining lines](adr/compare-warnings-before-and-after-joining-lines.md).
The default `all` keeps the page results in order.
Choose `joined` for a warning that disappears when the same rule runs on each line.
Choose `independent` for warnings that remain at the same positions.
For a mismatched pair, both marks must match the positions on the page.

```sh
printf '%s\n' '{"kind":"lookalike","layout":"joined"}' |
    mise x -- just analyze "$LIBRARY" quality_hits
```

With either filter, `byLayout` counts all occurrences in both groups before pagination.
The two counts sum to the count for the requested kind in `quality`.
The fields `total`, `pages`, and `next` describe the selected group.
A page can appear in both groups.
A warning found by a line check alone stays out of the page results.

A line ends at a carriage return, a line feed, a Unicode line separator, or a Unicode paragraph separator.
Spaces within the line keep their usual treatment.
Blank pages, control characters, and text direction marks remain in `independent`.
A word can span two lines, so check the scan for both groups.

### Check the position of a lookalike

Check the [position of a lookalike](adr/distinguish-lookalikes-at-the-start-of-a-line.md) to distinguish a line number from a split word.
For example, text recognition can mistake `ハ` at the end of a line for the numeral `八`.
Choose `inline` to inspect the end of the line in that case.

```sh
printf '%s\n' '{"kind":"lookalike","layout":"joined","position":"inline"}' |
    mise x -- just analyze "$LIBRARY" quality_hits
```

The default `position` is `all`.
The other values require `kind` set to `lookalike`.
The check uses the source text and skips tabs and Unicode space separators at the start of a line.
Choose `spacedStart` to find a first character followed by a tab or a space separator.
Choose `unspacedStart` for other first characters.
Choose `inline` for a character later on the line.

With a position filter, `byPosition` counts all three positions within the chosen layout.
The sum equals the count for that layout before the position filter.
The `byLayout` counts stay the same.
The result applies both filters before counting pages and paginating citations.
Check the scan for a letter or a numeral in each group.

## Find gaps in short lines

Use `line_gap_candidates` to check for [text missing after punctuation](adr/locate-omissions-in-short-lines.md).
A sentence can still make sense after recognition skips a clause.
Check the full line on the scan, including the words before the space.

```sh
printf '%s\n' '{"take":4}' | mise x -- just analyze "$LIBRARY" line_gap_candidates
printf '%s\n' '{"source":"original","minShortfall":8}' |
    mise x -- just analyze "$LIBRARY" line_gap_candidates
```

Choose `current` for the displayed text or `original` for the imported text.
The default is `current`.
A page without a separate original uses `current` for either request.
Each result identifies its source.
Use `books`, `from`, and `through` to limit the selection.
Results follow the selected books, pages, and lines in order.
Pass `next` as `skip` to continue.

Each page supplies its own estimate.
Count Unicode code points except whitespace and combining marks.
A line qualifies for the estimate if it has at least 11 characters and at least 60 percent use Han, Hiragana, or Katakana.
At least 12 lines must qualify.
The most frequent length must have a unique lead and fall between 12 and 80.
The `usual` field gives the length.
At least five lines and a quarter of the qualifying lines must have that length.
At least half must lie within one character of it.
The fields `eligible`, `support`, and `near` give the three counts.

A candidate needs at least three characters.
At least half must use Han, Hiragana, or Katakana.
The difference between `usual` and `length` must reach `minShortfall`.
The range is 1 to 77, and the default is 4.
An adjacent line must meet the script threshold of 60 percent and lie within two characters of `usual`.
The result gives the line numbers in `line` and `neighbor`, starting at 1.

Look for a space, a tab, or an ideographic space between `、` or `。` and a Japanese character, `「`, or `『`.
The line and each run of spaces in `spaces` have separate UTF-16 offsets.
Each range includes `start` and excludes `end`.
The `beforeQuote` flag marks a line that ends with `、` before a line that opens with a quote.
Dialogue and captions can explain a short line.
The tool reports places to inspect and leaves the text unchanged.

A page can have up to 8,192 lines and 1,000,000 UTF-16 code units.
A final line break adds no extra line.
A line longer than 512 code units has a null `match`.

## Find interleaved lines

Use `line_order_candidates` when a scan might [alternate between two columns](adr/detect-interleaved-lines-on-scans.md).
The tool looks for places where a sentence could continue two lines later.
Check both columns in the image.
A parallel translation or a printed table can have a similar pattern.

```sh
printf '%s\n' '{"take":4}' | mise x -- just analyze "$LIBRARY" line_order_candidates
printf '%s\n' '{"source":"original","minLength":7,"minScore":15}' |
    mise x -- just analyze "$LIBRARY" line_order_candidates
```

The default `source` is `current`.
Choose `original` to use the imported text wherever a separate reading exists.
Each item names the source for `read_page`.
Keep other pages in the selection for evidence.
A page can't support its own matches.

Each page contributes at most one passage of 12, 18, or 24 lines.
Check the inclusive line numbers `firstLine` and `lastLine` starting at 1.
A final line break ends the last line.
Use `start` and `end` for the original offsets.
A passage over 512 UTF-16 units has a null `match`.

The tool [normalizes](#search-and-compare) each line and treats ASCII digits as zeros.
Each comparison requires three lines with at least `minLength` code points each.
The default is 10 and the range is 2 to 120.
Each of the three boundary characters must occur at least twice on other selected pages.

Each example gives the last character on `line` and the first character on each of the following two lines.
For each possible continuation, `pairs` counts occurrences of the joined characters within lines on other pages.
The `count` field counts occurrences of the first character of that continuation on those pages.
The support for a continuation is `(pairs + 0.25) / (count + 0.25)`.
The gain is the base-2 logarithm of the support for `alternate` divided by the support for `near`.
Two unseen pairs contribute zero.

A passage needs at least 8, 12, or 17 comparisons for the respective lengths.
At least three distinct alternate pairs must occur elsewhere and have a gain greater than 2.
Both columns must contribute such a pair.
The result includes the strongest example from each column.

The score is the sum of gains rounded to three decimal places.
The score threshold defaults to 20 and `minScore` accepts integers from 0 to 256.
Ties favor the earliest start, then the shortest passage.
Pages with equal scores follow selection order.
The tool supports 8,192 lines and 1,000,000 UTF-16 units per page, with up to 1,000,000 distinct characters and pairs combined across the selection.

## Inspect long runs

Use `text_runs` to [locate long stretches of characters](adr/trace-long-runs-in-each-reading.md).
A row of dots can connect a section title to its page number.
A row of digits can also come from a blank area of the scan.
Check the image before changing the reading.

```sh
printf '%s\n' '{"min":30,"take":4}' | mise x -- just analyze "$LIBRARY" text_runs
printf '%s\n' '{"source":"original","characters":"01.。・","min":30}' |
    mise x -- just analyze "$LIBRARY" text_runs
printf '%s\n' '{"kind":"repeated","min":8}' |
    mise x -- just analyze "$LIBRARY" text_runs
```

Each run extends as far as possible within one line on one page.
The length counts grapheme clusters.
The `min` range is 2 to 32,000,000 with a default of 12.
The default `kind` is `mixed`.
It includes decimal digits, punctuation, math symbols, and `○●〇━─ー`.
A base character can have combining marks.
Use `repeated` to find consecutive copies of one character, including letters.

Supply `characters` to replace the default set with exact characters or to restrict repetitions.
Use up to 120 code points without spaces or controls.
The comparison preserves width, case, and combining sequences.
Select `original` to use imported text on reviewed pages.
Each citation names the reading for `read_page`.

The `total` counts runs, and `characters` gives their combined length.
The `books` and `pages` fields count books and pages with a match.
The `items` follow reading order.
The `longest` field gives the first longest run across all results or `null` for no matches.
A run over 512 UTF-16 units has a null `match`.
The `first` and `last` fields show complete characters within 24 UTF-16 units of each end.
An edge can be empty when a single character exceeds the limit.

### Rank pages by character runs

To [rank pages](adr/rank-pages-by-the-share-of-text-in-runs.md), choose `view` set to `pages`.
Start with `density` to find a short page filled with digits.
Use `characters` for the greatest combined length or `runs` for the most separate matches.
A high rank can reflect a printed table of contents.

```sh
printf '%s\n' '{"kind":"repeated","min":20,"view":"pages","take":5}' |
    mise x -- just analyze "$LIBRARY" text_runs
printf '%s\n' '{"view":"pages","order":"characters","source":"original"}' |
    mise x -- just analyze "$LIBRARY" text_runs
```

Each item gives the number of matching `runs` and their combined length in `characters`.
The `pageCharacters` count covers the selected reading from start to finish.
Spaces and line breaks count toward the page length.
All lengths count grapheme clusters.
The `density` field divides `characters` by `pageCharacters`.
The item's `longest` field cites the first longest run on the page.

Pages with equal scores keep their reading order.
The `order` parameter requires the page view and defaults to `density`.
In the page view, `skip`, `take`, and `next` refer to matching pages.
At the top level, `total` still counts runs and `longest` covers the entire selection.
Use the default `runs` view to inspect individual matches.

### Separate dotted leaders

Use the [layout filter](adr/separate-dotted-leaders-from-other-runs.md) to inspect dotted leaders in contents and index entries.
Set `layout` to `leader` for matching runs or `other` for the rest.
The default `all` keeps both sets.

```sh
printf '%s\n' '{"layout":"leader","take":4}' |
    mise x -- just analyze "$LIBRARY" text_runs
printf '%s\n' '{"layout":"other","view":"pages","kind":"repeated","min":20}' |
    mise x -- just analyze "$LIBRARY" text_runs
```

The run must start with at least three consecutive marks from `.．…‥・·⋯･`.
One closing punctuation character or `ー` can precede the dots in the run.
The same line must contain a letter before the run and end in numbers after the dots.
Each number uses one to four digits from `0–9` and `０–９` or one to four from `〇一二三四五六七八九`.
The separators are `,，、〜～–-`.
Space separators and tabs can surround the numbers.

The filter keeps whole runs.
With `min` set to 3, the mixed run in `Birds....12` includes the digits.
Change `kind` to `repeated` to get the four dots.
The filter applies before totals, ranking, and pagination.
The page length still covers the full reading.
A measurement can match the pattern, and a label on another line can fall outside it.
Verify printed references in the scan.

## Verify a printed total

Use `table_rows` to [inspect the fields on a page](adr/verify-printed-totals-from-explicit-cells.md).
Supply `book` and `page` as for `read_page`.
Check the digest of each reading when you compare results across calls.
Use `source` set to `original` for a separate imported reading on each requested page.

Lines and columns start at 1.
A carriage return and line feed together count as one line break.
A single carriage return, line feed, line separator, or paragraph separator also starts a line.
Each separator starts a field.
The tools preserve consecutive and trailing empty fields.
The default separator is an ideographic space.
Use `separator` to choose `space`, `tab`, or `pipe` for an ASCII delimiter.

Pass `next` as `firstLine` for more rows or a row's `nextColumn` as `firstColumn` for more fields.
Use `take` for rows and `width` for columns.
The response covers up to 128 cells.
Use the offsets to read a field longer than 40 UTF-16 code units.
It has a null text and value.

Use `table_totals` with the same reading and format.
The default `axis` is `rows`.
The example compares the sum of columns 2 and 4 with the printed total in column 6.
Include `book` and `page` in your request.

```json
{"lines":[3,4,5],"columns":[2,4,6],"axis":"rows"}
```

For `axis` set to `columns`, the last selected line contains the totals.
Use `nextLines` to append lines from the following page.
If the total row omits headings, use `totalColumns` to pair each selected column with a field in the total row.
For example, a total row on the next page can omit two date fields.

```json
{"lines":[3,4,5],"nextLines":[1],"columns":[4,5],"totalColumns":[2,3],"axis":"columns"}
```

Use distinct numbers within each list.
The tool follows the order you supply.
Select up to 32 lines across both pages, 32 columns, and 128 cells in total.
By default, each series needs at least one amount and a printed total.
For a table without a printed total, set `total` to `none` and omit `totalColumns`.
The tool adds all selected fields and reports a complete sum as `summed`.

The tools read positional kanji digits, ASCII digits, fullwidth digits, optional signs, commas for groups of three digits, and a decimal point.
The default leaves a value with an ideographic comma unresolved.
Set `comma` to `thousands` to read `一、二三四` as 1234 or `decimal` to read it as 1.234.
Check amounts and percentages in separate calls when they use different conventions.

Set `suffix` to require the same printed unit on every amount, including the total.
Use `人` for `二人` and `世帯` for `三世帯`.
Use `%` and `％` in separate calls.
The tool matches the unit exactly, including its width, immediately after the number.
Missing and different units leave the amount unresolved.
Omit `suffix` for numbers without a unit.
Run [the list command](#find-and-verify-a-passage) to see the `suffix` choices for `table_rows`.

Set `middleDot` to `decimal` when `・` separates the whole and fractional parts.
For example, the following options read `三・二％` as 3.2.
Check the heading first because a date can also contain a middle dot.
A number with two decimal points stays unresolved.

```json
{"middleDot":"decimal","suffix":"％"}
```

Set `kanji` to `units` when a table uses kanji for powers of ten.
You can then add `十二` and `一〇` to get 22.
The default, `digits`, leaves `十二` unresolved.
Use descending units within each group, as in `千五百二十`.
Use `兆`, `億`, and `万` in descending order with an explicit group before each unit.
A group contains an integer from 1 to 9,999 in kanji.
Mixed forms such as `2万`, repeated units, and fractions with units stay unresolved.

Check the legend before interpreting a triangle as a minus sign.
Set `negativeMark` to `△` to read `△3,150` as −3150.
Select `▲` for a filled triangle.
The default is `none`.
Place the mark immediately before the amount in the same field.
A mark on its own stays unresolved, even when `blanks` is `zero`.

All table tools report the selected conventions.
Keys and exact comparisons keep the printed text.
For example, `table_overlap` reports a difference between `十` and `一〇` even when both have the value 10.

Values and sums are exact decimal strings.
The difference is the sum minus the printed total.
Each comparison has status `balanced`, `different`, or `incomplete`.
Use `blanks` set to `zero` to count empty fields and a single hyphen or minus sign as zero in the sum.
Check `assumedZero` on each cell.
A missing column, unreadable value, or blank total keeps the series incomplete.
Inspect the scan before correcting a reading.
A printed discrepancy can survive a faithful transcription.

## Check totals across page ranges

Use `table_summary` to check a long table and `table_overlap` to [compare repeated fields by position](adr/align-printed-columns-by-page-range.md).
Start with `table_rows` to locate headings and row labels.
Both tools use the same reading and field options as `table_rows`.
Select one book and up to 16 line ranges in page and line order.
Set `first` and `last` to inclusive line numbers.
Skip headings by leaving gaps.
Keep ranges within a selection disjoint.
Each selection supports up to 512 lines, 128 columns, and 32,768 cells.

Set `firstColumn` for each range when the data starts after a label.
The default is 1.
In `table_summary`, choose distinct `columns` relative to each start.
For a start of 3, columns 1 and 4 refer to printed columns 3 and 6.

In the example, the first page has a label before each pair of amounts.
The following page omits the labels.
Line 16 on page 3 gives the totals for both pages.

```json
{
  "book": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "ranges": [
    {"page": 2, "first": 4, "last": 40, "firstColumn": 2},
    {"page": 3, "first": 2, "last": 16}
  ],
  "columns": [1, 2]
}
```

The default `axis` is `columns`.
Each result uses the relative column number as its `index`.
Set `axis` to `rows` to sum across the chosen columns in the order supplied.
The index then counts selected rows from 1.
Put the printed total last in each series or use `total` set to `none`.
The response reports the choice in `totalMode`.

The result counts all series, incomplete series, differences, unreadable fields, and fields counted as zero.
Check `assumedZero` when using `blanks` set to `zero`.
Each series cites the first and last fields and the first unresolved field in `firstUnknown`.
Use the page, line, and printed column to trace a result.
Choose `view` set to `issues` for incomplete series and differences.
Select `incomplete` or `different` to narrow the result.
The default is `all`.
The `different` filter requires printed totals.

## Check printed rates and averages

Use `table_ratios` to [verify a printed ratio](adr/verify-printed-ratios-by-row.md).
Choose three distinct columns from 1 to 128 relative to `firstColumn` in each [range](#check-totals-across-page-ranges).
Give the tool a numerator, a denominator, and the column with the printed result.
Read the heading to decide how to interpret a rate.

For example, a line might read `甲　８人　１人　１２・５％`.
The following query divides the count in column 3 by the count in column 2.
It multiplies by 100 and rounds to one decimal place before comparing the result with column 4.

```json
{
  "book": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "ranges": [{"page": 3, "first": 2, "last": 8}],
  "numerator": 3,
  "denominator": 2,
  "printed": 4,
  "numeratorSuffix": "人",
  "denominatorSuffix": "人",
  "printedSuffix": "％",
  "middleDot": "decimal",
  "scale": 100,
  "places": 1,
  "rounding": "nearest"
}
```

Choose an integer `scale` from 1 to 10,000.
Use 1 for an average, 100 for a percentage, or 10000 for a rate per ten thousand.
Choose `places` from 0 to 38.
Use `nearest` to round ties away from zero or `truncate` to round toward zero.
For example, 12.5 becomes 13 or 12 respectively at zero decimal places.
The calculation uses exact arithmetic and rounds once.
The comparison keeps all digits of the printed result.

Choose a [unit](#verify-a-printed-total) for each column that has one.
By default, `comma` applies to all three columns.
Set `printedComma` to `decimal` when the amounts use `、` to group thousands and the printed average uses it as a decimal point.
In that case, set `comma` to `thousands`.

Each row gives the three fields and their offsets.
The `difference` equals `calculated` minus the printed value.
For percentages, the difference gives percentage points.
The row status is `matched`, `different`, or `incomplete`.
A blank, a dash, an unreadable field, or a zero denominator makes the comparison incomplete.
Check `zeroDenominator` for division by zero.
If the printed field is missing, the tool can still report the calculated value.

Set `view` to a status or use `issues` for differences and incomplete rows.
The default is `all`.
The status counts cover the selection.
The `total` counts rows in the chosen view.
Use `next` as `skip` to continue.
Check the page before changing a reading.

## Compare repeated fields by position

Use `table_overlap` when two scans show the same rows in the same order.
Pass the two selections as `ranges` and `compare`.
Choose equal numbers of rows and set `width` for the number of consecutive columns.
Both selections use `source` unless you set `compareSource` for the second.

```json
{
  "book": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "ranges": [{"page": 4, "first": 3, "last": 24, "firstColumn": 9}],
  "compare": [{"page": 5, "first": 2, "last": 23}],
  "width": 4
}
```

The example compares columns 9 to 12 on page 4 with columns 1 to 4 on page 5.
Compare the reading digests in `pages` and `comparePages` when following up.
The result counts equal fields, including the subset of equal blanks in `equalBlank`.
Spaces, leading zeros, and punctuation must match.
Missing fields and fields longer than 40 UTF-16 code units count as unknown.

The default `view` is `issues`.
Use `different` to check unequal fields, `unknown` to trace unresolved pairs, or `all` to include matches.
Each item gives the relative row and column and both printed locations.
A missing row can shift the remaining pairs.
Check the alignment before making a correction.

For both tools, `total` in the response counts items after filtering.
Pass `next` as `skip` with the same selection to continue.

## Compare tables by a printed key

Use `table_groups` to compare [counts and sums by key](adr/compare-printed-rows-by-an-explicit-key.md) in one book.
Inspect the columns with `table_rows` first.
Select one `table` and an optional second table in `compare`.
Both use the same `source`, `separator`, and `comma` settings.
The original reading must exist on each requested page when `source` is `original`.

In each table, select up to 16 ranges in page and line order.
Use inclusive line numbers and skip headings by leaving gaps.
The ranges must cover at most 512 distinct lines per table without overlap.
Set `keyColumn` to the field that identifies a group.
Omit `valueColumn` to count rows or set it to a different field to sum amounts.

A sample summary lists each code with its count on page 5.
Page 7 lists one event per row with the same code after a prefix.
The request compares the count with the number of events.

```json
{
  "book": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "table": {
    "ranges": [
      { "page": 5, "first": 2, "last": 12 },
      { "page": 5, "first": 14, "last": 22 }
    ],
    "keyColumn": 1,
    "valueColumn": 2
  },
  "compare": {
    "ranges": [{ "page": 7, "first": 3, "last": 41 }],
    "keyColumn": 1,
    "prefix": "区"
  },
  "view": "different"
}
```

Keys keep leading zeros, punctuation, case, and character width.
The tools trim the field before removing a literal prefix and trim the remaining key.
The field limit of 40 UTF-16 code units includes the prefix and spaces.
A missing field, blank key, single dash, prefix mismatch, or long field increases `omitted`.
The table summary includes every selected row, even when its key is unusable.
An unreadable amount increases `unreadable` and makes the affected sum unknown.

Each group shows the first page and line on each side.
The result lists keys in order of first appearance in the first table and then adds keys from the second.
The `difference` is the left value minus the right value.
An absent group has a null entry and the difference is unknown.
Set `absent` to `zero` to count the absence as zero when the side with the missing group has no omitted keys.
The group entry stays null.

Use `view` set to `repeated` to find keys on two or more rows in either table.
Use `unknown` for unknown differences or unknown sums in a single table.
For two tables, use `unpaired` for keys on one side and `different` for known differences other than zero.
Omit `view` to see all groups.

Use `table_entries` to trace a key.
Pass one table as `table`, the same reading and layout, and the returned `key`.
Omit `key` to check every selected row.
Use `issue` set to `key` without a key filter to see omitted rows.
Use `value` with a value column to find unreadable amounts.
Each row identifies the page, line, and UTF-16 offsets in the cited text.
Follow `next` with `skip` in both tools.
Check the page digest and the scan before proposing a change.

## Match incomplete table fields

Use `table_field_matches` to [find complete fields that fit a marked gap](adr/match-incomplete-table-fields.md).
For example, a glossary has `□港` in column 1.
An index has two entries for `北港` and one for `南港` in column 2.
All three rows match the glossary entry if the index is on another page.
The tool reports three occurrences and two spellings.
A single match can still refer to a different record.
Check the scans before changing any text.

Use `table_rows` to locate the fields.
Choose a `target` column with gaps and a `reference` column with complete fields.
Replace `BOOK_ID` with an ID from `list_books` and save the request in a private file named `fields.json`.

```json
{
  "book": "BOOK_ID",
  "target": {"column": 1, "ranges": [{"page": 2, "first": 3, "last": 10}]},
  "reference": {"column": 2, "ranges": [{"page": 9, "first": 2, "last": 40}]}
}
```

```sh
mise x -- just analyze "$LIBRARY" table_field_matches < fields.json
```

Each column accepts up to 16 ordered ranges without overlap.
Count pages, lines, and columns from 1 and include the last line.
Select up to 512 target lines and 1,024 reference lines.
Both columns use the same book, reading, and separator.
The defaults are `current` for `source` and `ideographic` for `separator`.
A separator marks a field boundary even when the next field is empty.
The `original` reading requires separate imported text on every selected page.
For each target, the default `evidence` value of `other_pages` excludes matches on its own page.
Set `evidence` to `all` to include them.

A target needs one to four markers and at least one known character outside whitespace.
Each standalone `□`, `〓`, or Unicode replacement character `U+FFFD` stands for one grapheme cluster outside whitespace.
The comparison trims both fields and checks the full sequence of clusters in Unicode Normalization Form C.
The default `spaces` value of `keep` preserves internal spaces.
Use `ignore_ascii` to skip internal ASCII spaces when a column uses them for alignment.
Distinct spellings follow the same comparison rules.

Each side reports the number of selected and eligible lines and counts skipped lines by reason.
Check for missing fields, blank fields, dashes, and fields longer than 40 UTF-16 code units before trimming.
The target skips complete fields, fields with invalid markers, and fields without known characters.
The reference skips fields with markers.
Each side also counts fields with invalid text.
Examples include unpaired surrogates, isolated combining marks, and control characters other than tabs.
An attached variation selector makes a gap marker ambiguous.
The tool skips the field in that case.

Each item cites a target field and one matching row.
The `occurrences` and `forms` counts cover all matches for the target.
A target without matches has one item with a null `match`.
Use `view` to select `unmatched`, `single`, or `multiple` by the number of matching rows.
The default is `all`.
A repeated spelling can have `multiple` rows even when `forms` is 1.
The `counts` object covers all eligible targets.
The `total` counts items in the selected view.
Pass `next` as `skip` to continue in target order and then reference order.

Each field gives the exact text, page, line, and column.
Offsets in UTF-16 include `start` and exclude `end` in the unmodified page text.
Use the page citation on the corresponding side to verify the reading and digest.

## Count combinations of printed fields

Use `table_patterns` to [trace exact combinations](adr/trace-combinations-of-printed-fields.md) across consecutive pages in one book.
For example, a glossary might have three fields per row.
Set `BOOK` to the book ID from `list_books`.
Count pairs of spellings in columns 2 and 3, then find every occurrence of one pair.

```sh
printf '{"book":"%s","from":2,"through":7,"width":3,"columns":[2,3]}\n' "$BOOK" |
    mise x -- just analyze "$LIBRARY" table_patterns
printf '{"book":"%s","from":2,"through":7,"width":3,"columns":[2,3],"values":["","ō"]}\n' "$BOOK" |
    mise x -- just analyze "$LIBRARY" table_patterns
```

Select up to 64 pages with a combined limit of 8,192 lines.
Headings and empty lines count toward the limit.
The page interval includes both ends.
Use `current` for the visible reading.
Set `source` to `original` when every selected page has a separate imported reading.
Check `pages` for the source and digest of each reading.

Set `width` to the exact field count from 2 to 128.
Select one to four distinct `columns` starting at 1.
The separator defaults to an ideographic space.
Set `separator` to `space`, `tab`, or `pipe` for a different delimiter.
Two adjacent delimiters enclose an empty field.
The comparison keeps spacing, case, and combining marks.

The `rows` count includes every line of the requested width whose selected fields each fit in 128 UTF-16 units.
A heading of the same width can count as a row.
The `excluded` field gives separate counts for lines with too few fields in `narrow` and too many in `wide`.
The `long` count covers lines of the requested width with an oversize selected field.
Set `view` to `excluded` to inspect the line numbers and reasons.

The default view groups rows by their ordered `values`.
Groups include a `count` and the `first` matching row.
Frequent combinations come first, with ties in reading order.
Set `view` to `rows` to see the contributing lines in reading order.
Passing `values` selects the row view and limits the list to that exact combination.
Use the empty string for an empty field.
The `total` and `next` fields refer to the selected list.
Pass `next` as `skip` to continue.
Use the UTF-16 offsets in `cells` to check the fields in the cited reading.

## Check repeated phrases within a line

Use `phrase_runs` to [find the shortest repeating unit](adr/report-the-shortest-period-of-a-repeated-phrase.md).
A caption can contain many copies of a date after text recognition.
A printed table can also repeat a heading.
Check the scan before changing the text.

```sh
printf '%s\n' '{"min":3,"minPeriod":2,"take":4}' |
    mise x -- just analyze "$LIBRARY" phrase_runs
printf '%s\n' '{"kind":"all","source":"original"}' |
    mise x -- just analyze "$LIBRARY" phrase_runs
```

The default `kind` of `japanese` requires a character from the Han, Hiragana, or Katakana script.
The script alone can't identify the language.
Use `letters` for a unit with any Unicode letter or `all` to include digits and punctuation on their own.
The comparison preserves case, width, spacing, and combining sequences.
A run stops at a page boundary, carriage return, line feed, Unicode line separator, or paragraph separator.

The `period` counts grapheme clusters in one unit.
Set `minPeriod` from 2 to 32, with a default of 2.
The search excludes units longer than 32 clusters.
A search with `minPeriod` set to 4 skips a two-cluster unit even if it repeats eight times.
Use [`text_runs`](#inspect-long-runs) to find a single repeated character.

Set `min` from 3 to 16,000,000 to require complete copies.
The default is 4.
For `白黒白黒白黒白黒白`, the `unit` is `白黒`, `copies` is 4, and `remainder` counts one extra cluster.
The full span includes the partial copy.
A different run can overlap it.

The `items` follow page order, then the end position, with the longer period first in a tie.
The `total`, `pages`, and `books` fields count matches and distinct pages and books before pagination.
The `longest` field gives the first longest match in clusters or `null` if none qualify.

Use `source` of `original` to check the imported text on reviewed pages.
Each citation gives the actual reading and three UTF-16 offsets.
The unit spans `start` to `unitEnd`, and the entire run spans `start` to `end`.
Both intervals exclude the end offset.
The `unit` and `match` fields each return `null` for text over 512 UTF-16 units.
Use `read_page` to inspect a longer run.

## Follow a quotation across pages

Use `quotation_spans` to [follow nested quotations](adr/match-quotations-across-consecutive-pages.md).
It compares each closing mark with the most recent opening mark and consumes both marks.
It distinguishes `「」`, `『』`, and `｢｣` in the source text.

```sh
printf '%s\n' '{"kind":"crossing","minPages":3,"take":5}' |
    mise x -- just analyze "$LIBRARY" quotation_spans
printf '%s\n' '{"source":"original","kind":"open","take":3}' |
    mise x -- just analyze "$LIBRARY" quotation_spans
printf '%s\n' '{"take":3}' | mise x -- just analyze "$LIBRARY" quote_changes
```

Each mark appears once in the unfiltered results.
Pairs appear in the order of their closing marks.
The `counts` object covers the entire selection.
It counts matching pairs in `paired`, different shapes in `mismatch`, and unpaired marks in `open` and `close`.
The `crossing` count includes the subset of matching pairs that span pages.
Use a count key as `kind` to filter the results.
The default is `all`.
Set `minPages` to filter by span length, including both pages with a mark.
An unpaired mark spans one page.
The filtered `total` controls pagination.

A book or selection edge, a gap in page numbers, or a blank page ends the search for a partner.
The `boundary` values are `edge`, `gap`, and `blank`.
A page of whitespace and formatting characters counts as blank.
Unpaired opening marks appear from the innermost level out.
Up to 8,192 openings can await partners.

The default source is `current`.
Set `source` to `original` to use imported text on reviewed pages.
Each endpoint identifies its source for `read_page`.
Extend the selection before treating an unpaired mark as a mistake.

Use `quote_changes` to compare reviewed passages with edits to quotation marks.
The tool groups a move across adjacent text into one range.
Edits to words can change the offsets of untouched marks.
A `coarse` range can include unchanged marks.
Verify both readings and the scan before proposing a correction.

## Compare punctuation between letters

Use `mark_contexts` to compare a literal mark between Japanese letters with the same letters side by side.
The `mark` field accepts one to four punctuation marks, decimal digits, or mathematical symbols.
Width matters.
The optional `left` and `right` filters each accept one Japanese letter.
The letter can include a combining voicing mark or a variation selector.
The tool groups the letters by [Unicode Normalization Form C](https://unicode.org/reports/tr15/).
Set `script` to `kana` for hiragana and katakana, including the prolonged sound mark.
The default also includes kanji.
Spaces and line breaks interrupt a match.

```sh
printf '%s\n' '{"mark":"」","script":"kana","min":2,"take":5}' |
    mise x -- just analyze "$LIBRARY" mark_contexts
printf '%s\n' '{"mark":"」","left":"て","right":"い"}' |
    mise x -- just analyze "$LIBRARY" mark_hits
```

Compare `marked` and `adjacent` for each pair of letters.
Each side reports occurrences, distinct pages, distinct books, and a sample when available.
Both counts cover the full selection.
The tool ranks up to 50,000 pairs by pages with the mark and then by occurrences.
The `min` filter applies to marked occurrences per pair.
The `total` field counts qualifying pairs.
The `occurrences` and `pages` fields cover all marked matches before applying `min`.

Pass the same `mark`, `left`, and `right` to `mark_hits` to inspect each cited example.
The offsets `start` and `end` cover the mark.
The offsets `from` and `to` include both letters.
A common pair can occur on opposite sides of a genuine closing quotation mark.
Compare the surrounding sentence and the scan before proposing an edit.

## Recover from a failed call

A failed call provides no match count.
The command reports a failure on standard error and the protocol returns a tool error.
Check access if the catalog or text request failed.
Refresh `list_books` before selecting a book again.
Check the address and reader version for invalid data.
A response size limit applies before page filtering.

Check the local [installation](../README.md#installation) if the dictionary fails to load.
Use `concordance` to search a page over the dictionary limit.
For a page without a separate imported reading, use the current text.
Follow the offsets from `read_page` to stay on character boundaries.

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
Each call runs for up to 90 seconds.
Input and tool output each have a limit of 64 KiB.
A call can read up to 256 books, 100,000 pages, and 32 million UTF-16 code units including original readings.
The limit for a single reading is 262,144 code units.
Reduce the selection or result size if a call exceeds a limit.
