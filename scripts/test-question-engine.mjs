import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  buildDailyBoard,
  findAcceptedAnswer,
  normalizeAnswer,
  QUESTION_SOURCE_COUNTS,
} from '../src/game/question-engine.js';
import LOCAL_QUESTION_BANK from '../src/data/question-bank.json' with { type: 'json' };

const engineSource = fs.readFileSync(new URL('../src/game/engine.ts', import.meta.url), 'utf8');
const Q = (id, prompt, hint, rows) => ({
  id, prompt, hint,
  answers: rows.map(([canonicalName, year, seedGuesses, extra = []], index) => ({
    id: `${id}-${index}`, canonicalName, year, seedGuesses,
    aliases: [canonicalName, ...extra].map(normalizeAnswer),
  })),
});
function extractArray(label, nextLabel, context) {
  const start = context.indexOf(`const ${label}=`);
  const expressionStart = start + `const ${label}=`.length;
  const end = context.indexOf(`;\nconst ${nextLabel}=`, expressionStart);
  assert.ok(start >= 0 && end > expressionStart, `could locate ${label} in engine`);
  return vm.runInNewContext(`(${context.slice(expressionStart, end)})`, { Q, LOCAL_QUESTION_BANK });
}
const categories = extractArray('CATEGORIES', 'MODES', engineSource);
const modes = extractArray('MODES', 'DAILY_KEY', engineSource);

assert.deepEqual(QUESTION_SOURCE_COUNTS, { curated: 5, generated: 2, calculation: 0 });
assert.equal(categories.length, 40, 'all 40 niche categories are available');
assert.ok(categories.every((category) => category.answers.length >= 10), 'every category has a broad accepted-answer pool');

for (const mode of modes) {
  const first = buildDailyBoard(mode, categories, '2026-12-03', 0, mode.ids);
  const repeat = buildDailyBoard(mode, categories, '2026-12-03', 0, mode.ids);
  const nextDay = buildDailyBoard(mode, categories, '2026-12-04', 0, mode.ids);
  assert.equal(first.length, 7, `${mode.id}: exactly seven rounds`);
  assert.deepEqual(first.map((question) => question.id), repeat.map((question) => question.id), `${mode.id}: same seed is deterministic`);
  assert.equal(new Set(first.map((question) => question.id)).size, 7, `${mode.id}: no duplicate rounds`);
  assert.equal(first.filter((question) => !question.sourceType).length, 5, `${mode.id}: five original category rounds`);
  assert.equal(first.filter((question) => question.sourceType === 'generated').length, 2, `${mode.id}: two generated category rounds`);
  assert.equal(first.filter((question) => question.sourceType === 'calculation').length, 0, `${mode.id}: no calculation rounds in core trivia`);
  assert.ok(first.every((question) => question.answers.length >= 5), `${mode.id}: every round accepts a range of valid answers`);
  for (const question of first.filter((item) => item.sourceType === 'generated')) {
    assert.ok(mode.ids.includes(question.sourceTopic), `${mode.id}: generated prompt comes from a region category`);
    const original = categories.find((category) => category.id === question.sourceTopic);
    assert.equal(question.answers.length, original.answers.length, `${mode.id}: generated prompt retains the full answer pool`);
    assert.notEqual(question.prompt, original.prompt, `${mode.id}: generated prompt is genuinely rephrased`);
  }
  assert.notDeepEqual(first.map((question) => question.id), nextDay.map((question) => question.id), `${mode.id}: board changes by date`);
}

const sample = {
  id: 'sample', canonicalName: 'LiDAR', aliases: ['Light Detection and Ranging', 'Lidar'],
};
assert.equal(findAcceptedAnswer('LiDAR', [sample]), sample, 'canonical spelling accepted');
assert.equal(findAcceptedAnswer('lidar', [sample]), sample, 'case variation accepted');
assert.equal(findAcceptedAnswer('Light-Detection & Ranging', [sample]), sample, 'punctuation and ampersand variation accepted');
assert.equal(findAcceptedAnswer('Light Detection and Rangng', [sample]), sample, 'single obvious typo accepted');
assert.equal(normalizeAnswer('  C++  '), 'c++', 'programming punctuation preserved');
assert.equal(normalizeAnswer('µ-controller'), 'u controller', 'micro symbol normalized');

const plural = { id: 'plural', canonicalName: 'Diode', aliases: ['Diode'] };
assert.equal(findAcceptedAnswer('Diodes', [plural]), plural, 'common plural accepted');
const ambiguous = [
  { id: 'a', canonicalName: 'Router', aliases: ['Router'] },
  { id: 'b', canonicalName: 'RoutER', aliases: ['RoutER'] },
];
assert.equal(findAcceptedAnswer('Routre', ambiguous), null, 'ambiguous fuzzy matches are not auto-accepted');

console.log('Niche-first question engine OK: 40 categories, broad multi-answer pools, five curated plus two rephrased category rounds, no calculation rounds, and tolerant answer matching.');
