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

## License

Licensed under the [Apache License, Version 2.0](LICENSE-APACHE) or the [Massachusetts Institute of Technology (MIT) license](LICENSE-MIT), at your option.

Contributions use both licenses unless you state other terms.
