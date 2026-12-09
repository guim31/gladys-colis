// -----------------------------------------------------------------------------
// Every text Gladys shows exists in the four languages of its interface
// (English, French, German, Spanish): the manifest, the message tables of the
// code, the feature names and the documentation. German says "du", never the
// polite "Sie", Spanish says "usted".
// -----------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LANGUAGES } from '../src/config.js';
import {
  CONNECTION,
  DEVICE_NAMES,
  ERRORS,
  MESSAGES,
  NAMES,
  PHRASES,
  SENTENCES,
  SOURCE_PROBLEMS,
  HIDDEN_PHRASES,
  STATUS_LABELS,
  WIDGET_PHRASES,
  WIDGET_TEXT,
} from '../src/texts.js';
import { STATUSES } from '../src/status.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);

const LANGS = ['en', 'fr', 'de', 'es'];
const POLITE_GERMAN = /(?<!\p{L})(Sie|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihres)(?!\p{L})/u;

// Upper bounds, in characters: what the Gladys interface shows without cutting.
const MAX = {
  catalog: 100,
  widgetLabel: 30,
  label: 60,
  placeholder: 60,
  description: 300,
  message: 200,
  short: 24,
  badge: 16,
  featureName: 40,
};

const sorted = (keys) => [...keys].sort();

/** Checks one multi-language object; returns its problems. */
function problems(value, path, max) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return [`${path} must be a multi-language object`];
  }
  const found = [];
  if (JSON.stringify(sorted(Object.keys(value))) !== JSON.stringify(sorted(LANGS))) {
    found.push(`${path} has [${Object.keys(value)}], expected exactly [${LANGS}]`);
  }
  for (const [lang, text] of Object.entries(value)) {
    found.push(...textProblems(text, `${path}.${lang}`, lang, max));
  }
  return found;
}

function textProblems(text, path, lang, max) {
  if (typeof text !== 'string' || text.trim() === '') {
    return [`${path} is empty`];
  }
  const found = [];
  if (text.length > max) {
    found.push(`${path} has ${text.length} characters (${max} at most)`);
  }
  if (lang === 'de' && POLITE_GERMAN.test(text)) {
    found.push(`${path} uses the polite form: "${text}"`);
  }
  return found;
}

