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

## Feedback

- **Supabase for feedback only (Rudra's choice, 2026-12-12).** Of an email form service, a Supabase table or a mailto link, Rudra picked Supabase. It is the stack's Phase 5 backend, brought in early just for this table. Progress storage stays local for now.
- **No SDK.** The server calls Supabase's REST API with `fetch` and the secret key, so no new npm dependency was added. The secret key bypasses RLS; the table has RLS on with no policies and public roles revoked, so the public key can't touch it.
- **Spam.** A hidden honeypot field plus length limits (3–2000 characters, enforced in the form, the server and the table). There is no rate limiting yet; add it if spam shows up.
- **Inbox access.** One password in `FEEDBACK_ADMIN_PASSWORD`. Signing in sets an httpOnly, SameSite=Strict cookie holding an HMAC of the password, scoped to `/feedback/inbox`. Changing the password signs everyone out. The page is marked noindex.
