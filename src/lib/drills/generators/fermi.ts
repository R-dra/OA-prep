import type { RNG } from "../../rng";
import { fmt, fmtCompact } from "../../format";
import type { Difficulty, Generator } from "../types";

export type FermiKind = "cafes" | "buses" | "storage" | "fuel" | "mechanics";

export const FERMI_LIMITS: Record<Difficulty, { kinds: FermiKind[]; sigFigs: number }> = {
  easy: { kinds: ["cafes", "fuel", "storage"], sigFigs: 1 },
  medium: { kinds: ["cafes", "buses", "storage", "fuel", "mechanics"], sigFigs: 2 },
  hard: { kinds: ["cafes", "buses", "storage", "fuel", "mechanics"], sigFigs: 3 },
};

/** A random value in [lo, hi] rounded to `sf` significant figures, so the givens look realistic. */
function given(rng: RNG, lo: number, hi: number, sf: number): number {
  const x = lo + rng.next() * (hi - lo);
  return Number(x.toPrecision(sf));
}

export const fermiGenerator: Generator = (rng, difficulty) => {
  const { kinds, sigFigs: sf } = FERMI_LIMITS[difficulty];
  const kind = rng.pick(kinds);
  let lines: string[] = [];
  let question = "";
  let answer = 0;
  let unit = "";
  let working = "";
  let meta: Record<string, unknown> = { kind };
  switch (kind) {
    case "cafes": {
      const pop = given(rng, 1e6, 9e6, sf);
      const perDay = given(rng, 0.5, 2.5, sf);
      const share = given(rng, 15, 60, sf);
      const capacity = given(rng, 150, 600, sf);
      answer = (pop * perDay * (share / 100)) / capacity;
      lines = [`City population: ${fmtCompact(pop)}`, `Coffees per person per day: ${perDay}`, `Bought from cafés: ${share}%`, `Coffees one café serves per day: ${capacity}`];
      question = "Roughly how many cafés does the city have?";
      unit = "cafés";
      working = `${fmtCompact(pop)} × ${perDay} × ${share}% ÷ ${capacity}`;
      meta = { kind, pop, perDay, share, capacity };
      break;
    }
    case "buses": {
      const commuters = given(rng, 3e5, 3e6, sf);
      const share = given(rng, 10, 45, sf);
      const load = given(rng, 30, 90, sf);
      const trips = given(rng, 8, 20, sf);
      answer = (commuters * (share / 100) * 2) / (load * trips);
      lines = [`Daily commuters: ${fmtCompact(commuters)}`, `Share who take the bus: ${share}%`, "Each commuter makes 2 trips a day", `Average passengers per bus trip: ${load}`, `Trips per bus per day: ${trips}`];
      question = "Roughly how many buses are in service?";
      unit = "buses";
      working = `${fmtCompact(commuters)} × ${share}% × 2 ÷ (${load} × ${trips})`;
      meta = { kind, commuters, share, load, trips };
      break;
    }
    case "storage": {
      const users = given(rng, 5e5, 5e7, sf);
      const photos = given(rng, 0.5, 6, sf);
      const mb = given(rng, 1.5, 4.5, sf);
      const days = Math.round(given(rng, 30, 365, sf));
      answer = (users * photos * mb * days) / 1e6; // TB
      lines = [`Active users: ${fmtCompact(users)}`, `Photos uploaded per user per day: ${photos}`, `Average photo size: ${mb} MB`, `Period: ${days} days`, "1 TB = 1,000,000 MB"];
      question = "Roughly how much storage do the new photos need?";
      unit = "TB";
      working = `${fmtCompact(users)} × ${photos} × ${mb} MB × ${days} ÷ 1,000,000`;
      meta = { kind, users, photos, mb, days };
      break;
    }
    case "fuel": {
      const cars = given(rng, 2e5, 5e6, sf);
      const km = given(rng, 6000, 20000, sf);
      const per100 = given(rng, 4.5, 9, sf);
      answer = (cars * km * per100) / 100;
      lines = [`Cars in the region: ${fmtCompact(cars)}`, `Kilometres per car per year: ${fmtCompact(km)}`, `Fuel use: ${per100} litres per 100 km`];
      question = "Roughly how many litres of fuel do the cars use a year?";
      unit = "litres";
      working = `${fmtCompact(cars)} × ${fmtCompact(km)} × ${per100} ÷ 100`;
      meta = { kind, cars, km, per100 };
      break;
    }
    case "mechanics": {
      const households = given(rng, 4e5, 4e6, sf);
      const bikes = given(rng, 0.3, 1.5, sf);
      const services = given(rng, 0.5, 2, sf);
      const perDay = given(rng, 4, 12, sf);
      const workDays = 230;
      answer = (households * bikes * services) / (perDay * workDays);
      lines = [`Households: ${fmtCompact(households)}`, `Bikes per household: ${bikes}`, `Services per bike per year: ${services}`, `Services one mechanic does per day: ${perDay}`, `Working days per year: ${workDays}`];
      question = "Roughly how many full-time bike mechanics does the city need?";
      unit = "mechanics";
      working = `${fmtCompact(households)} × ${bikes} × ${services} ÷ (${perDay} × ${workDays})`;
      meta = { kind, households, bikes, services, perDay, workDays };
      break;
    }
  }
  // Three significant figures is plenty for an estimate.
  const answerText = fmtCompact(Number(answer.toPrecision(3)));
  return {
    prompt: `${lines.join(". ")}. ${question}`,
    display: { kind: "givens", lines, question },
    skills: ["estimation", "multiplication"],
    answerText,
    answerValue: answer,
    unit,
    solution: `${working} ≈ ${answerText} ${unit} (exactly ${fmt(answer, 2)}). Within 2× counts as correct; each factor of 10 off costs a full mark.`,
    meta: { ...meta, lines, question },
  };
};
