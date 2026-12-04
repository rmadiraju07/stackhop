import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'src/data/question-bank.json');
const knowledgeFile = path.join(root, 'src/data/knowledge-bank.json');
const engineFile = path.join(root, 'src/game/engine.ts');
const engine = fs.readFileSync(engineFile, 'utf8');
const bank = JSON.parse(fs.readFileSync(file, 'utf8'));
const knowledgeBank = JSON.parse(fs.readFileSync(knowledgeFile, 'utf8'));
const errors = [];
const ids = new Set();
const existingIds = new Set([...engine.matchAll(/Q\('([^']+)'/g)].map((match) => match[1]));
const modeIds = new Set([...engine.matchAll(/ids:\[([^\]]+)\]/g)].flatMap((match) => [...match[1].matchAll(/'([^']+)'/g)].map((item) => item[1])));
const regions = new Set([...engine.matchAll(/\{id:'([^']+)',name:/g)].map((match) => match[1]));

for (const [index, category] of bank.entries()) {
  const label = category?.id || `category at index ${index}`;
  if (!category.id || !category.prompt || !category.hint || !Array.isArray(category.answers)) {
    errors.push(`${label}: missing id, prompt, hint, or answers array`);
    continue;
  }
  if (ids.has(category.id) || existingIds.has(category.id)) errors.push(`${label}: duplicate category id`);
  ids.add(category.id);
  if (!modeIds.has(category.id)) errors.push(`${label}: not assigned to a region in engine.ts`);
  if (category.answers.length < 5) errors.push(`${label}: fewer than five accepted answers`);
  const names = new Set();
  for (const [answerIndex, answer] of category.answers.entries()) {
    if (!Array.isArray(answer) || answer.length < 3) {
      errors.push(`${label}: answer ${answerIndex + 1} must be [name, year, rarityWeight, aliases?]`);
      continue;
    }
    const [name, year, weight, aliases = []] = answer;
    if (typeof name !== 'string' || !name.trim()) errors.push(`${label}: answer ${answerIndex + 1} has no name`);
    if (!Number.isInteger(year) || year < 0 || year > new Date().getFullYear()) errors.push(`${label}: ${name} has an invalid year`);
    if (!Number.isFinite(weight) || weight < 1 || weight > 500) errors.push(`${label}: ${name} has a rarity weight outside 1–500`);
    if (!Array.isArray(aliases) || aliases.some((alias) => typeof alias !== 'string' || !alias.trim())) errors.push(`${label}: ${name} aliases must be non-empty strings`);
    const key = String(name).trim().toLowerCase();
    if (names.has(key)) errors.push(`${label}: duplicate answer ${name}`);
    names.add(key);
  }
}

if (errors.length) {
  console.error(`Question bank validation failed (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const knowledgeIds = new Set();
for (const [index, entry] of knowledgeBank.entries()) {
  const label = entry?.id || `knowledge entry at index ${index}`;
  if (!entry.id || knowledgeIds.has(entry.id)) errors.push(`${label}: missing or duplicate knowledge ID`);
  knowledgeIds.add(entry.id);
  if (!regions.has(entry.region)) errors.push(`${label}: unknown region ${entry.region}`);
  if (!Array.isArray(entry.questions) || entry.questions.length < 2 || entry.questions.some((question) => typeof question !== 'string' || !question.trim())) errors.push(`${label}: needs at least two non-empty question phrasings`);
  if (!entry.hint || !entry.answer || !Array.isArray(entry.aliases)) errors.push(`${label}: missing hint, answer, or aliases`);
  if (!Number.isInteger(entry.year) || entry.year < 0 || entry.year > new Date().getFullYear()) errors.push(`${label}: invalid year`);
  if (!Number.isFinite(entry.rarity) || entry.rarity < 1 || entry.rarity > 500) errors.push(`${label}: rarity must be between 1 and 500`);
}
if (errors.length) {
  console.error(`Question bank validation failed (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
const answerCount = bank.reduce((sum, category) => sum + category.answers.length, 0);
console.log(`Question bank OK: ${existingIds.size + bank.length} curated topics (${existingIds.size} built-in + ${bank.length} local additions), ${answerCount} accepted answers in the added categories, and ${knowledgeBank.length} legacy reference records validated (not used in daily play) across ${regions.size} regions.`);