/** Every multi-language object of the manifest, with its length limit. */
function manifestTexts(root) {
  const texts = [];
  const walk = (value, path, key) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`, key));
      return;
    }
    if (!value || typeof value !== 'object') {
      return;
    }
    const isText =
      ['label', 'description', 'placeholder'].includes(key) ||
      Object.keys(value).some((child) => LANGS.includes(child));
    if (isText) {
      const max =
        path === 'manifest.description' || /^manifest\.widgets\[\d+\]\.description$/.test(path)
          ? MAX.catalog
          : /^manifest\.widgets\[\d+\]\.label$/.test(path)
            ? MAX.widgetLabel
            : (MAX[key] ?? MAX.label);
      texts.push({ path, value, max });
      return;
    }
    for (const [child, item] of Object.entries(value)) {
      walk(item, `${path}.${child}`, child);
    }
  };
  walk(root, 'manifest', null);
  return texts;
}

// Tables written one language at a time: same keys everywhere, no empty text.
function tableProblems(table, name, max, render = (value) => value) {
  const found = [];
  if (JSON.stringify(sorted(Object.keys(table))) !== JSON.stringify(sorted(LANGS))) {
    found.push(`${name} has [${Object.keys(table)}], expected exactly [${LANGS}]`);
  }
  for (const lang of LANGS) {
    const entries = table[lang] ?? {};
    if (
      JSON.stringify(sorted(Object.keys(entries))) !== JSON.stringify(sorted(Object.keys(table.en)))
    ) {
      found.push(`${name}.${lang} does not have the keys of ${name}.en`);
    }
    for (const [key, value] of Object.entries(entries)) {
      found.push(...textProblems(render(value), `${name}.${lang}.${key}`, lang, max));
    }
  }
  return found;
}

// Renders a function entry with plausible long parameters.
const SAMPLE = {
  value: '1Z999AA10123456784-typo-in-the-number',
  name: 'Running shoes for Alex',
  status: 'Aún desconocido',
  phrase: 'aún desconocido para los transportistas',
  source: '17TRACK',
  max: 40,
  count: 12,
  remaining: 188,
  total: 200,
  used: 240,
};
const renderSample = (value) => (typeof value === 'function' ? value(SAMPLE) : value);

test('the configuration offers the four languages', () => {
  assert.deepEqual(LANGUAGES, LANGS);
  assert.deepEqual(Object.keys(NAMES), LANGS);
});

test('every text of the manifest is in English, French, German and Spanish', () => {
  const texts = manifestTexts(manifest);
  assert.ok(texts.length >= 80, `only ${texts.length} texts found in the manifest`);
  const found = texts.flatMap(({ path, value, max }) => problems(value, path, max));
  assert.deepEqual(found, []);
});

test('the catalog description holds 10 characters at least in every language', () => {
  for (const lang of LANGS) {
    assert.ok(manifest.description[lang].length >= 10, `description.${lang} is too short`);
  }
});

test('the feature names exist in every language', () => {
  assert.deepEqual(tableProblems(NAMES, 'NAMES', MAX.featureName), []);
  assert.deepEqual(Object.keys(DEVICE_NAMES), LANGS);
  assert.ok(Object.values(DEVICE_NAMES).every((name) => name.length > 0 && name.length <= 40));
});

test('every status has a badge (16 characters) and a phrase in every language', () => {
  assert.deepEqual(Object.keys(STATUS_LABELS.en).sort(), [...STATUSES].sort());
  assert.deepEqual(Object.keys(PHRASES.en).sort(), [...STATUSES].sort());
  assert.deepEqual(tableProblems(STATUS_LABELS, 'STATUS_LABELS', MAX.badge), []);
  assert.deepEqual(tableProblems(PHRASES, 'PHRASES', MAX.label), []);
});

test('every message table of the code has the four languages', () => {
  const found = [
    ...Object.entries(CONNECTION).flatMap(([key, value]) =>
      problems(value, `CONNECTION.${key}`, MAX.message),
    ),
    ...tableProblems(ERRORS, 'ERRORS', MAX.message, renderSample),
    ...tableProblems(MESSAGES, 'MESSAGES', MAX.message, renderSample),
    ...tableProblems(SENTENCES, 'SENTENCES', MAX.message, renderSample),
    ...tableProblems(SOURCE_PROBLEMS, 'SOURCE_PROBLEMS', MAX.message, renderSample),
  ];
  assert.deepEqual(found, []);
});

test('the widget texts have the four languages and fit their component', () => {
  // The bounds of the Gladys core, per component (normalizeWidgetContent.js):
  // a form field's label and placeholder 40, its description 200, a badge 16,
  // a card subtitle 60, a status label 40, a body text 300, a button 24.
  const LIMITS = { empty: 300, postal_hint: 200, unknown_line: 60, unknown_badge: 16 };
  const FIELDS = new Set([
    'parcel',
    'number_field',
    'number_placeholder',
    'postal_code',
    'postal_placeholder',
    'carrier',
    'auto_detect',
    'name',
    'name_optional',
    'name_placeholder',
    'stop_tracking',
    'problem_line',
  ]);
  const found = [
    ...Object.entries(WIDGET_TEXT).flatMap(([key, value]) =>
      problems(value, `WIDGET_TEXT.${key}`, LIMITS[key] ?? (FIELDS.has(key) ? 40 : MAX.short)),
    ),
    ...tableProblems(WIDGET_PHRASES, 'WIDGET_PHRASES', 300, renderSample),
    ...tableProblems(HIDDEN_PHRASES, 'HIDDEN_PHRASES', MAX.label, (pair) => pair.join(' / ')),
  ];
  assert.deepEqual(found, []);
  assert.deepEqual(Object.keys(HIDDEN_PHRASES.en).sort(), [...STATUSES].sort());
});

test('the guard catches a missing language, an empty text and the polite German form', () => {
  assert.equal(problems({ en: 'Online', fr: 'En ligne', de: 'Online' }, 'x', 60).length, 1);
  assert.equal(problems({ en: 'a', fr: 'a', de: '', es: 'a' }, 'x', 60).length, 1);
  assert.equal(problems({ en: 'a', fr: 'a', de: 'a', es: 'a', it: 'a' }, 'x', 60).length, 1);
  assert.equal(problems({ en: 'a', fr: 'a', de: 'a'.repeat(61), es: 'a' }, 'x', 60).length, 1);
  for (const polite of ['Wählen Sie', 'Ihr Gerät', 'Ihre IP', 'mit Ihrem', 'Ihren', 'Ihrer']) {
    assert.equal(problems({ en: 'a', fr: 'a', de: polite, es: 'a' }, 'x', 60).length, 1, polite);
  }
  assert.deepEqual(
    problems({ en: 'a', fr: 'a', de: 'Siebenschläfer, ihre', es: 'a' }, 'x', 60),
    [],
  );
  const forgotten = structuredClone(manifest);
  delete forgotten.scene_actions[0].fields[0].placeholder.de;
  const found = manifestTexts(forgotten).flatMap(({ path, value, max }) =>
    problems(value, path, max),
  );
  assert.deepEqual(found, [
    'manifest.scene_actions[0].fields[0].placeholder has [en,fr,es], expected exactly [en,fr,de,es]',
  ]);
});

// --- Documentation -------------------------------------------------------------

const docs = Object.fromEntries(
  await Promise.all(
    LANGS.map(async (lang) => [
      lang,
      await readFile(new URL(`../docs/${lang}.md`, import.meta.url), 'utf8'),
    ]),
  ),
);
const headingLevels = (text) =>
  text
    .split('\n')
    .filter((line) => /^#{1,4} /.test(line))
    .map((line) => line.match(/^#+/)[0].length);

test('the documentation exists in the four languages, with the same sections', () => {
  const reference = headingLevels(docs.en);
  assert.ok(reference.filter((level) => level === 2).length >= 8, 'the template sections');
  for (const lang of LANGS) {
    assert.ok(docs[lang].length >= 3000, `docs/${lang}.md is too short`);
    assert.deepEqual(headingLevels(docs[lang]), reference, `docs/${lang}.md sections`);
  }
});

test('the documentation says no account was used, and German says "du"', () => {
  assert.match(docs.en, /Developed without a 17TRACK or DHL account/);
  assert.match(docs.fr, /Développée sans compte 17TRACK ni DHL/);
  assert.match(docs.de, /Ohne 17TRACK- oder DHL-Konto entwickelt/);
  assert.match(docs.es, /Desarrollada sin cuenta de 17TRACK ni de DHL/);
  for (const lang of LANGS) {
    assert.match(docs[lang], /17TRACK/);
    assert.match(
      docs[lang],
      /gladys-laposte/,
      `docs/${lang}.md points to the La Poste integration`,
    );
  }
  const politeLines = docs.de.split('\n').filter((line) => POLITE_GERMAN.test(line));
  assert.deepEqual(politeLines, []);
});

test('Spanish says "usted", never "tú"', () => {
  const informal = /(?<!\p{L})(tú|tienes|puedes|quieres|tus|tu)(?!\p{L})/iu;
  const lines = docs.es.split('\n').filter((line) => informal.test(line));
  assert.deepEqual(lines, []);
  const texts = manifestTexts(manifest)
    .map(({ value }) => value.es)
    .filter((text) => informal.test(text));
  assert.deepEqual(texts, []);
});
