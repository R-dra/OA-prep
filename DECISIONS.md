# Decisions

Places where the spec was open and I picked the simplest reasonable option. Each one is easy to change.

## Phase 1

1. **Site name.** `[SITE NAME]` wasn't filled in, so the site uses the placeholder "OA Practice". It is defined once in `src/lib/site.ts`.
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
14. **Drill detail pages.** `/drills/[slug]` and `/drills` belong to Phase 2. For now the landing page links straight to each drill's play page, which has the setup options.
15. **Results page lookup.** Results are found by `?run=<id>` in `localStorage`, so a results link only works on the device that played the run. Phase 5 can make them shareable.
16. **Dependencies.** Only the stated stack. `@types/node` was bumped from 20 to 22 so Vitest's peer dependency resolves. Next.js 16 came from `create-next-app` with Cache Components on; browser-only parts use React's `use(browser())` inside `<Suspense>`.
