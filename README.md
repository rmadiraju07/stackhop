# StackHop — local niche-trivia question engine

StackHop is packaged as a Vite + React + TypeScript project. The existing DOM-driven game engine, visual world, seven-round region runs, scoring, daily progress, animations, and synthesized audio are preserved. The question system now builds a niche-first daily board locally in the browser, focused on open-ended categories and obscure valid answers.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. After dependencies are installed, StackHop runs without a server, account, API key, cloud database, or internet connection. The Vite development server is only needed to serve the local app during development.

## How the niche-first question engine works

Each seven-round run contains:

- **5 curated category questions** drawn from the original StackHop answer banks.
- **2 generated category questions** that rephrase other regional categories while retaining every accepted answer from the original category.
- **0 calculation rounds** in the core daily trivia flow. Numerical challenges can be added later as an explicitly optional side mode, but they no longer displace niche-answer trivia.

The project currently has 40 categories across the four regions, generally with 10–18 accepted answers each. This creates hundreds of valid answers for players to discover, including less common technical terms.

### More forgiving answer matching

Answer matching now accepts canonical names, stored aliases, common singular/plural variants, punctuation and capitalization differences, Unicode variants, and a small number of unambiguous spelling typos. Ambiguous fuzzy matches are rejected rather than awarding points to the wrong answer. New synonyms and specialist names should still be added as explicit aliases in the category data.

### Variety without a fixed question list

Generated rounds select unused regional categories and rephrase the prompt. The underlying multi-answer pool is preserved, so a generated round remains an open-ended naming challenge rather than turning into a one-answer fact quiz. Boards are deterministic for a date and rotation, but change across days and replay rotations.

## Add curated categories

Edit `src/data/question-bank.json`. Each category uses this structure:

```json
{
  "id": "unique-topic-id",
  "prompt": "Name a ...",
  "hint": "A short clue for players.",
  "answers": [
    ["Accepted answer", 2001, 120, ["another accepted spelling"]]
  ]
}
```

Add the category ID to the appropriate region's `ids` list in `src/game/engine.ts`. Each answer is `[display name, year, rarity weight, optional aliases]`. Lower rarity weights earn more points. The year and rarity weight are game-scoring metadata; they should be reviewed for plausibility.

## Legacy knowledge records

`src/data/knowledge-bank.json` is retained as a local reference dataset from the earlier prototype. It is **not used in the daily question flow** because single-answer fact recall and calculations pulled the game away from its open-ended, niche-answer format. Add playable trivia through `src/data/question-bank.json` instead.

## Validate and test

```bash
npm run validate:questions
npm run test:question-engine
npm run build
```

The validator checks the curated bank and local knowledge records for IDs, required fields, regions, years, rarity values, and answer structure. The engine test loads StackHop's actual region/category definitions and verifies the niche-first seven-question composition, broad answer pools, generated prompt variations, and tolerant answer matching. These checks cannot independently certify the technical accuracy of new answers or aliases; review new content before adding it.

## Project layout

```text
src/
  data/
    question-bank.json       Curated answer categories
    knowledge-bank.json      Retained legacy reference records (not used in daily play)
  game/
    engine.ts                Preserved StackHop game flow and scoring
    question-engine.js       Offline niche-trivia board and answer matcher
  styles/
    game.css                 Original game styling
    app.css                  App-level reset and Tailwind entry
scripts/
  validate-questions.mjs     Local data validation
  test-question-engine.mjs   Niche-first board and answer-matching tests
```

## Migration note

The migration remains compatibility-first: the original DOM-driven game engine is isolated in `src/game/engine.ts` rather than rewritten into React state. The React/Vite shell, styles, question engine, local data files, and validation scripts are separate. The original Web Audio synth remains in place, so audio does not require external files.

### Unlisted / niche answer review

Unlisted answers trigger an automatic Wikipedia lookup when submitted. The lookup searches for the submitted term and checks whether the returned article connects it to the question context; it does not require an exact Wikipedia title or sentence. If evidence is inconclusive or the service is unavailable, the answer is treated as unverified and no life or points are deducted. There is no public community-answer approval queue.
