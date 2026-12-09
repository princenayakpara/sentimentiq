import { connectToDatabase } from "@/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "@/lib/models/feedback";
import { assertDateRange } from "@/lib/api/errors";
import { parseDateInput } from "@/lib/date";
import type { FeedbackSource, Sentiment } from "@/types";
import { LIMITS } from "@/lib/constants";

export function buildFeedbackFilter(options: {
  from?: Date;
  to?: Date;
  source?: FeedbackSource;
  sentiment?: Sentiment;
  status?: string;
  search?: string;
}): Record<string, unknown> {
  const filter: Record<string, unknown> = {};
  if (options.from || options.to) {
    const dateRange: Record<string, Date> = {};
    if (options.from) dateRange.$gte = options.from;
    if (options.to) dateRange.$lte = options.to;
    filter.submittedAt = dateRange;
  }
  if (options.source) filter.source = options.source;
  if (options.sentiment) filter.sentiment = options.sentiment;
  if (options.status) filter.analysisStatus = options.status;
  if (options.search) {
    const escaped = options.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { text: { $regex: escaped, $options: "i" } },
      { topics: { $regex: escaped, $options: "i" } },
    ];
  }
  return filter;
}

export async function getFeedbackForRange(options: {
  from: Date;
  to: Date;
  source?: FeedbackSource;
  sentiment?: Sentiment;
  limit?: number;
}): Promise<FeedbackLean[]> {
  assertDateRange(options.from, options.to, 366);
  await connectToDatabase();
  return FeedbackModel.find(
    buildFeedbackFilter({
      from: options.from,
      to: options.to,
      source: options.source,
      sentiment: options.sentiment,
    }),
  )
    .sort({ submittedAt: -1 })
    .limit(Math.min(options.limit ?? LIMITS.summaryFeedbackMax, LIMITS.insightFeedbackMax))
    .lean<FeedbackLean[]>();
}

export async function getFeedbackByIds(ids: string[]): Promise<FeedbackLean[]> {
  await connectToDatabase();
  const feedback = await FeedbackModel.find({ _id: { $in: ids } })
    .limit(LIMITS.summaryFeedbackMax)
    .lean<FeedbackLean[]>();
  const order = new Map(ids.map((id, index) => [id, index]));
  return feedback.sort(
    (a, b) =>
      (order.get(a._id.toString()) ?? 0) - (order.get(b._id.toString()) ?? 0),
  );
}

export function resolveRequestedRange(fromInput: string, toInput: string): {
  from: Date;
  to: Date;
} {
  const from = parseDateInput(fromInput, "start");
  const to = parseDateInput(toInput, "end");
  if (!from || !to) {
    throw new Error("Invalid date range.");
  }
  assertDateRange(from, to, 366);
  return { from, to };
}
