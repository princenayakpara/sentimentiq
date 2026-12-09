import type { Sentiment } from "@/types";
import { clamp } from "@/lib/utils";

const POSITIVE_WORDS = [
  "love",
  "loved",
  "loves",
  "great",
  "excellent",
  "amazing",
  "fantastic",
  "awesome",
  "perfect",
  "helpful",
  "friendly",
  "fast",
  "quick",
  "easy",
  "intuitive",
  "reliable",
  "recommend",
  "happy",
  "satisfied",
  "impressed",
  "seamless",
  "smooth",
  "wonderful",
  "best",
  "good",
  "solid",
  "responsive",
  "clear",
  "useful",
  "delighted",
  "improved",
  "fixed",
  "worth",
  "valuable",
  "polished",
  "effortless",
];

const NEGATIVE_WORDS = [
  "hate",
  "hated",
  "terrible",
  "awful",
  "bad",
  "slow",
  "broken",
  "bug",
  "bugs",
  "crash",
  "crashes",
  "frustrating",
  "frustrated",
  "disappointed",
  "disappointing",
  "annoying",
  "poor",
  "confusing",
  "difficult",
  "hard",
  "unreliable",
  "downtime",
  "failed",
  "failure",
  "wait",
  "waiting",
  "delayed",
  "expensive",
  "overpriced",
  "missing",
  "lost",
  "cancelled",
  "rude",
  "unhelpful",
  "glitch",
  "glitchy",
  "error",
  "errors",
  "problem",
  "problems",
  "issue",
  "issues",
  "lag",
  "laggy",
  "clunky",
  "painful",
  "worst",
  "useless",
  "unable",
  "refund",
  "complaint",
  "outage",
  "freeze",
  "freezes",
];

const NEGATIONS = new Set([
  "not",
  "never",
  "no",
  "hardly",
  "barely",
  "isn't",
  "wasn't",
  "don't",
  "doesn't",
  "didn't",
  "can't",
  "cannot",
  "won't",
  "wouldn't",
]);

const INTENSIFIERS = new Set([
  "very",
  "really",
  "extremely",
  "incredibly",
  "so",
  "too",
  "super",
]);

const TOPIC_RULES: Array<{ topic: string; words: string[] }> = [
  {
    topic: "Billing & pricing",
    words: [
      "billing",
      "bill",
      "invoice",
      "charge",
      "charged",
      "price",
      "pricing",
      "subscription",
      "refund",
      "payment",
      "plan",
      "expensive",
      "overpriced",
    ],
  },
  {
    topic: "Product reliability",
    words: [
      "bug",
      "bugs",
      "crash",
      "crashes",
      "error",
      "errors",
      "broken",
      "glitch",
      "glitchy",
      "downtime",
      "outage",
      "freeze",
      "freezes",
      "reliability",
      "reliable",
    ],
  },
  {
    topic: "Support experience",
    words: [
      "support",
      "agent",
      "ticket",
      "response",
      "help",
      "service",
      "chat",
      "representative",
      "rude",
      "wait",
      "waiting",
    ],
  },
  {
    topic: "Onboarding & setup",
    words: [
      "onboarding",
      "setup",
      "configure",
      "configuration",
      "install",
      "installation",
      "integration",
      "migration",
      "getting started",
    ],
  },
  {
    topic: "Performance",
    words: ["slow", "speed", "lag", "laggy", "performance", "fast", "quick", "loading"],
  },
  {
    topic: "Mobile app",
    words: ["app", "android", "ios", "mobile", "update", "version"],
  },
  {
    topic: "Reporting & analytics",
    words: [
      "report",
      "reports",
      "dashboard",
      "analytics",
      "export",
      "csv",
      "insights",
      "charts",
      "metrics",
    ],
  },
  {
    topic: "User experience",
    words: [
      "ui",
      "ux",
      "interface",
      "navigation",
      "design",
      "intuitive",
      "confusing",
      "clunky",
      "layout",
      "workflow",
    ],
  },
  {
    topic: "Features & integrations",
    words: [
      "feature",
      "features",
      "api",
      "automation",
      "automations",
      "missing",
      "integration",
      "integrations",
    ],
  },
  {
    topic: "Communication",
    words: [
      "email",
      "notification",
      "notifications",
      "updates",
      "communication",
      "informed",
      "reply",
    ],
  },
  {
    topic: "Data & security",
    words: ["data", "security", "privacy", "gdpr", "backup", "permission", "permissions"],
  },
];

