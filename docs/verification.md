# Verification

Run the fast checks and browser scenarios from the project directory.

```sh
mise x -- just build
mise x -- just check
mise x -- just browser
mise x -- just audit
```

Run the Node.js unit tests with `mise x -- just test-web`.
The analysis tests start command processes and workers with their own time limits.
The [test runner](https://nodejs.org/api/cli.html#--test-concurrency) runs up to two files at once to limit competition for CPU time during startup.

The Rust tests exercise file identity, library scans, reading positions, static asset negotiation, and HTTP byte ranges.
The process test starts the executable, requests its health endpoint, and checks graceful termination.

The library scans its books folder at startup and on explicit scan requests.
The Rust tests check that overlapping requests share a scan and that a failed scan preserves the last catalog.
[Scan request semantics](https://www.rfc-editor.org/rfc/rfc9110.html#name-post)

The browser scenarios use synthetic PDFs with Chromium and WebKit.
They exercise resuming a book, narrow layouts, partial reads of large PDFs, corrupt PDFs, and leaving the reader during module loading.
They check that scrolling loads batches of up to 48 books and that distant batches release their cards.
They exercise search, visible focus after returning, and a rapid seek followed by leaving the reader during a delayed bookmark write.
[Intersection Observer](https://www.w3.org/TR/intersection-observer/#intersection-observer-interface), [HTML search controls](https://html.spec.whatwg.org/multipage/input.html#text-(type=text)-state-and-search-state-(type=search)), [Unobscured focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)

The rescan scenario checks that the library reports scan progress and failure, retains keyboard focus and the search query, and accepts a retry.
[Status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

The cover test checks full-frame sizing, constant zoom during hover, and the reduced-motion preference.
The rescan test checks for a cached cover before the first browser visit.
The scan test checks black and white pixels on both the cover and the reading page of a fax-compressed PDF.
The color scan test samples red and blue patches on pages with `DCTDecode` and `JPXDecode` images.
The print test checks the ink in a JBIG2 image and distinguishes three Japanese glyphs in a PDF using a predefined character map and an unembedded font.
The reader tests delay the PDF module to check a rotated and cropped saved page.
They exercise password entry and recovery from a failed document request.
[CSS cover sizing](https://www.w3.org/TR/css-images-3/#the-object-fit), [Animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)

The page-turn tests sample the prepared canvas on twelve successive frames at double pixel density.
They check the preview window during a slow scroll and after a reversal.
They hold a preview response and a PDF byte range independently while jumping to a distant page.
[PDF.js rendering queue](https://github.com/mozilla/pdf.js/blob/master/web/pdf_rendering_queue.js)

To repeat a page turn with a PDF from a live library, open the reader through a loopback proxy that forwards only `GET` and `HEAD` requests.
The proxy can acknowledge reading-position writes locally, including keepalive requests when the browser closes.
Compare the saved positions before and after the replay.

The detail tests check fine lines after zooming and panning, physical pixel density after a mobile pinch, and the canvas size limit.
They also sample the paper on successive animation frames while zoom and pan change with page previews unavailable.
The zoom control test checks intermediate sizes, a stable reading point, and immediate resizing when the reader prefers reduced motion.
The test uses the [Playwright clock](https://playwright.dev/docs/clock) to sample the transition at 64 and 240 milliseconds.
A background browser can deliver its first animation frame after the transition ends at 150 milliseconds.
The desktop trackpad tests check an off-center point through 8× magnification in both fit modes.
They measure paper size during each frame and check that a pause during a pinch keeps the painted canvas.
They scroll the reader during the pause and check that the paper point stays under the pointer.
They reverse at the limit, scroll horizontally, and navigate near the end of an 816-page book.
The control reports magnification relative to the fitted page.
[HTML output](https://html.spec.whatwg.org/multipage/form-elements.html#the-output-element)

On macOS, the WebKit test uses the system WebKit framework and Xcode command-line tools to magnify a saved page.
It sends AppKit magnification events through the web view and checks the reading point and paper pixels.
It samples the displayed pixels and checks detail alignment while zooming out.
[WebKit magnification](https://developer.apple.com/documentation/webkit/wkwebview/setmagnification(_:centeredat:)), [Visual viewport](https://drafts.csswg.org/cssom-view/#the-visualviewport-interface)

The folder scenarios exercise nested directories, empty folders, browser history, recursive search, and returning from the reader.
The HTTP tests check the boundary between sibling folders, pagination across folders and books, and the catalog revision after an empty directory disappears.
[Breadcrumb navigation](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/)

The press test checks inset shadows on a book card, the Fit width toggle, and the Rescan library button.
It checks the cover dimensions while the card moves.
With reduced motion, an inset shadow indicates a press.
[Activation pseudo-class](https://www.w3.org/TR/selectors-4/#the-active-pseudo), [Inset shadows](https://www.w3.org/TR/css-backgrounds-3/#the-box-shadow)

The reader theme tests compare search and contents with the shelf and the Fit width button in light and dark appearances.
They check the panel surfaces, the inset search field, and the outline around a search match.
[Use of color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html), [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

The first-search scenarios count matches while a distant PDF byte range is unavailable and check highlights across Japanese line breaks and invisible text from optical character recognition.
They replace a prepared PDF and check that the server removes its obsolete text.
The password scenario checks that the cache excludes books that require a password.
The copy-restriction scenario checks that the server returns the prepared text and the reader highlights its matches.
A Rust test stores text in a database that the previous release prepared.
A Node test starts the PDF worker with a nice value of at least 14 and checks the page count and Japanese text.
A second Rust test opens the database before a scan and checks the reviewed bytes after the scan.
It covers the [priority change](adr/preserve-readings-across-the-priority-fix.md) and rejects an unknown extractor revision.

The library search scenarios open a passage from the shelf and check its highlight, the unchanged reading position, and the way back to it.
They keep the cited page in view when its text has no match, commit Japanese input once, and retry a failed search.
Node tests cover folded text, quoted phrases, spelling variants, and books that the server adds, replaces, and removes.
They also check the original match after a repeated mark, a missing letter, or a change to a book under the same identifier.
Rust tests abandon a query, stop the search process, and page through results within a folder.
[PDF.js find controller](https://github.com/mozilla/pdf.js/blob/v6.5.438/web/pdf_find_controller.js)

The related-page tests rank fixed vectors, so they need no language model.
They check the passage boundaries, the thresholds, the reuse of stored embeddings, and the refusal of a damaged model.
Another test starts the inference runtime in an empty home directory and checks that it writes no telemetry cache.
A Rust test interrupts the embedding process with a new scan.
Other Rust tests prepare a library in one run, start a server without preparation, and compare composed and decomposed file names.
To judge the ranking, search a real library for questions with known answers and for unrelated questions.
[Inference runtime telemetry](https://github.com/microsoft/onnxruntime/blob/v1.31.1/docs/Privacy.md)

The wheel tests approach page starts from both directions and check that the fitted reader snaps into place.
They check free scrolling inside tall pages, while magnified, and with reduced motion.
Returning to the fitted scale preserves the reading point until the next vertical scroll.
The scroll tests reverse direction across pages at double size and release a delayed landscape preview for a preceding page.
They check the visible position during the scroll and after the page dimensions settle.
The browser [processes scroll events before animation frame callbacks](https://html.spec.whatwg.org/multipage/webappapis.html#update-the-rendering), but a timer can expire between frames.
A unit test changes the scroll position before the event arrives.
It checks that pending dimensions survive a reversal and apply once the measured and observed positions agree.
[Proximity snapping](https://www.w3.org/TR/css-scroll-snap-1/#scroll-snap-strictness), [Tall snap areas](https://www.w3.org/TR/css-scroll-snap-1/#snap-overflow), [Scroll positions](https://drafts.csswg.org/cssom-view/#scrolling)

The reader fits a full page to the available width and height while preserving its aspect ratio.
The reader fills the viewport and displays its controls in an overlay.
The Fit width toggle expands pages to the width of the reading area.
[Container-relative dimensions](https://www.w3.org/TR/css-contain-3/#container-lengths), [Disclosure controls](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/), [Toggle buttons](https://www.w3.org/WAI/ARIA/apg/patterns/button/)

The reader controls appear when the mouse pointer enters the expanded header area or the 24 CSS pixels below it.
The header starts to close when the mouse pointer leaves the reveal area or the viewport.
Keyboard focus within the header keeps it open.
Escape starts closing the header while the pointer stays in place.
[Content on hover or focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)

The header slides through the top edge of the viewport when opening and closing.
If the pointer reenters the reveal area during closing, the slide reverses from its current position.
[Interrupted CSS transitions](https://www.w3.org/TR/css-transitions-1/#reversing)

The reader animates the header when the browser reports `prefers-reduced-motion: no-preference`.
[Animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)

The reader disables the header controls when closing begins.
[Inert controls](https://html.spec.whatwg.org/multipage/interaction.html#inert-subtrees)

A tap on the reading area toggles the controls, and Tab brings the Reader controls button into view.
[Pointer input and keyboard access](https://www.w3.org/TR/pointerevents3/#introduction)

The Chromium scenarios use Chrome's new headless mode to exercise PDF canvas rendering.
[Playwright Chromium headless modes](https://playwright.dev/docs/browsers#chromium-new-headless-mode)

The mobile Lighthouse audit checks a 40 KiB transfer budget for an empty shelf, accessibility, browser practices, and console errors.
The populated shelf audit checks that the browser fetches only the preview images for its books and keeps the total transfer below 100 KiB.

Run the proof and mutation campaigns through the bounded verification image.

```sh
mise x -- just proofs
mise x -- just mutants
```

The three Kani harnesses check the production byte-range resolver for every combination of its unsigned 64-bit numeric inputs.
The harnesses compare each result with a wider integer model and check that admitted and rejected inputs are reachable.
The HTTP integration tests exercise header parsing and response delivery.
[HTTP range semantics](https://www.rfc-editor.org/rfc/rfc9110.html#name-range-requests), [Kani proof harnesses](https://model-checking.github.io/kani/reference/attributes.html)

The mutation campaign runs the Rust test suite on each server mutation.
The report separates mutations that tests catch from compiler rejections and inconclusive runs.
[Cargo Mutants](https://mutants.rs/)

## Verify a local analysis

The command tests start a loopback library and run the [analysis tools](analysis.md) in a separate process.
The library serves compressed pages and a volume with page records.
The second request withdraws access to one book.
The test checks the cited matches and the exact sequence of read requests.
Other tests cover invalid replies, input limits, cancellations, and original readings.

Compare each result of [a batch](analysis.md#run-analyses-together) with the same call on its own.
Include overlapping selections, a missing reading, and both library formats.
Check the request log for one catalog read and at most one text request per book.
Edit a page and withdraw a book between calls.
Check the updated citations and confirm that errors reveal no earlier passages.
Compare elapsed times for the same six analyses in both orders.

Run two searches with a `contains` value that matches no passage and check that neither opens the model.
Mix four questions with eligible passages and two searches without matches.
Count one model load during the batch and compare each result with an individual call.
Check both ranking modes and verify that a second request reads the model files again.
For a timing comparison, alternate the two builds on the same pages and record both CPU time and elapsed time.

For a local comparison, select a phrase with complete graphemes and run `concordance` in `verbatim` mode.
Count non-overlapping occurrences in each current page of a private copy.
Compare the sum with `total` and the number of matching pages with `pages`.
For each sample, read the cited page and compare its text from `start` up to `end` with the reported match.
Check `coverage` before comparing two groups.
Keep library addresses, book names, and page text out of shared logs.

Compare [word analysis](analysis.md#reuse-word-analysis) with and without `PAGEIUM_ANALYSIS_WORDS`.
Repeat the same book selection and verify the words, counts, citations, and offsets.
Check the reuse counts for each run.
Change a space on a test page, withdraw a book, and damage one row in a disposable index.
Check that changed text uses the dictionary and that the tool can't cite the withdrawn book.

Build a word index and set `PAGEIUM_ANALYSIS_WORDS` to its path.
Repeat preparation at an unused path after correcting a page and removing a book from the test library.
Compare the word rows and dictionary fields with a build from scratch.
Check that `reused` counts unchanged distinct readings and that `analyzed` includes damaged entries.
Repeat with a duplicate page and a blank page.
Check that both runs leave the input file intact.

Dictionary tests map byte positions to UTF-16 offsets and compare each token with its source.
They cover unknown words, combining marks, wrapped lines, and paragraph boundaries.
For a live check, run `lemma_search` and pass a result's book, page, and start offset to `morphology`.
Compare the surface with `read_page` and verify the link.
Repeat with `source` set to `original` on a reviewed page.
Use the same selection for `nearby_terms` and check the matched word count.
Use a known phrase pair to check `context_variants`, including gaps that contain whitespace.
The passage tests compare the shortest span with every candidate in 4,096 short sequences.
Run `find_passages` with two known words and confirm their offsets with `read_page`.
Compare the number of sentences with the number of distinct matching pages.

Compare [word sequences](analysis.md#compare-word-sequences) with and without the local word index.
Check repeated words, overlapping matches, and a phrase with a particle.
Reverse the words and check each result in the text.
Check unknown words, punctuation, and a page break.
Use a common particle in windows of six words.
Count each window once and group equal sequences before applying the frequency threshold.
Pass a ranked sequence to `sequence_hits` and compare the counts and offsets.
Repeat for one page and for both libraries.
Check a failed request for the stage of failure and the absence of private details.

For [names](analysis.md#check-a-name-in-context), compare dictionary tags and group adjacent words in a separate count.
Check totals by spelling, role, page, and book.
Include a space that changes the tag on a given name.
Trace a spelling with two roles to its mentions.
Compare each part with the text at its offsets.
Reverse a pair with the same filters on each name and check that the sentence counts agree.
Withdraw a book and confirm that all three tools reject the selection.

For [search by meaning](analysis.md#find-a-passage-by-meaning), prepare two books and remove one from the test catalog.
Change one page in the remaining book.
Check that the removed book has no hits and that the changed page counts as unindexed.
Rebuild with the previous file and check the counts of reused and newly embedded pages.
Try a paraphrase and an unrelated question with both rankings.
For `nearest`, confirm that every indexed page contributes one passage and check the threshold flags.
Compare the returned passages with a word search and inspect the source at each cited offset.
A passage can score highly when it shares the topic but gives a different answer.
Use a damaged copy of the index or model to verify the error message without exposing file paths.
Replace a single vector row in a test copy with a string or an incomplete array.
Confirm that preparation rebuilds the affected page and reuses the valid entries.
The reader skips damaged rows and keeps results for the other pages.
A regression test puts two passages on one page.
A passage with more shared terms falls below the threshold.
The search returns the qualifying passage.

For [lines in different orders](analysis.md#compare-lines-in-different-orders), check both ranges in the original inputs.
Compare the results with an exhaustive search across 225 combinations of short readings.
Test duplicate lines, close scores, reordered columns, and pairs of unrelated pages.
Check both sides of the line limit and the range for a long line.

Compare [independent readings](analysis.md#compare-independent-readings) with the same scan in both library formats.
Introduce known replacements, insertions, and omissions near repeated lines and unique passages.
Use a separate count of unique four-character matches and exclude every pair that disagrees on order.
Check the supplied text at each supporting offset and the selected page at each reported gap.
Compare both normalization settings on a page with radical characters and superscripts.
Verify that a tie returns no proposal and that duplicate labels fail before a catalog request.
Confirm the digest and result order in the command and the protocol.

Repeat each request with [longest alignment](analysis.md#retry-a-comparison-with-crossing-matches).
For short inputs, list every increasing subsequence of matched positions.
Keep the intersection of the longest subsequences.
Compare the selected positions and the recovered count with the results.
Move a phrase across a gap and check for suggestions that cross the discarded match in either reading.

Check [coverage](analysis.md#check-comparison-coverage) on both sides of each comparison.
Mark all units in the matched sequences for each alignment.
Count each unit once and compare every remaining span with the results.
Include page edges, mismatched lengths, and passages that occur more than once.
Repeat with one side selected and check that the complete counts stay the same.

Compare the [warning counts](analysis.md#trace-a-warning-to-the-page) with `quality_hits` for every kind.
Use both library formats and the same selection in the command and MCP.
Check the offsets of both brackets and include a mismatch after a line break.
Test two occurrences on one page and include a blank page.
Withdraw a book and verify that its citations disappear.

Compare the [positions of lookalikes](analysis.md#check-the-position-of-a-lookalike) with the text at each citation.
Count the three groups in each layout before and after skipping a result.
Include a word across lines, a line number followed by a tab, and an indented line.

Check [long runs](analysis.md#inspect-long-runs) in both readings of both library formats.
Compare a printed leader and its page number with a mix of dots and digits from an empty margin.
Count runs on each side of a line break and include two long runs of equal length.
Compare the first and last characters with the source at the cited offsets.
Compare the current reading with a reviewed page that has an empty original.
Check the counts after skipping an entire page of results.

For [short lines](analysis.md#find-gaps-in-short-lines), compare the most frequent length with direct counts across 100 layouts.
Check ties, combining marks, and both ends of the allowed range.
Check that the line and each space match the selected reading.
Include a line before dialogue, an intentional break, and a short line without a gap.
Test a page beyond the limit after a full window of results.

For [interleaved lines](analysis.md#find-interleaved-lines), compare the scores with direct counts on the other pages.
The tests vary the reading order and training text across 48 examples.
Check both sources, tied pages, and the first line after a supplementary character.
Confirm that a final line break adds no extra line.
Repeat the search on a single page and check that it returns no matches.

For [page rankings](analysis.md#rank-pages-by-character-runs), group the individual citations by page.
Compare all three orders with the page totals from both readings.
Include a page with two runs of equal length and a page of the same density with fewer characters.
Check the command and Model Context Protocol server on both shelf formats.

For [dotted leaders](analysis.md#separate-dotted-leaders), compare the start and end offsets in both layouts with the unfiltered runs.
Each run must occur in one layout.
Check lists, ranges, broken labels, and pages containing both kinds of runs.
Recompute density with the full page length.

For [amounts with units](adr/check-amounts-with-printed-units.md), count exact suffixes in each library format.
Check the value and the complete cited field in the command and the Model Context Protocol server.
Compare separate calls with a batch.
Try a missing suffix, a different width, an empty field, and two decimal marks.
Compare sums with an independent calculation and check that exact comparisons still distinguish spellings.

For [approximate matches](analysis.md#find-a-passage-with-missing-or-misread-characters), calculate the edit count of each complete span independently.
Repeat with an offset inside the second of two similar headings.
Check source offsets for combined characters and compatibility forms that expand into two or more characters.
Compare individual calls and batches in the command and Model Context Protocol server for both library formats.

For [rates and averages](analysis.md#check-printed-rates-and-averages), calculate the scaled ratio independently.
Compare both rounding rules at an exact half and on each side of it.
Include a negative denominator, zero, a missing field, and a line with different units.
Check the complete fields and their offsets for current and original readings.
Compare individual calls with a batch in the command and Model Context Protocol server for both library formats.

For [incomplete fields](analysis.md#match-incomplete-table-fields), compare 300 incomplete fields with 192 complete fields from a small alphabet.
Compare the number of matching rows with the number of distinct spellings.
Check the empty results and the last page of a comparison with 512 target lines and 1,024 reference lines.
Verify the original offsets with spaces, combining marks, and supplementary characters in both library formats.

For [printed fields](analysis.md#count-combinations-of-printed-fields), split each page into lines and compare the results with an independent count.
Include adjacent separators, different widths, long spellings, and a final empty field.
Check each field at the cited offsets and follow a repeated combination across pages.
Compare the command and Model Context Protocol results on both library formats.
Check that a call over the line limit returns an error.

For a [required phrase](analysis.md#require-a-phrase-in-a-passage), rank matching passages independently.
Check the winning passage when a different passage on the page has a higher score.
Compare both rankings and the counts before the threshold.
Slice the current page at the returned offsets and check the spelling after normalization.

Check [quotations](analysis.md#follow-a-quotation-across-pages) in both readings and both library formats.
Count every opening and closing mark once.
Check nested marks, different shapes, and pairs that span pages.
Limit the selection to one end, then extend it past a blank page.
Verify that each endpoint links to its own page.
Move a closing mark in both directions and edit a nearby word without moving the mark.

Use `mark_hits` to check the counts in `mark_contexts` for a pair of letters.
Count each occurrence of the adjacent letters, including overlapping matches.
Check composed and decomposed kana, repeated punctuation, and variation selectors.
Verify the counts and the order before and after applying a page range or `min`.

For [review comparisons](analysis.md#trace-a-reviewed-change), test a page with two changes and a page with repeated symbols.
Apply each span in reverse order to reconstruct the current text from the imported reading.
Swap the two sides to restore the imported text.
The tests compare insertion and deletion counts with an independent distance table for 3,969 pairs of short strings.
They also cover combining marks, surrogate pairs, literal filters, and the boundary for coarse spans.

Run `revision_patterns` and use the sample pair to filter `revision_spans`.
Check the occurrence count and the number of distinct pages.

For [the same replacement in another phrase](analysis.md#check-the-same-replacement-in-another-phrase), compare the ranked rows with direct counts.
Exclude the whole target page from edit, pair, and phrase counts.
Check the three citations and repeat the comparison with `evidence` set to `same_book`.
The tests vary `target`, `evidence`, `minPages`, and `maxPairPages` across 72 searches.
Include a frequent pair on `maxPairPages + 1` pages and repeat it three times on the target page.
Add one more page with the pair.
The tool should rule out the pair before comparing replacements.
Agreement with a saved edit measures consistency with a previous decision.

For [readings next to a line break](analysis.md#inspect-readings-next-to-a-line-break), compare both layouts with direct counts.
Check that the combined count includes both groups and counts each page once.
Follow a row to the examples of the literal and the alternative.
Verify the context offsets on a page with a CRLF pair and decomposed kana.

For [readings beside punctuation](analysis.md#compare-readings-beside-punctuation), check a comma on the right and a closing bracket on the left.
Compare the counts with a search that starts at each mark.
Include an empty form and a literal across a line break.
Check that another mark inside the context or in an alternative interrupts the match.

Compare `digit_contexts` with direct matches in the current and imported readings.
Include full-width digits, leading zeros, quantities, combining marks, and a line break.
Compare the combined count with the sum for the two sets of neighbors.
Count a page shared by both sets once.
Follow each group to its hits and check the digit and context offsets in `read_page`.
Compare individual and batch results across the command and the Model Context Protocol server.

## Check a prepared library

Preparation records possible recognition errors by book and page.
Run the check on an existing database without extracting text or loading a model.
The command updates the check tables and skips books with unchanged text and rules.

```sh
mise x -- node web/src/embed-library.mts /path/to/book-text.sqlite3 --check-only
sqlite3 -readonly /path/to/book-text.sqlite3 \
  'SELECT book, page, kind, occurrences FROM page_findings ORDER BY book, page, kind;'
```

The report counts empty pages, repeated punctuation, mismatched brackets, unreadable characters, lookalikes in katakana, and possible misread digits.
Check the PDF before accepting a reading.
An empty page can be intentional.

Search can recover one missing or repeated character inside a Japanese phrase of 7 to 40 characters.
The phrase needs three intact characters on each side of the gap.
The gap check never skips `無`, `不`, `非`, `未`, or `否`.
Search excludes possible recognition errors when the query contains digits or common kanji numerals.
Quoted searches still ignore spacing, case, and character width.
