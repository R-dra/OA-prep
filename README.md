# simplyrb

Timed practice for the online assessments (OAs) that banks, trading firms and consultancies send to internship and graduate applicants.

Everything runs in the browser. Progress lives in `localStorage` behind a storage interface, so no backend is needed.

## Setup

Requires Node 22+.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Vitest unit tests (generators, scoring, runner)
npm run lint
npm run build && npm start
```

## Project layout

```
src/
  app/                         Next.js App Router pages
    drills                     Catalogue: grouped by category, search and filter
    drills/[slug]              Drill page: what it tests, formats, sample question
    drills/[slug]/play         Setup screen + drill runner
    drills/[slug]/results      Score, points, share grid, per-question review
  components/
    drill/DrillRunner.tsx      The one generic runner used by every drill
    drill/PlayClient.tsx       Format / mode / difficulty picker, saves runs
    drill/ResultsClient.tsx    Results page (rebuilds questions from the seed)
  lib/
    rng.ts                     Seeded RNG (xmur3 + mulberry32)
    drills/types.ts            DrillConfig, Question, formats
    drills/registry.ts         All drills and their formats
    drills/generators/         One file per drill
    drills/runnerState.ts      Pure state machine behind the runner
    drills/scoring.ts          +1, +1/−1, negative marking
    drills/points.ts           Percentile → points (0–1000), seeded baseline
    storage/                   ProgressStore interface + localStorage impl
  lib/__tests__/               Vitest tests
content/                       Hand-written JSON (verbal / situational, later phases)
```

## How questions work

Numeric questions are computed, not written. A run has one seed; question `i` comes from an RNG seeded with `${seed}#${i}`, so:

- the same seed always gives the same questions (Daily Challenge, "Replay this set");
- runs store only the seed and your answers, and the results page rebuilds the questions.

Each generator computes the answer with the same code that builds the question. Wrong options come from typical mistakes (carry errors, sign errors, wrong operation, with/without replacement, forgetting to condition…) and are de-duplicated on their displayed text.

## Adding a new drill

1. **Write a generator** in `src/lib/drills/generators/<name>.ts`:

   ```ts
   export const myGenerator: Generator = (rng, difficulty) => {
     // 1. Draw parameters from `rng` only (never Math.random), within limits for `difficulty`.
     // 2. Compute the answer from those parameters.
     // 3. Build distractors from realistic mistakes; call buildOptions(rng, answer, mistakes, 5, fallback).
     return { prompt, display, skills, answerText, answerValue, options, correctIndex, solution, meta };
   };
   ```

   Put every parameter the answer depends on into `meta`, and export the difficulty limits as a constant.

2. **Test it** in `src/lib/__tests__/<name>.test.ts`. For each difficulty, sample a few hundred questions (`sample()` in `helpers.ts`) and check:
   - the stated answer equals an *independent* computation from `meta` (a closed form, brute-force enumeration, or different arithmetic, not the generator's own code);
   - exactly one option is correct and none repeat (`checkMcqShape`);
   - parameters stay inside the exported limits.

3. **Register it** in `src/lib/drills/registry.ts` with a `DrillConfig`: slug, title, category, skill tags, timing, question count, answer type, scoring rule, `ranked`, default difficulty, a `baseline` score distribution, and optional `formats` (named presets such as "80 in 8" that override timing, count, difficulty, answer type or scoring).

4. Run `npm test && npm run lint && npm run build`. The drill gets play and results pages automatically.

Also give it an `about` block (what it tests, where you'll meet it, how to improve) for the drill page.

Answer types supported by the runner: `mcq`, `true-false-cannot-say`, `typed-number`, `range` and `bid-ask`. Scoring rules: `plus-one`, `plus-minus`, `negative-marking`, `interval-ratio`, `market-width` and `log-distance`. A new answer type needs a branch in `grade()` (`src/lib/drills/run.ts`) and an input component in `DrillRunner`.

Display kinds for prompts (`question.display`): `text`, `expression`, `sequence`, `table`, `chart`, `orderbook` and `givens`. They are rendered by `QuestionView`.

## Storage

All persistence goes through `ProgressStore` (`src/lib/storage/types.ts`). The local implementation wraps any key/value backend, so tests use an in-memory map. A Supabase implementation can be added later without touching the UI.

## Feedback

`/feedback` is a public form; messages go to a Supabase table that only the server can reach. `/feedback/inbox` is a password-protected page for reading and deleting them. Setup:

1. Create a Supabase project, then run `supabase/feedback.sql` in its SQL Editor.
2. Set three environment variables (in Vercel: Project → Settings → Environment Variables; locally: `.env.local`):
   - `SUPABASE_URL`: the project URL, like `https://abcd1234.supabase.co`
   - `SUPABASE_SECRET_KEY`: a secret key (`sb_secret_…`) from Settings → API Keys. Server-only; never expose it.
   - `FEEDBACK_ADMIN_PASSWORD`: the inbox password, at least 8 characters.
3. Redeploy. Without these, the form says it couldn't send and the inbox says it isn't set up.

## Renaming the site

The working name is "simplyrb". To change it, edit `SITE_NAME` in `src/lib/site.ts`.
