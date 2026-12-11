# Decisions

Places where the spec was open and I picked the simplest reasonable option. Each one is easy to change.

## Phase 1

1. **Site name.** The working name is "simplyrb" (chosen by Rudra on 2026-12-10). It is defined once in `src/lib/site.ts`.
2. **Accent colour.** Deep teal (`#0b7a72` light, `#34c3b5` dark). Defined as CSS variables in `src/app/globals.css`.
3. **Mental Maths answer type.** The exam formats (80 in 8, 50 in 5, 60 in 6) are multiple choice with 5 options. The free timed modes (30/60/120/300 s) are typed. Every Mental Maths question still carries mistake-based options, so either format can switch.
4. **Format difficulties.** 80 in 8 and 50 in 5 use medium questions; 60 in 6 uses hard ones so the three formats feel different. Free modes default to medium and can be changed in Practice.
5. **Number Sequences formats.** Standard: 15 questions in 5 minutes, medium. Hard: 15 in 6 minutes, hard. Full test: 30 in 12 minutes, hard, negative marking.
6. **Negative marking vs. +1/−1.** `plus-minus` is +1 / −1 / 0 for skips (used by Probability). `negative-marking` is +1 / −0.25 / 0 for skips (used by the Number Sequences full test).
7. **Probability timing.** 5 minutes, as many questions as you can (until time's up), standard and hard formats.
8. **Skipping.** Every drill allows skipping (S key or Skip button). A skip scores 0 and counts as a grey square.
9. **Ranked rules.** Ranked uses the format's fixed difficulty and always a fresh seed. "Replay this set" is practice only, so nobody can rehearse a ranked set.
10. **Percentiles in local mode.** Points = 1000 × percentile. A run is compared with stored ranked runs of the same drill and format once there are at least 30; until then it is compared with a seeded baseline normal distribution and labelled "estimated". In local-only mode the stored runs are your own, so in practice this is almost always "estimated" until Phase 5 adds global runs. Baseline means/SDs are my guesses and live in `registry.ts`.
11. **Per-question timeouts.** When a per-question clock runs out, the question is recorded as skipped (0 marks). No Phase 1 drill uses per-question timing yet; the runner supports it for Numerical Reasoning in Phase 2.
12. **Instant feedback.** Correct answers flash for 0.45 s and move on. Wrong answers show the answer and worked solution and wait for Enter. The total clock keeps running during feedback.
13. **Timer colours.** Amber at 25% of time left, red at 10%. Screen readers hear "1 minute / 30 seconds / 10 seconds remaining" through a polite live region instead of every tick.
14. **Drill detail pages.** Done in Phase 2 (see below).
15. **Results page lookup.** Results are found by `?run=<id>` in `localStorage`, so a results link only works on the device that played the run. Phase 5 can make them shareable.
16. **Dependencies.** Only the stated stack. `@types/node` was bumped from 20 to 22 so Vitest's peer dependency resolves. Next.js 16 came from `create-next-app` with Cache Components on; browser-only parts use React's `use(browser())` inside `<Suspense>`.

## Phase 2

17. **Intervals and Fermi stay computed.** The spec allows hand-written content only for verbal and situational items, so neither drill uses trivia ("how tall is Everest?"). Intervals asks for a 90% range on quantities that are exact but too hard to work out in 30 seconds (3-number products, powers, square roots, compound interest, long division). Fermi gives you the assumptions (population, rates, capacities) as awkward numbers, and you estimate the chain in your head. Both answers are computed, so they're always right.
18. **Interval scoring.** If the range holds the answer, the score is low ÷ high, so a perfect point guess scores 1. A miss scores 0. "Correct" in the stats means the range captured the answer.
19. **Make a Market scoring.** Quotes are scored against the expected (fair) value, as Rudra decided on 2026-12-10. If bid ≤ fair value ≤ ask, the score is 1 − (ask − bid) ÷ (max − min outcome). A miss scores 0. The solution shows the fair value and standard deviation. There is no counterparty yet; a "you get traded against" version could come later.
20. **Fermi scoring.** The score is 1 − |log₁₀(guess ÷ truth)|, with a minimum of 0. Within 2× counts as "correct". You can type 12k, 3.5m or 2bn.
21. **Partial-credit feedback.** In Practice with instant feedback, partial-credit drills (Intervals, Make a Market, Fermi) always pause so you can see your score. In the share grid, captured answers are 🟩 (≥ 0.66), 🟨 (≥ 0.33) or 🟧.
22. **Timings I picked.** Numerical Reasoning: 10 questions, 90 s each (per the spec). Data Statements: 15 in 6 min. Fast Fractions: as many as you can in 2 min. Orderbooks: 5 min, +1/−1. Case Maths: 12 in 5 min. Make a Market and Intervals: 10 questions, 30 s each. Fermi: 8 questions, 45 s each.
23. **Numerical Reasoning has no calculator.** Real tests from the big providers often allow one. Here the numbers are kept workable by hand. Questions alternate between tables and bar charts. Every bar is labelled with its value, because test charts need exact readings.
24. **Data Statements "cannot say".** "Cannot say" items are about a period outside the table or a measure the table doesn't show (profit, staff, prices). The generator aims for an even split of True / False / Cannot say. T, F and C work as shortcuts.
25. **"Where you'll meet it" copy** is generic ("trading-firm assessments", "graduate numerical tests from the major providers") and names no firms, so it doesn't invent mappings. Firm-specific data waits for `firms.json` in Phase 4.
26. **Chart colours** use a validated colour-blind-safe categorical order (separate from the teal accent), with light and dark steps.
27. **Bigger runs.** Records now store marks per answer (fractional for partial-credit drills). Older Phase 1 records without marks fall back to the scoring rule.

## Phase 3

28. **Fermi uses 40 real-world scenarios** (Rudra, 2026-12-10). The questions are the classic estimation-interview kinds (piano tuners, petrol stations, golf balls in a plane, and so on), rewritten in our own words in `content/fermi.json`. Each scenario lists its factors with a reference value and a plausible range; the generator draws each factor in its range, rounds it to awkward figures, and computes the answer by multiplying the chain. So the wording is fixed but the numbers change every run. No scenario repeats within a run.
29. **Fermi has two modes.** *Given assumptions* shows the factors (8 questions, 90 s each). *Your own assumptions* shows only the question (5 questions, 180 s each); it is scored against the reference chain with a wider "correct" band of 3×, since sensible assumptions can differ. The solution shows the reference chain so you can compare. The 45 s Phase 2 timing is gone.
30. **Figure Series is fully procedural.** Each panel is a figure with a marker position, rotation, dot count, centre shape and fill, and 1–3 features change by a fixed rule. Distractors are the previous panel, a step too far, a rule run backwards, a stalled rule, or a changed fixed feature, so each is a plausible mistake. Rendered as SVG with a text description for screen readers.
31. **Logical Statements, Verbal Statements and SJT** load hand-written JSON (`content/*.json`, versioned, every item with an explanation). Only the 5 sample items per drill exist so far, marked `"status": "sample"`, and these drills are practice-only (`ranked: false`) until the full sets are written after Rudra's review.
32. **SJT scoring.** You rank four responses. The score is 1 − (sum of position errors ÷ the worst possible sum), so near-misses get partial credit. A ranking scoring ≥ 0.75 counts as "correct" in the stats.
33. **Cognitive games** (Reaction Time, Digit Span, Sequence Memory, Visual Memory, Risk Balloons, Arrow Flanker, Task Switching) are original takes on standard psychology tasks. They don't use the question runner: each is its own component, registered as a drill with a `game` block so it shares the catalogue, ranked mode, points and results pages. Stimuli come from the run seed. Scores: median reaction time (lower is better, which flips the percentile; anticipations under 100 ms don't count), longest span, levels cleared, pence banked, correct out of 40, and correct minus wrong.
34. **Risk Balloons is transparent.** It says burst points are uniform from 1 to 32 pumps, so the expected-value-maximising stop (16 pumps, 40p per balloon) can be worked out. That suits trading-style prep better than a hidden distribution.
35. **Game baselines are modelled guesses** (e.g. reaction time 280 ± 45 ms, digit span 7.5 ± 1.5) and points are labelled "estimated" until there are 30 real ranked runs.

