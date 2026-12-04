/*
 * StackHop's offline, niche-trivia question engine.
 *
 * Every round is an open-ended naming category with a multi-answer bank.
 * Generated rounds rephrase existing categories while preserving their full
 * answer pools. No calculations or single-answer fact-recall rounds are mixed
 * into the core daily game.
 */

export function normalizeAnswer(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/[µμ]/g, 'u')
    .replace(/Ω/g, ' ohm ')
    .replace(/×/g, ' x ')
    .replace(/&/g, ' and ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/<[^>]*>/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:a|an|the) /, '');
}

function answerForms(value) {
  const normalized = normalizeAnswer(value);
  if (!normalized) return [];
  const forms = new Set([normalized]);
  const words = normalized.split(' ');
  const last = words.at(-1);
  if (last && last.length > 4) {
    if (last.endsWith('ies') && last.length > 5) {
      forms.add([...words.slice(0, -1), `${last.slice(0, -3)}y`].join(' '));
    } else if (last.endsWith('s') && !last.endsWith('ss')) {
      forms.add([...words.slice(0, -1), last.slice(0, -1)].join(' '));
    }
  }
  return [...forms];
}

export function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        previous + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      previous = current;
    }
  }
  return row[b.length];
}

/**
 * Match exact names, aliases, common plural forms, and a very small number of
 * obvious typos. Ambiguous fuzzy matches are deliberately not auto-accepted.
 */
export function findAcceptedAnswer(value, answers = []) {
  const inputForms = answerForms(value);
  if (!inputForms.length) return null;
  const candidates = answers.map((answer) => {
    const sourceNames = [answer.canonicalName, ...(answer.aliases || [])];
    const forms = new Set(sourceNames.flatMap(answerForms));
    return { answer, forms: [...forms] };
  });

  for (const candidate of candidates) {
    if (candidate.forms.some((form) => inputForms.includes(form))) return candidate.answer;
  }

  const input = inputForms[0];
  const inputWordCount = input.split(' ').length;
  const maxDistance = input.length >= 13 ? 2 : 1;
  const fuzzyMatches = [];
  for (const candidate of candidates) {
    for (const form of candidate.forms) {
      if (form.split(' ').length !== inputWordCount) continue;
      if (Math.min(input.length, form.length) < 5) continue;
      const distance = editDistance(input, form);
      if (distance > 0 && distance <= maxDistance) fuzzyMatches.push({ answer: candidate.answer, distance });
    }
  }
  if (!fuzzyMatches.length) return null;
  const bestDistance = Math.min(...fuzzyMatches.map((match) => match.distance));
  const best = fuzzyMatches.filter((match) => match.distance === bestDistance);
  return new Set(best.map((match) => match.answer.id)).size === 1 ? best[0].answer : null;
}

function hash(value) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, seed) {
  const result = [...items];
  const random = createRng(seed);
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function generatedVariant(category, variantIndex) {
  const match = category.prompt.match(/^Name (a|an) (.+)$/i);
  const [, article, subject] = match || [];
  const prompt = match
    ? (variantIndex === 0
      ? `Give one example of ${article.toLowerCase()} ${subject}.`
      : `Identify one ${subject}.`)
    : (variantIndex === 0
      ? `Give one valid example for this category: ${category.prompt}`
      : `Name another valid example for this category: ${category.prompt}`);

  return {
    ...category,
    id: `generated-${category.id}-${variantIndex + 1}`,
    prompt,
    sourceType: 'generated',
    sourceTopic: category.id,
  };
}

/**
 * Build a seven-round board focused on finding obscure valid answers:
 * five original categories plus two rephrased categories. Generated rounds
 * retain the complete source answer bank, so they are not single-answer quizzes.
 */
export function buildDailyBoard(mode, categories, dateKey, rotation = 0, topicIds = mode.ids) {
  const seed = hash(`${dateKey}|${mode.id}|${rotation}|stackhop-niche-v2`);
  const byId = new Map(categories.map((category) => [category.id, category]));
  const pool = topicIds.map((id) => byId.get(id)).filter(Boolean);
  if (pool.length < 7) {
    throw new Error(`StackHop question engine: ${mode.id} needs at least seven available categories.`);
  }

  const ordered = shuffle(pool, seed ^ 0x10101010);
  const curated = ordered.slice(0, 5);
  const generated = ordered.slice(5, 7).map((category, index) => generatedVariant(category, (seed + index) % 2));
  const board = shuffle([...curated, ...generated], seed ^ 0x40404040);

  if (board.length !== 7 || new Set(board.map((question) => question.id)).size !== 7) {
    throw new Error(`StackHop question engine: failed to create a unique seven-round board for ${mode.id}.`);
  }
  if (board.some((question) => !Array.isArray(question.answers) || question.answers.length < 5)) {
    throw new Error(`StackHop question engine: every round must have at least five accepted answers.`);
  }
  return board;
}

export const QUESTION_SOURCE_COUNTS = Object.freeze({ curated: 5, generated: 2, calculation: 0 });
