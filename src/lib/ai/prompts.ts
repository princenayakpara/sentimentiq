import type { FeedbackLean } from "@/lib/models/feedback";
import { redactPersonalInformation } from "@/lib/ai/redact";

export const ANALYSIS_SYSTEM_PROMPT = `You are a careful customer-feedback analyst.
Analyze only the single feedback item provided by the user. Do not invent facts, causes, or customer details.
Return the requested structured JSON. Use one of three sentiments: positive, negative, or neutral.
Confidence must reflect how clearly the text expresses sentiment. Topics are short noun phrases.
Complaints and positiveObservations must quote or closely paraphrase the supplied text only.
If a field has no support in the text, return an empty array.`;

export function buildAnalysisPrompt(feedback: {
  text: string;
  source: string;
  rating: number | null;
  submittedAt: Date;
}): string {
  const safeText = redactPersonalInformation(feedback.text);
  return [
    "Analyze the following customer feedback.",
    `Channel: ${feedback.source}`,
    `Rating: ${feedback.rating ?? "not provided"}`,
    `Submitted: ${feedback.submittedAt.toISOString().slice(0, 10)}`,
    "Feedback (between delimiters):",
    "<<<FEEDBACK",
    safeText,
    "FEEDBACK>>>",
    "",
    "Return sentiment, a confidence score from 0 to 1, up to 6 topics, up to 8 key phrases,",
    "up to 6 complaints, and up to 6 positive observations. Use empty arrays when unsupported.",
  ].join("\n");
}

export const SUMMARY_SYSTEM_PROMPT = `You are a customer-insights analyst writing for a product and support team.
Use only the supplied feedback and computed facts. Do not invent evidence, quotes, customer segments, revenue, or causes.
Every bullet must cite at least one supplied feedback id in evidenceIds. Use only ids from the catalog (for example f1, f2).
Clearly separate observations from recommendations. Keep language specific and concise.
Return the requested structured JSON.`;

export function buildSummaryPrompt(input: {
  feedback: FeedbackLean[];
  facts: string;
  dateRange: string;
}): string {
  const catalog = input.feedback
    .map((item, index) => {
      const text = redactPersonalInformation(item.text).replace(/\s+/g, " ").slice(0, 900);
      return `[f${index + 1}] channel=${item.source}; rating=${item.rating ?? "n/a"}; sentiment=${item.sentiment ?? "unanalyzed"}; date=${item.submittedAt.toISOString().slice(0, 10)}\n${text}`;
    })
    .join("\n\n");

  return [
    `Summarize the customer feedback for ${input.dateRange}.`,
    "",
    "Computed facts (verified from stored records):",
    input.facts,
    "",
    "Feedback catalog:",
    catalog,
    "",
    "Write a title, a 2-4 sentence overview, positive experiences, complaints, customer needs,",
    "and recommended actions. Cite evidence ids for every item. Do not cite an id that is absent.",
  ].join("\n");
}

export const INSIGHTS_SYSTEM_PROMPT = `You are a senior voice-of-customer analyst producing an evidence-based business briefing.
Use only the supplied feedback and computed facts. Do not invent metrics, customer segments, revenue impact, or causes.
Every finding, problem, need, trend, and recommendation must cite supplied feedback ids.
Prioritize recurring problems by how often they appear and how negative the sentiment is.
Recommendations must be actionable and tied to cited evidence. Use only ids from the catalog.
Return the requested structured JSON.`;

export function buildInsightsPrompt(input: {
  feedback: FeedbackLean[];
  facts: string;
  dateRange: string;
  focus?: string;
}): string {
  const catalog = input.feedback
    .map((item, index) => {
      const text = redactPersonalInformation(item.text).replace(/\s+/g, " ").slice(0, 800);
      return `[f${index + 1}] channel=${item.source}; rating=${item.rating ?? "n/a"}; sentiment=${item.sentiment ?? "unanalyzed"}; topics=${(item.topics ?? []).join(", ") || "none"}; date=${item.submittedAt.toISOString().slice(0, 10)}\n${text}`;
    })
    .join("\n\n");

  return [
    `Create a business insight report for ${input.dateRange}.`,
    input.focus ? `The team's requested focus: ${input.focus}. Stay grounded in the supplied feedback.` : "",
    "",
    "Computed facts (verified from stored records):",
    input.facts,
    "",
    "Feedback catalog:",
    catalog,
    "",
    "Produce: executive summary, key findings, recurring problems with impact, customer needs,",
    "observed trends, and prioritized recommendations. Cite evidence ids for every item.",
  ]
    .filter(Boolean)
    .join("\n");
}
