// Which categories an event belongs to.

import type { Category } from "./event.ts";

const KEYWORDS: [Category, RegExp][] = [
  ["Hackathons", /\bhack(athon|day|\s?night|\s?fest)?s?\b|buildathon/i],
  [
    "AI and machine learning",
    /\bA\.?I\.?\b|artificial intelligence|machine learning|\bLLMs?\b|\bML\b|\bGenAI\b|\bagents?\b/i,
  ],
  ["Pitch competitions", /\bpitch(ing|es)?\b/i],
  ["Demo days", /\bdemo ?(day|night)s?\b/i],
  ["Investor networking", /\binvestors?\b|\bventure capital\b|\bVCs?\b|\bangels?\b|fundrais/i],
  ["Founder networking", /\bfounders?\b|co-?founder/i],
  ["Conferences", /\bconference\b|\bsummit\b|\bcongress\b|\bexpo\b/i],
  ["Workshops", /\bworkshop\b|\bbootcamp\b|\bmasterclass\b|\btraining\b/i],
  ["Innovation challenges", /\bchallenge\b|\bcompetition\b|\bprize\b/i],
  [
    "Technology meetups",
    /\btech(nology)?\b|\bdevelopers?\b|\bcoding\b|\bengineering\b|\bweb3\b|\bsoftware\b|\bdata\b/i,
  ],
  ["Entrepreneurship", /entrepreneur/i],
  ["Startup events", /start-?ups?\b/i],
];

// Simple rules, no AI. What the provider calls the event comes first.
export function classify(main: Category | null, title: string, extra = ""): Category[] {
  const found = KEYWORDS.filter(([, pattern]) => pattern.test(`${title} ${extra}`)).map(([category]) => category);
  const all = [...new Set([...(main ? [main] : []), ...found])];
  return all.length > 0 ? all : ["Other events"];
}
