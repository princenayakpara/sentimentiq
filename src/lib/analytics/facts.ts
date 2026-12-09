import type { FeedbackLean } from "@/lib/models/feedback";
import { formatRangeLabel } from "@/lib/date";
import type { SentimentCounts, TopicSummary } from "@/types";

export function sentimentBreakdown(feedback: FeedbackLean[]): SentimentCounts {
  return feedback.reduce<SentimentCounts>(
    (counts, item) => {
      if (item.sentiment) counts[item.sentiment] += 1;
      return counts;
    },
    { positive: 0, negative: 0, neutral: 0 },
  );
}

export function topicSummaries(feedback: FeedbackLean[], max = 20): TopicSummary[] {
  const map = new Map<
    string,
    {
      topic: string;
      count: number;
      positiveCount: number;
      negativeCount: number;
      neutralCount: number;
      confidenceTotal: number;
      confidenceCount: number;
    }
  >();

  for (const item of feedback) {
    for (const rawTopic of item.topics ?? []) {
      const topic = rawTopic.trim();
      if (!topic) continue;
      const key = topic.toLowerCase();
      const entry =
        map.get(key) ??
        {
          topic,
          count: 0,
          positiveCount: 0,
          negativeCount: 0,
          neutralCount: 0,
          confidenceTotal: 0,
          confidenceCount: 0,
        };
      entry.count += 1;
      if (item.sentiment === "positive") entry.positiveCount += 1;
      if (item.sentiment === "negative") entry.negativeCount += 1;
      if (item.sentiment === "neutral") entry.neutralCount += 1;
      if (typeof item.confidence === "number") {
        entry.confidenceTotal += item.confidence;
        entry.confidenceCount += 1;
      }
      map.set(key, entry);
    }
  }

  return [...map.values()]
    .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic))
    .slice(0, max)
    .map((entry) => ({
      topic: entry.topic,
      count: entry.count,
      positiveCount: entry.positiveCount,
      negativeCount: entry.negativeCount,
      neutralCount: entry.neutralCount,
      avgConfidence:
        entry.confidenceCount > 0
          ? Number((entry.confidenceTotal / entry.confidenceCount).toFixed(2))
          : 0,
    }));
}

export interface ComplaintGroup {
  complaint: string;
  count: number;
  evidenceIds: string[];
}

