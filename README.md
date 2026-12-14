# Minna no Nihongo I — vocabulary drill

A no-build, offline-capable vocabulary quiz for *Minna no Nihongo Shokyū I*
(lessons 1–25). An English meaning is shown; you type the Japanese reading in
romaji and it is converted to kana as you type. Katakana is part of the
vocabulary, so katakana words accept both katakana and hiragana input.

Live: <https://binit27.github.io/Nihongovocab-quiz/>

## Using it

- Pick a lesson on the left (on mobile: scroll the lesson strip).
- Type the reading, press **Enter**. `ノート` and `のーと` both work.
- Wrong answer or **Esc** → the reading is revealed, **Enter** continues. Missed
  words come back later in the same run.
- The card at the end shows accuracy, your best score for that lesson, and the
  words you missed. Progress is kept in `localStorage`.

## Layout

```
index.html                markup for the drill (loads three scripts)
style.css                 theme, light + dark via prefers-color-scheme
app.js                    quiz engine: queue, matching, scoring, results
data/vocab.js             window.MINNA_VOCAB — the whole dataset
data/SOURCES.md           where the words come from and what was filtered out
vendor/wanakana.min.js    Wanakana 5.3.1, MIT, vendored (no CDN at runtime)
tools/build-vocab.mjs     regenerates data/vocab.js from the source snapshots
tools/validate-vocab.mjs  data invariants (kana-only readings, required fields)
tools/smoke-test.mjs      jsdom test that drives the real UI
```

There is no bundler and no framework: open `index.html` from disk and it works,
because the vocabulary is a plain `<script>` rather than a `fetch`ed JSON file.

## Answer matching

Both the typed answer and every `kana` variant are normalised: NFKC, trimmed,
converted to hiragana with Wanakana, whitespace stripped. That single rule is
what makes katakana words, half-width katakana, full-width romaji and long-vowel
marks (`ー`) all compare correctly.

`convertLongVowelMark: false` is required — Wanakana's default rewrites `ノート`
to `のうと`, which would make the textbook spelling untypeable.

Kanji never appears in a `kana` array; it lives in `display` and is only shown,
never matched.

## Working on it

```sh
npm install
npm test          # validate data, then run the jsdom UI smoke test
npm run build     # re-extract data/vocab.js (needs network, for lessons 15-25)
```

Regenerating data is a one-time operation and is committed; the site itself has
no build step and no network dependencies.

## Content and licensing

Vocabulary and translations belong to 3A Corporation and are used here for
personal, non-commercial study only. See [`data/SOURCES.md`](data/SOURCES.md).
