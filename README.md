# Arabic i18n Check

[العربية](README.ar.md) · [Examples](examples) · [Contributing](CONTRIBUTING.md)

Catch missing Arabic plural forms before shipping a JSON translation. A simple key diff may pass when both catalogs contain only `items_one` and `items_other`. This checker also looks for `items_zero`, `items_two`, `items_few` and `items_many`.

Runs locally on Node.js 20+ with built-in Arabic Intl data. No packages to install, network requests or file changes.

## Try it

```sh
git clone https://github.com/moharifi/arabic-i18n-check.git
cd arabic-i18n-check
node cli.js examples/en.json examples/ar.json
node cli.js examples/en.json examples/broken.json
```

The first check passes. The second intentionally exits with code 1 and identifies six problems.

```text
placeholders "/checkout/greeting" {"missing":["{{name}}"],"extra":["{{user}}"]}
empty "/checkout/subtotal"
missing "/checkout/items_zero"
missing "/checkout/items_two"
missing "/checkout/items_few"
missing "/checkout/items_many"
6 problem(s)
```

## Use with your files

```sh
node cli.js --strict --json path/to/en.json path/to/ar.json
```

| Option | Effect |
| --- | --- |
| `--strict` | Report unexpected Arabic keys, once per extra subtree. |
| `--json` | Print a JSON array of diagnostics with JSON Pointer paths. |
| `--no-plurals` | Compare literal keys only, preserving placeholder checks. |

Exit codes are `0` for clean, `1` for findings and `2` for usage or input errors. Errors go to stderr. In CI, run the same command as a test step. Reports contain key paths and token names, so review logs before sharing.

## What gets checked

- UTF-8 JSON objects with string leaves. Nested objects are supported. A missing subtree produces one finding. Arrays, numbers, booleans and null are input errors.
- Missing keys, object/string mismatches and blank translations of nonblank strings.
- Placeholder sets such as `{price}` and `{{ user.name }}`. Order and repetitions may change. Brace style matters.
- Sibling string keys ending in `_one` and `_other` trigger i18next-style cardinal checks using `Intl.PluralRules('ar')`. Additional forms inherit the source `_other` tokens unless explicitly defined. The count token can be omitted in zero, one and two, so `منتجان` is valid.

This is a structural check. It cannot judge translation quality. Use simple interpolation only. ICU MessageFormat, ordinal rules, escaping and formatter expressions are outside scope. Duplicate JSON keys follow JSON.parse behavior.

## JavaScript API

```js
import { check } from './check.js';

const issues = check({greeting: 'Hello {name}'}, {greeting: 'أهلًا'}, {strict: true});
// [{path: '/greeting', code: 'placeholders', missing: ['{name}'], extra: []}]
```

Run `node --test` to check your changes. Released under the [MIT license](LICENSE).
