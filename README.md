# funlingo-data

Data the Funlingo browser extension reads at run time, kept here so the extension itself stays small.

## Idiom examples

`idioms/en/00.json` … `3f.json` hold one example sentence per English idiom, as `{ "idiom in lower case": "Example sentence." }`. An idiom's file is chosen by a hash of the idiom (see `scripts/build-idiom-shards.mjs`). The extension reads a file through jsDelivr:

    https://cdn.jsdelivr.net/gh/alphaextensions/funlingo-data@main/idioms/en/22.json

`source/` holds the full records the files are built from: idiom, meaning, example, where the example came from and, for Tatoeba sentences, the sentence id.

To rebuild after editing `source/`:

    node scripts/build-idiom-shards.mjs path/to/funlingo/static/wordmeta/en-phrases.json

jsDelivr keeps a copy of each file for up to 12 hours and tells browsers to keep theirs for 7 days, so a change can take a week to reach a user who has already read that file.

## Sources and licence

- Entries marked `wiktionary`, and the meanings, are from [English Wiktionary](https://en.wiktionary.org) by way of [kaikki.org](https://kaikki.org), under CC BY-SA 4.0.
- Entries marked `tatoeba` are sentences from [Tatoeba](https://tatoeba.org), under CC BY 2.0 FR. `tatoebaId` is the sentence's id: `https://tatoeba.org/sentences/show/<tatoebaId>`.
- Entries marked `written` were written for this collection. In `04-rest-14808.json` they were written from the Wiktionary meaning of idioms that appear in no sentence collection.

The collection as a whole is offered under CC BY-SA 4.0.
