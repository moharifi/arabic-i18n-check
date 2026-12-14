const categories = new Intl.PluralRules('ar').resolvedOptions().pluralCategories;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const pointer = (path, key) => path + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1');
const difference = (a, b) => [...a].filter(x => !b.has(x)).sort();

function validate(tree, path = '') {
  if (!object(tree)) throw new TypeError('Expected a JSON object at the root');
  for (const [key, value] of Object.entries(tree)) {
    const next = pointer(path, key);
    if (object(value)) validate(value, next);
    else if (typeof value !== 'string') throw new TypeError('Expected string or object at ' + next);
  }
}

function tokens(text) {
  const pattern = /\{\{\s*[\p{L}\p{M}\p{N}_.-]+\s*\}\}|(?<!\{)\{\s*[\p{L}\p{M}\p{N}_.-]+\s*\}(?!\})/gu;
  return new Set(Array.from(text.matchAll(pattern), m => m[0].replace(/\s/g, '')));
}

function expectedKeys(source, plurals) {
  const keys = new Map(Object.entries(source).map(([key, value]) => [key, { value }]));
  if (!plurals) return keys;

  for (const [key, one] of Object.entries(source)) {
    if (!key.endsWith('_one') || typeof one !== 'string') continue;
    const prefix = key.slice(0, -3);
    const other = source[prefix + 'other'];
    if (!Object.hasOwn(source, prefix + 'other') || typeof other !== 'string') continue;
    for (const category of categories) {
      const name = prefix + category;
      const value = Object.hasOwn(source, name) ? source[name] : other;
      keys.set(name, {value, category, other});
    }
  }
  return keys;
}

/** Return structural diagnostics without modifying either translation catalog. */
export function check(source, arabic, {strict = false, plurals = true} = {}) {
  validate(source);
  validate(arabic);
  const issues = [];

  function visit(original, translation, parent) {
    const keys = expectedKeys(original, plurals);
    for (const [key, {value, category, other}] of keys) {
      const path = pointer(parent, key);
      const actual = translation[key];
      if (!Object.hasOwn(translation, key)) {
        issues.push({path, code:'missing'});
      } else if (typeof actual !== typeof value) {
        issues.push({path, code:'type'});
      } else if (object(value)) {
        visit(value, actual, path);
      } else if (!actual.trim() && value.trim()) {
        issues.push({path, code:'empty'});
      } else {
        const required = tokens(value);
        const allowed = new Set(required);
        // Arabic can express zero, one and two without writing a numeral.
        if (['zero', 'one', 'two'].includes(category)) {
          const family = tokens(other);
          for (const count of ['{{count}}', '{count}']) {
            required.delete(count);
            if (family.has(count)) allowed.add(count);
          }
        }
        const found = tokens(actual);
        const missing = difference(required, found);
        const extra = difference(found, allowed);
        if (missing.length || extra.length) issues.push({path, code:'placeholders', missing, extra});
      }
    }
    if (strict) {
      for (const key of Object.keys(translation)) {
        if (!keys.has(key)) issues.push({path:pointer(parent, key), code:'extra'});
      }
    }
  }

  visit(source, arabic, '');
  return issues;
}