## Number Sequences: Fibonacci-style rules

40. **Fibonacci variations** (Rudra, 2026-12-11). One rule now covers term = p × previous + q × the one before + r × three back + c. The variants are: classic Fibonacci (easy and up), Fibonacci plus or minus a constant (medium and up), weighted versions such as previous + 2 × the one before or 2 × previous + the one before (medium and up), and the sum of the last three terms (hard). Extra distractors come from mistakes specific to these rules: swapping the weights, forgetting the constant, adding three terms instead of two, or doubling the last term.

## Number Sequences: puzzle families

41. **Eight puzzle families** (from Rudra's "Sequence puzzle families" doc, 2026-12-11), in `sequenceFamilies.ts`:
   - polynomial (differences are squares or triangular numbers, or third differences are constant)
   - repeating operation cycles of period 2–4
   - drifting operations (×m + c with m and c changing steadily, including ×6, ×5, … down to ×1)
   - interleaved strands (including a fraction strand)
   - linear recurrences (Lucas- and Pell-style, fractional seeds, an opening term outside the rule)
   - multiplicative (× then ÷ of the two previous terms, which loops)
   - fraction sequences (numerators and denominators as separate sequences)
   - mixed exponentials (r × previous + c ± s^n)

   They mix into Medium (4 families, about 35% of questions) and Hard (all 8, about 50%). A new **Puzzle families** format uses only them.
42. **Exact fractions.** Family terms are computed as exact fractions and always shown in lowest terms, so "1" can be a cancelled 11/11. The hint ladder shows the un-cancelled form.
43. **Following the doc's traps.** A cycle of period p always shows at least 2p steps. A repeated term or a ×1 step can be the answer. Interleaved puzzles show 7 or 8 terms, so either strand can be next. Distractors come from each family's typical slips: the wrong step in the cycle, holding a drifting multiplier fixed, continuing the wrong strand, swapping recurrence weights, × instead of ÷, mixing a numerator with the wrong denominator, or dropping the s^n term.
44. **Every explanation has three hints** (spot it, test it, finish it) before the rule and the full sequence.
45. **The doc's lateral bucket isn't generated** (letter counts, digit segments): it can't be made procedural without trivia.