const SENTENCE_SPLIT = /(?<=[.!?])\s+|\n+/;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}'\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function sentimentScore(text: string): {
  positive: number;
  negative: number;
  signalCount: number;
} {
  const tokens = tokenize(text);
  let positive = 0;
  let negative = 0;
  let signalCount = 0;

  tokens.forEach((token, index) => {
    const isPositive = POSITIVE_WORDS.includes(token);
    const isNegative = NEGATIVE_WORDS.includes(token);
    if (!isPositive && !isNegative) return;

    const previous = tokens.slice(Math.max(0, index - 3), index);
    const negated = previous.some((word) => NEGATIONS.has(word));
    const intensified = previous.some((word) => INTENSIFIERS.has(word));
    const weight = intensified ? 1.5 : 1;
    signalCount += 1;

    if (isPositive) {
      if (negated) negative += weight;
      else positive += weight;
    } else if (isNegative) {
      if (negated) positive += weight;
      else negative += weight;
    }
  });

  return { positive, negative, signalCount };
}

function classify(positive: number, negative: number): Sentiment {
  if (positive === 0 && negative === 0) return "neutral";
  if (positive > negative * 1.2) return "positive";
  if (negative > positive * 1.2) return "negative";
  return "neutral";
}

function splitSentences(text: string): string[] {
  return text
    .split(SENTENCE_SPLIT)
    .map((sentence) => sentence.trim().replace(/\s+/g, " "))
    .filter((sentence) => sentence.length >= 3);
}

function uniqueStrings(values: string[], max: number, maxLength = 240): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const value of values) {
    const clean = value.trim().replace(/\s+/g, " ").slice(0, maxLength);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    output.push(clean);
    if (output.length >= max) break;
  }
  return output;
}

export interface DemoAnalysis {
  sentiment: Sentiment;
  confidence: number;
  topics: string[];
  keyPhrases: string[];
  complaints: string[];
  positiveObservations: string[];
}

/**
 * Deterministic local analysis used only when no OpenAI key is configured.
 * It is explicitly labeled as a demo heuristic in the UI and database.
 */
export function demoAnalyzeFeedback(input: {
  text: string;
  rating: number | null;
}): DemoAnalysis {
  const { positive, negative, signalCount } = sentimentScore(input.text);
  const sentiment = classify(positive, negative);
  const sentences = splitSentences(input.text);

  const topics = TOPIC_RULES.map((rule) => {
    const haystack = input.text.toLowerCase();
    const matches = rule.words.filter((word) => {
      const pattern = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      return pattern.test(haystack);
    }).length;
    return { topic: rule.topic, matches };
  })
    .filter((item) => item.matches > 0)
    .sort((a, b) => b.matches - a.matches)
    .slice(0, 4)
    .map((item) => item.topic);

  if (topics.length === 0) {
    topics.push("General feedback");
  }

  const positiveSentences: string[] = [];
  const negativeSentences: string[] = [];
  for (const sentence of sentences) {
    const score = sentimentScore(sentence);
    if (score.positive > score.negative) positiveSentences.push(sentence);
    else if (score.negative > score.positive) negativeSentences.push(sentence);
  }

  const keyPhrases = uniqueStrings(
    [...positiveSentences, ...negativeSentences, ...sentences].slice(0, 8),
    4,
    160,
  );

  let confidence = 0.55 + Math.min(0.3, signalCount * 0.045);
  if (input.rating !== null) {
    const ratingAligned =
      (sentiment === "positive" && input.rating >= 4) ||
      (sentiment === "negative" && input.rating <= 2) ||
      (sentiment === "neutral" && input.rating === 3);
    if (ratingAligned) confidence += 0.05;
  }
  if (sentiment === "neutral" && positive > 0 && negative > 0) confidence += 0.03;

  return {
    sentiment,
    confidence: Number(clamp(confidence, 0.5, 0.9).toFixed(2)),
    topics,
    keyPhrases,
    complaints: uniqueStrings(negativeSentences, 4, 400),
    positiveObservations: uniqueStrings(positiveSentences, 4, 400),
  };
}
