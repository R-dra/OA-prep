import type { DrillConfig } from "./types";
import { mentalMathsGenerator } from "./generators/mentalMaths";
import { numberSequencesGenerator } from "./generators/numberSequences";
import { probabilityGenerator } from "./generators/probability";
import { fastFractionsGenerator } from "./generators/fastFractions";
import { numericalReasoningGenerator } from "./generators/numericalReasoning";
import { dataStatementsGenerator } from "./generators/dataStatements";
import { orderbooksGenerator } from "./generators/orderbooks";
import { caseMathsGenerator } from "./generators/caseMaths";
import { makeAMarketGenerator } from "./generators/makeAMarket";
import { intervalsGenerator } from "./generators/intervals";
import { fermiGenerator } from "./generators/fermi";

const free = (seconds: number, mean: number, sd: number) => ({
  id: `free-${seconds}`,
  label: `Free ${seconds} s`,
  description: "Type answers, as many as you can.",
  timing: { mode: "total" as const, seconds },
  baseline: { mean, sd },
});

export const DRILLS: DrillConfig[] = [
  // ───────────── Speed & numeracy ─────────────
  {
    slug: "mental-maths",
    title: "Mental Maths",
    summary: "Quick-fire arithmetic: the four operations, percentages and decimals.",
    about: {
      tests: "Speed and accuracy on arithmetic without a calculator: adding and subtracting multi-digit numbers, times tables beyond 12, exact division, percentages and decimals.",
      whereYoullMeetIt: "Timed arithmetic tests are common early screens for trading and market-making roles, often as a fixed number of questions in a few minutes. Bank and consulting numerical tests assume the same skills.",
      howToImprove: [
        "Learn squares to 25² and times tables to 20 × 20, so long multiplication becomes recall.",
        "Split awkward sums: 47 × 36 = 47 × 30 + 47 × 6.",
        "For percentages, find 10% and 1% first, then scale.",
        "Do short daily sets. Speed comes from many quick sessions, not one long one.",
      ],
    },
    category: "speed-numeracy",
    skills: ["addition", "subtraction", "multiplication", "division", "percentages", "decimals"],
    timing: { mode: "total", seconds: 60 },
    questionCount: "until-time-up",
    answerType: "typed-number",
    scoring: "plus-one",
    generator: mentalMathsGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 14, sd: 5 },
    formats: [
      { id: "80-in-8", label: "80 in 8", description: "80 multiple-choice questions in 8 minutes.", timing: { mode: "total", seconds: 480 }, questionCount: 80, difficulty: "medium", answerType: "mcq", baseline: { mean: 52, sd: 12 } },
      { id: "50-in-5", label: "50 in 5", description: "50 multiple-choice questions in 5 minutes.", timing: { mode: "total", seconds: 300 }, questionCount: 50, difficulty: "medium", answerType: "mcq", baseline: { mean: 33, sd: 8 } },
      { id: "60-in-6", label: "60 in 6", description: "60 multiple-choice questions in 6 minutes, harder sums.", timing: { mode: "total", seconds: 360 }, questionCount: 60, difficulty: "hard", answerType: "mcq", baseline: { mean: 32, sd: 9 } },
      free(30, 7, 3),
      free(60, 14, 5),
      free(120, 28, 9),
      free(300, 68, 20),
    ],
  },
  {
    slug: "fast-fractions",
    title: "Fast Fractions",
    summary: "Turn fractions into decimals at speed. Five options, no calculator.",
    about: {
      tests: "Instant recall of fraction–decimal equivalents (eighths, sixteenths, sevenths, twelfths…) and quick long division when you don't know one.",
      whereYoullMeetIt: "Fractions turn up in quick-maths screens for trading roles and inside probability and numerical reasoning questions everywhere.",
      howToImprove: [
        "Memorise 1/n for n = 2 to 16; most other fractions are multiples of these.",
        "Know the repeating patterns: sevenths cycle 142857, elevenths are multiples of 0.0909….",
        "Estimate first (5/12 is a bit under 0.5) to rule out options fast.",
      ],
    },
    category: "speed-numeracy",
    skills: ["fractions", "decimals"],
    timing: { mode: "total", seconds: 120 },
    questionCount: "until-time-up",
    answerType: "mcq",
    scoring: "plus-one",
    generator: fastFractionsGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 24, sd: 8 },
    formats: [
      { id: "standard", label: "2 minutes", description: "As many as you can in 2 minutes.", difficulty: "medium", baseline: { mean: 24, sd: 8 } },
      { id: "hard", label: "Hard", description: "Awkward denominators and improper fractions, 2 minutes.", difficulty: "hard", baseline: { mean: 16, sd: 6 } },
    ],
  },
  {
    slug: "number-sequences",
    title: "Number Sequences",
    summary: "Find the missing term: arithmetic, geometric and mixed rules.",
    about: {
      tests: "Spotting the rule behind a number series: constant gaps, ratios, changing gaps, interleaved series, squares and cubes, and alternating operations.",
      whereYoullMeetIt: "Number series appear in trading-firm aptitude tests and in some general cognitive tests used by banks and professional-services firms.",
      howToImprove: [
        "Write the gaps under the terms. If the gaps aren't constant, write the gaps of the gaps.",
        "If the numbers grow fast, try ratios or squares and cubes.",
        "If they zig-zag, check odd and even positions separately.",
        "Under negative marking, skip after about 30 seconds if no rule has appeared.",
      ],
    },
    category: "speed-numeracy",
    skills: ["sequences-arithmetic", "sequences-geometric", "sequences-composite", "pattern-recognition"],
    timing: { mode: "total", seconds: 300 },
    questionCount: 15,
    answerType: "mcq",
    scoring: "plus-one",
    generator: numberSequencesGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 10, sd: 3 },
    formats: [
      { id: "standard", label: "Standard", description: "15 questions in 5 minutes.", difficulty: "medium", baseline: { mean: 10, sd: 3 } },
      { id: "hard", label: "Hard", description: "15 harder questions in 6 minutes.", difficulty: "hard", timing: { mode: "total", seconds: 360 }, baseline: { mean: 8, sd: 3 } },
      { id: "full-test", label: "Full test", description: "30 questions in 12 minutes. Wrong answers cost 0.25, so skip if unsure.", difficulty: "hard", timing: { mode: "total", seconds: 720 }, questionCount: 30, scoring: "negative-marking", baseline: { mean: 14, sd: 5 } },
    ],
  },
  {
    slug: "numerical-reasoning",
    title: "Numerical Reasoning",
    summary: "Read a table or chart, then answer a percentage, ratio or growth question in 90 seconds.",
    about: {
      tests: "Pulling the right figures out of a table or bar chart and doing percentage change, share of total, ratios, averages and compound growth on them.",
      whereYoullMeetIt: "Graduate numerical reasoning tests from the major assessment providers, used widely by banks, Big Four firms and consultancies, follow this table-plus-question format. Calculators are often allowed there; here you work by hand, which builds speed.",
      howToImprove: [
        "Read the question before the table, then find only the cells you need.",
        "Check units and headers: thousands vs. millions, quarters vs. years.",
        "Percentage change divides by the starting value. Most traps use the end value.",
        "Estimate before calculating, so you can rule out options that are clearly wrong.",
      ],
    },
    category: "speed-numeracy",
    skills: ["table-reading", "percentages", "division"],
    timing: { mode: "per-question", seconds: 90 },
    questionCount: 10,
    answerType: "mcq",
    scoring: "plus-one",
    generator: numericalReasoningGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 6, sd: 2 },
    formats: [
      { id: "standard", label: "Standard", description: "10 questions, 90 seconds each.", difficulty: "medium", baseline: { mean: 6, sd: 2 } },
      { id: "hard", label: "Hard", description: "10 harder questions, 90 seconds each.", difficulty: "hard", baseline: { mean: 5, sd: 2 } },
    ],
  },
  {
    slug: "data-statements",
    title: "Data Statements",
    summary: "True, false or cannot say: judge statements against a data table.",
    about: {
      tests: "Checking claims against data, and noticing when the data simply doesn't say: periods outside the table, or measures it never shows.",
      whereYoullMeetIt: "Graduate tests often mix true/false/cannot-say items into numerical and verbal sections, especially for banking and audit programmes.",
      howToImprove: [
        "\"Cannot say\" means the table lacks the information, not that the sum is hard.",
        "Watch for claims about periods or measures the table doesn't cover.",
        "For threshold claims, add up roughly first; only calculate exactly if it's close.",
      ],
    },
    category: "speed-numeracy",
    skills: ["table-reading", "verbal-logic"],
    timing: { mode: "total", seconds: 360 },
    questionCount: 15,
    answerType: "true-false-cannot-say",
    scoring: "plus-one",
    generator: dataStatementsGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 10, sd: 2.5 },
    formats: [
      { id: "standard", label: "Standard", description: "15 statements in 6 minutes.", difficulty: "medium", baseline: { mean: 10, sd: 2.5 } },
      { id: "hard", label: "Hard", description: "15 harder statements in 6 minutes.", difficulty: "hard", baseline: { mean: 9, sd: 2.5 } },
    ],
  },

  // ───────────── Markets & estimation ─────────────
  {
    slug: "probability",
    title: "Probability",
    summary: "Dice, coins, cards and conditional probability under time pressure.",
    about: {
      tests: "Fast, exact probability: counting outcomes, complements, drawing without replacement, conditional probability and expected values.",
      whereYoullMeetIt: "Probability questions are a core part of quant trading and market-making assessments, both in online tests and in interviews.",
      howToImprove: [
        "\"At least one\" almost always means 1 − P(none).",
        "Without replacement, the denominator drops by one each draw.",
        "For conditional questions, list what's left after the condition and count within it.",
        "With +1/−1 scoring, a guess between two options still has positive expected value; a guess among five doesn't.",
      ],
    },
    category: "markets-estimation",
    skills: ["basic-probability", "combinatorics", "conditional-probability", "expected-value"],
    timing: { mode: "total", seconds: 300 },
    questionCount: "until-time-up",
    answerType: "mcq",
    scoring: "plus-minus",
    generator: probabilityGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 8, sd: 4 },
    formats: [
      { id: "standard", label: "Standard", description: "5 minutes, +1 right, −1 wrong.", difficulty: "medium", baseline: { mean: 8, sd: 4 } },
      { id: "hard", label: "Hard", description: "5 minutes of harder questions, +1 / −1.", difficulty: "hard", baseline: { mean: 5, sd: 3 } },
    ],
  },
  {
    slug: "make-a-market",
    title: "Make a Market",
    summary: "Quote a bid and ask on a hidden dice, coin or card total. Tight and right wins.",
    about: {
      tests: "Working out fair value and spread on the fly: expected values, rough standard deviations, and how wide to quote when you're unsure.",
      whereYoullMeetIt: "Market-making games appear in trading-firm assessments and interviews, often as a conversation where you quote and get traded against.",
      howToImprove: [
        "Start from the expected value, then size the width to the spread of outcomes.",
        "For sums of n dice, the standard deviation is about 1.7 × √n.",
        "A quote that misses scores zero, so don't go too tight on wide distributions.",
      ],
    },
    category: "markets-estimation",
    skills: ["market-making", "expected-value"],
    timing: { mode: "per-question", seconds: 30 },
    questionCount: 10,
    answerType: "bid-ask",
    scoring: "market-width",
    generator: makeAMarketGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 4.5, sd: 1.5 },
    formats: [
      { id: "standard", label: "Standard", description: "10 markets, 30 seconds each.", difficulty: "medium", baseline: { mean: 4.5, sd: 1.5 } },
      { id: "hard", label: "Hard", description: "10 harder markets, 30 seconds each.", difficulty: "hard", baseline: { mean: 4, sd: 1.5 } },
    ],
  },
  {
    slug: "intervals",
    title: "Intervals",
    summary: "Give a 90% confidence range for a quantity you can't compute exactly in time.",
    about: {
      tests: "Calibrated estimation: getting the order of magnitude right fast, and knowing how sure you are.",
      whereYoullMeetIt: "Confidence-interval and estimation questions are used by trading firms to test calibration, either online or in interviews.",
      howToImprove: [
        "Get the order of magnitude first (count digits, use logs), then narrow.",
        "If you hit far more or fewer than 9 in 10, you're over- or under-confident. Adjust your width.",
        "Score = low ÷ high when you capture the answer, so halving your width matters more for small numbers.",
      ],
    },
    category: "markets-estimation",
    skills: ["estimation"],
    timing: { mode: "per-question", seconds: 30 },
    questionCount: 10,
    answerType: "range",
    scoring: "interval-ratio",
    generator: intervalsGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 5, sd: 1.5 },
    formats: [
      { id: "standard", label: "Standard", description: "10 ranges, 30 seconds each.", difficulty: "medium", baseline: { mean: 5, sd: 1.5 } },
      { id: "hard", label: "Hard", description: "10 harder ranges, 30 seconds each.", difficulty: "hard", baseline: { mean: 4.5, sd: 1.5 } },
    ],
  },
  {
    slug: "fermi-estimation",
    title: "Fermi Estimation",
    summary: "Chain together awkward numbers to estimate a total. Scored by orders of magnitude.",
    about: {
      tests: "Multiplying and dividing several awkward numbers in your head quickly, by rounding sensibly and keeping track of powers of ten.",
      whereYoullMeetIt: "Market-sizing and estimation questions come up in consulting case interviews and in trading-firm assessments.",
      howToImprove: [
        "Round each figure to one significant figure and track the powers of ten separately.",
        "Pair numbers that cancel nicely (25 × 4, 2 × 5) before multiplying.",
        "You can type 12k, 3.5m or 2bn.",
      ],
    },
    category: "markets-estimation",
    skills: ["estimation", "multiplication"],
    timing: { mode: "per-question", seconds: 45 },
    questionCount: 8,
    answerType: "typed-number",
    scoring: "log-distance",
    generator: fermiGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 5.5, sd: 1.2 },
    formats: [
      { id: "standard", label: "Standard", description: "8 estimates, 45 seconds each.", difficulty: "medium", baseline: { mean: 5.5, sd: 1.2 } },
      { id: "hard", label: "Hard", description: "8 estimates with more awkward numbers.", difficulty: "hard", baseline: { mean: 5, sd: 1.3 } },
    ],
  },
  {
    slug: "orderbooks",
    title: "Orderbooks",
    summary: "Read an order book: spread, mid, depth and the average fill for a market order.",
    about: {
      tests: "Reading an order book quickly: best bid and ask, mid, spread, depth at a price, and walking the book to price a large order.",
      whereYoullMeetIt: "Order-book questions appear in trading and market-making assessments, and the ideas come up in markets interviews.",
      howToImprove: [
        "Buying takes from the asks (lowest first). Selling hits the bids (highest first).",
        "Average fill is size-weighted. Don't just average the prices.",
        "Mid is halfway between the best bid and best ask only.",
      ],
    },
    category: "markets-estimation",
    skills: ["order-books", "decimals"],
    timing: { mode: "total", seconds: 300 },
    questionCount: "until-time-up",
    answerType: "mcq",
    scoring: "plus-minus",
    generator: orderbooksGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 9, sd: 4 },
    formats: [
      { id: "standard", label: "Standard", description: "5 minutes, +1 / −1.", difficulty: "medium", baseline: { mean: 9, sd: 4 } },
      { id: "hard", label: "Hard", description: "Deeper books and bigger orders, 5 minutes.", difficulty: "hard", baseline: { mean: 6, sd: 3 } },
    ],
  },
  {
    slug: "case-maths",
    title: "Case Maths",
    summary: "Consulting-style quick calculations: breakeven, growth, margins and market sizing.",
    about: {
      tests: "The arithmetic behind business cases: contribution and breakeven, compound growth, margin vs. mark-up, payback and market sizing.",
      whereYoullMeetIt: "Consulting case interviews and some consulting online tests ask for these quickly and without a calculator.",
      howToImprove: [
        "Breakeven = fixed costs ÷ (price − variable cost).",
        "Margin divides profit by revenue; mark-up divides by cost.",
        "Growth compounds. 10% for two years is 21%, not 20%.",
      ],
    },
    category: "markets-estimation",
    skills: ["business-maths", "percentages", "division"],
    timing: { mode: "total", seconds: 300 },
    questionCount: 12,
    answerType: "mcq",
    scoring: "plus-one",
    generator: caseMathsGenerator,
    ranked: true,
    defaultDifficulty: "medium",
    baseline: { mean: 8, sd: 2.5 },
    formats: [
      { id: "standard", label: "Standard", description: "12 questions in 5 minutes.", difficulty: "medium", baseline: { mean: 8, sd: 2.5 } },
      { id: "hard", label: "Hard", description: "12 harder questions in 5 minutes.", difficulty: "hard", baseline: { mean: 7, sd: 2.5 } },
    ],
  },
];

export function getDrill(slug: string): DrillConfig | undefined {
  return DRILLS.find((d) => d.slug === slug);
}
