# Unfakeable Record

A record where any edit to history shows. One script file, for any website.

**[Try it](https://amogh-code.github.io/unfakeable-record/)** · [Attack it](https://amogh-code.github.io/unfakeable-record/test.html) · [Plug it in](https://amogh-code.github.io/unfakeable-record/use.html)

```html
<script src="https://amogh-code.github.io/unfakeable-record/unfakeable.js"></script>
```

```js
const record = Unfakeable.record('goa-trip');
record.add({ who: 'Kabir', owes: 1200 });

const half = record.seal();    // about 160 characters, for a friend
const saved = record.save();   // store it anywhere, the secret is not in it

Unfakeable.check(saved, { key: record.key, seals: [half] });
// { ok: true, say: '1 line, nothing changed. Not even the owner could have rewritten it.', ... }
```

`record`, `check`, `checkReceipt`, `witness`, `compare`. [All of them, with an example you can edit](https://amogh-code.github.io/unfakeable-record/use.html).

## Before you use it

- Give a seal to somebody who would object. Without that, the owner can rewrite everything.
- It proves that nobody changed a line later. It can't tell whether the line was true, or when it was really written.
- Keep `record.secret` on your server, not in the page.
- Let one place add lines. Two at once look like a cheat.
- Nobody has audited this file as a whole.

[Ten attacks that work, and what to do about each](https://amogh-code.github.io/unfakeable-record/test.html).

## What is inside

Known techniques, made easy to plug in. The Merkle tree and proofs of [RFC 6962](https://www.rfc-editor.org/rfc/rfc6962) and [RFC 9162](https://www.rfc-editor.org/rfc/rfc9162), seals, keys and witness signatures in the [C2SP](https://github.com/C2SP/C2SP) formats that Go's package log uses, JSON written as in [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785), and SHA-256 and Ed25519 from [noble-hashes](https://github.com/paulmillr/noble-hashes) and [noble-curves](https://github.com/paulmillr/noble-curves).

## Build and test

```sh
npm install
npm run build            # unfakeable.js from src/
npm test                 # 26 attacks, published test vectors, everyday use
node test/deep.mjs       # the long runs, about 3 minutes, writes results.json
node test/go.mjs         # swaps seals and proofs with Go's own log library, needs Go
node tools/golog.mjs     # saves a fresh piece of sum.golang.org to golog.json
node tools/serve.mjs     # the site on http://localhost:4180
node test/pages.mjs      # every page and toy, needs Chrome and the line above
```

MIT. Fonts: Grenze Gotisch, Grenze and Red Hat Mono, SIL Open Font License.