export function complaintGroups(feedback: FeedbackLean[], max = 12): ComplaintGroup[] {
  const map = new Map<string, { complaint: string; count: number; ids: Set<string> }>();
  for (const item of feedback) {
    for (const rawComplaint of item.complaints ?? []) {
      const complaint = rawComplaint.trim().replace(/\s+/g, " ");
      if (!complaint) continue;
      const key = complaint.toLowerCase();
      const entry = map.get(key) ?? {
        complaint,
        count: 0,
        ids: new Set<string>(),
      };
      entry.count += 1;
      entry.ids.add(item._id.toString());
      map.set(key, entry);
    }
  }
  return [...map.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map((entry) => ({
      complaint: entry.complaint,
      count: entry.count,
      evidenceIds: [...entry.ids].slice(0, 6),
    }));
}

export function positiveGroups(feedback: FeedbackLean[], max = 12): ComplaintGroup[] {
  const map = new Map<string, { complaint: string; count: number; ids: Set<string> }>();
  for (const item of feedback) {
    for (const rawObservation of item.positiveObservations ?? []) {
      const observation = rawObservation.trim().replace(/\s+/g, " ");
      if (!observation) continue;
      const key = observation.toLowerCase();
      const entry = map.get(key) ?? {
        complaint: observation,
        count: 0,
        ids: new Set<string>(),
      };
      entry.count += 1;
      entry.ids.add(item._id.toString());
      map.set(key, entry);
    }
  }
  return [...map.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map((entry) => ({
      complaint: entry.complaint,
      count: entry.count,
      evidenceIds: [...entry.ids].slice(0, 6),
    }));
}

export function buildFactsSummary(
  feedback: FeedbackLean[],
  from: Date,
  to: Date,
): string {
  const breakdown = sentimentBreakdown(feedback);
  const analyzed = breakdown.positive + breakdown.negative + breakdown.neutral;
  const topics = topicSummaries(feedback, 8);
  const complaints = complaintGroups(feedback, 6);
  const rated = feedback.filter((item) => typeof item.rating === "number");
  const avgRating =
    rated.length > 0
      ? (rated.reduce((sum, item) => sum + (item.rating ?? 0), 0) / rated.length).toFixed(2)
      : "not available";
  const sources = new Map<string, number>();
  for (const item of feedback) {
    sources.set(item.source, (sources.get(item.source) ?? 0) + 1);
  }

  return [
    `Date range: ${formatRangeLabel(from, to)}`,
    `Feedback records: ${feedback.length}`,
    `Analyzed records: ${analyzed}`,
    `Sentiment: positive=${breakdown.positive}, negative=${breakdown.negative}, neutral=${breakdown.neutral}`,
    `Average rating: ${avgRating} (${rated.length} rated records)`,
    `Channels: ${[...sources.entries()].map(([source, count]) => `${source}=${count}`).join(", ") || "none"}`,
    `Top topics: ${topics.map((topic) => `${topic.topic} (${topic.count}; ${topic.negativeCount} negative)`).join(", ") || "none"}`,
    `Recurring complaints: ${complaints.map((item) => `${item.complaint} (${item.count})`).join("; ") || "none extracted"}`,
  ].join("\n");
}

export function evidenceForTopic(feedback: FeedbackLean[], topic: string, max = 6): string[] {
  const target = topic.toLowerCase();
  return feedback
    .filter((item) => (item.topics ?? []).some((value) => value.toLowerCase() === target))
    .slice(0, max)
    .map((item) => item._id.toString());
}

export function evidenceForComplaint(
  feedback: FeedbackLean[],
  complaint: string,
  max = 6,
): string[] {
  const target = complaint.toLowerCase();
  return feedback
    .filter((item) =>
      (item.complaints ?? []).some((value) => value.toLowerCase() === target),
    )
    .slice(0, max)
    .map((item) => item._id.toString());
}

export function sampleEvidence(feedback: FeedbackLean[], max = 6): string[] {
  return feedback.slice(0, max).map((item) => item._id.toString());
}

export function buildEvidenceCatalog(feedback: FeedbackLean[]): {
  shortToId: Map<string, string>;
  idToShort: Map<string, string>;
} {
  const shortToId = new Map<string, string>();
  const idToShort = new Map<string, string>();
  feedback.forEach((item, index) => {
    const short = `f${index + 1}`;
    const id = item._id.toString();
    shortToId.set(short, id);
    idToShort.set(id, short);
  });
  return { shortToId, idToShort };
}

export function resolveEvidenceIds(
  rawIds: string[],
  catalog: Map<string, string>,
): string[] {
  const resolved = new Set<string>();
  for (const raw of rawIds) {
    for (const token of raw.split(/[\s,;]+/)) {
      const id = catalog.get(token.trim().toLowerCase());
      if (id) resolved.add(id);
    }
  }
  return [...resolved];
}

export function countEvidence(
  feedback: FeedbackLean[],
  ids: string[],
): number {
  const idSet = new Set(ids);
  return feedback.filter((item) => idSet.has(item._id.toString())).length;
}

export function computePeriodRates(
  feedback: Array<Pick<FeedbackLean, "analysisStatus" | "sentiment">>,
): {
  total: number;
  analyzed: number;
  positive: number;
  negative: number;
  neutral: number;
  positiveRate: number;
  negativeRate: number;
  neutralRate: number;
} {
  const total = feedback.length;
  let analyzed = 0;
  let positive = 0;
  let negative = 0;
  let neutral = 0;

  for (const item of feedback) {
    if (item.analysisStatus === "completed") analyzed += 1;
    if (item.sentiment === "positive") positive += 1;
    else if (item.sentiment === "negative") negative += 1;
    else if (item.sentiment === "neutral") neutral += 1;
  }

  return {
    total,
    analyzed,
    positive,
    negative,
    neutral,
    positiveRate: analyzed > 0 ? Number((positive / analyzed).toFixed(3)) : 0,
    negativeRate: analyzed > 0 ? Number((negative / analyzed).toFixed(3)) : 0,
    neutralRate: analyzed > 0 ? Number((neutral / analyzed).toFixed(3)) : 0,
  };
}
