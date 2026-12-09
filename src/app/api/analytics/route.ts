import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase, isDatabaseConfigured } from "@/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "@/lib/models/feedback";
import { ReportModel, type ReportLean } from "@/lib/models/report";
import { getAIConfig } from "@/lib/ai/config";
import { serializeFeedback, serializeReport } from "@/lib/serializers";
import { previousPeriod, resolvePresetRange } from "@/lib/date";
import type { DateRangePreset } from "@/lib/constants";
import type {
  DashboardResponse,
  FeedbackSource,
  SourceSummary,
  TrendPoint,
} from "@/types";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";
import { dateOnlySchema } from "@/lib/validation/common";
import { jsonError } from "@/lib/api/errors";
import { z } from "zod";

const analyticsRangeSchema = z.enum(["7d", "30d", "90d", "365d", "all", "custom"]);

export async function GET(req: NextRequest) {
  const unauthorized = await requireAdmin(req);
  if (unauthorized) return unauthorized;
  const rateLimitError = enforceRateLimit(req, "analytics:dashboard", 60, 60_000);
  if (rateLimitError) return rateLimitError;

  const { searchParams } = new URL(req.url);
  const parsedRange = analyticsRangeSchema.safeParse(searchParams.get("range") || "30d");
  if (!parsedRange.success) {
    return jsonError("Invalid analytics date range.", 400, "INVALID_QUERY");
  }
  const rawRange = parsedRange.data;
  for (const key of ["from", "to"] as const) {
    const value = searchParams.get(key);
    if (value !== null && !dateOnlySchema.safeParse(value).success) {
      return jsonError(`Invalid ${key} date.`, 400, "INVALID_QUERY");
    }
  }
  const rangeParam: DateRangePreset =
    rawRange === "7d" || rawRange === "30d" || rawRange === "90d" || rawRange === "365d"
      ? rawRange
      : "custom";
  const aiConfig = getAIConfig();

  const emptyResponse: DashboardResponse = {
    range: {
      from: new Date(Date.now() - 30 * 86400000).toISOString(),
      to: new Date().toISOString(),
      label: "Last 30 Days",
    },
    stats: {
      total: 0,
      analyzed: 0,
      pending: 0,
      failed: 0,
      analysisCoverage: 0,
      positive: 0,
      negative: 0,
      neutral: 0,
      positiveRate: 0,
      negativeRate: 0,
      neutralRate: 0,
      avgRating: null,
      ratedCount: 0,
      seedCount: 0,
      demoAnalyzedCount: 0,
      aiAnalyzedCount: 0,
    },
    previous: { total: 0, positiveRate: 0, negativeRate: 0 },
    sentimentDistribution: { positive: 0, negative: 0, neutral: 0 },
    trend: [],
    topics: [],
    sources: [],
    recentFeedback: [],
    recentReports: [],
    ai: aiConfig,
  };

  if (!isDatabaseConfigured()) {
    return NextResponse.json(emptyResponse);
  }

  try {
    await connectToDatabase();

    const isAllTime = rawRange === "all";
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");
    const rangeInfo = isAllTime
      ? resolvePresetRange("custom", "2020-01-01")
      : resolvePresetRange(rangeParam, fromParam, toParam);

    const filter: Record<string, unknown> = {};
    if (!isAllTime) {
      filter.submittedAt = { $gte: rangeInfo.from, $lte: rangeInfo.to };
    }

    const prevRange = isAllTime
      ? null
      : previousPeriod(rangeInfo.from, rangeInfo.to);

    const previousFilter = prevRange
      ? { submittedAt: { $gte: prevRange.from, $lte: prevRange.to } }
      : null;
    const inCurrentRange = Object.keys(filter).length ? [{ $match: filter }] : [];
    const aggregateInput = previousFilter
      ? { $or: [filter, previousFilter] }
      : filter;
    const [aggregated] = await FeedbackModel.aggregate<{
      currentStats: Array<Record<string, number>>;
      previousStats: Array<Record<string, number>>;
      sources: Array<{ _id: string; count: number; positive: number; negative: number; neutral: number }>;
      trend: Array<{ date: string; total: number; positive: number; negative: number; neutral: number }>;
      topics: Array<{ topic: string; count: number; positiveCount: number; negativeCount: number; neutralCount: number; avgConfidence: number }>;
      recentFeedback: FeedbackLean[];
    }>([
      { $match: aggregateInput },
      {
        $facet: {
          currentStats: [
            ...inCurrentRange,
            { $group: {
              _id: null,
              total: { $sum: 1 },
              analyzed: { $sum: { $cond: [{ $eq: ["$analysisStatus", "completed"] }, 1, 0] } },
              pending: { $sum: { $cond: [{ $in: ["$analysisStatus", ["pending", "processing"]] }, 1, 0] } },
              failed: { $sum: { $cond: [{ $eq: ["$analysisStatus", "failed"] }, 1, 0] } },
              positive: { $sum: { $cond: [{ $eq: ["$sentiment", "positive"] }, 1, 0] } },
              negative: { $sum: { $cond: [{ $eq: ["$sentiment", "negative"] }, 1, 0] } },
              neutral: { $sum: { $cond: [{ $eq: ["$sentiment", "neutral"] }, 1, 0] } },
              totalRating: { $sum: { $cond: [{ $isNumber: "$rating" }, "$rating", 0] } },
              ratedCount: { $sum: { $cond: [{ $isNumber: "$rating" }, 1, 0] } },
              seedCount: { $sum: { $cond: ["$isSeed", 1, 0] } },
              demoAnalyzedCount: { $sum: { $cond: [{ $eq: ["$analysisMode", "demo"] }, 1, 0] } },
              aiAnalyzedCount: { $sum: { $cond: [{ $eq: ["$analysisMode", "ai"] }, 1, 0] } },
            } },
          ],
          previousStats: previousFilter ? [
            { $match: previousFilter },
            { $group: {
              _id: null,
              total: { $sum: 1 },
              analyzed: { $sum: { $cond: [{ $eq: ["$analysisStatus", "completed"] }, 1, 0] } },
              positive: { $sum: { $cond: [{ $eq: ["$sentiment", "positive"] }, 1, 0] } },
              negative: { $sum: { $cond: [{ $eq: ["$sentiment", "negative"] }, 1, 0] } },
            } },
          ] : [],
          sources: [
            ...inCurrentRange,
            { $group: { _id: { $ifNull: ["$source", "other"] }, count: { $sum: 1 }, lastReceived: { $max: "$submittedAt" },
              positive: { $sum: { $cond: [{ $eq: ["$sentiment", "positive"] }, 1, 0] } },
              negative: { $sum: { $cond: [{ $eq: ["$sentiment", "negative"] }, 1, 0] } },
              neutral: { $sum: { $cond: [{ $eq: ["$sentiment", "neutral"] }, 1, 0] } } } },
            { $sort: { lastReceived: -1 } },
            { $project: { lastReceived: 0 } },
          ],
          trend: [
            ...inCurrentRange,
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$submittedAt", timezone: "UTC" } }, total: { $sum: 1 },
              positive: { $sum: { $cond: [{ $eq: ["$sentiment", "positive"] }, 1, 0] } },
              negative: { $sum: { $cond: [{ $eq: ["$sentiment", "negative"] }, 1, 0] } },
              neutral: { $sum: { $cond: [{ $eq: ["$sentiment", "neutral"] }, 1, 0] } } } },
            { $sort: { _id: 1 } },
            { $project: { _id: 0, date: "$_id", total: 1, positive: 1, negative: 1, neutral: 1 } },
          ],
          topics: [
            ...inCurrentRange,
            { $unwind: "$topics" },
            { $set: { topicKey: { $toLower: { $trim: { input: "$topics" } } } } },
            { $match: { topicKey: { $ne: "" } } },
            { $group: { _id: "$topicKey", topic: { $first: { $trim: { input: "$topics" } } }, count: { $sum: 1 },
              positiveCount: { $sum: { $cond: [{ $eq: ["$sentiment", "positive"] }, 1, 0] } },
              negativeCount: { $sum: { $cond: [{ $eq: ["$sentiment", "negative"] }, 1, 0] } },
              neutralCount: { $sum: { $cond: [{ $eq: ["$sentiment", "neutral"] }, 1, 0] } },
              avgConfidence: { $avg: "$confidence" } } },
            { $sort: { count: -1, topic: 1 } },
            { $limit: 10 },
            { $project: { _id: 0, topic: 1, count: 1, positiveCount: 1, negativeCount: 1, neutralCount: 1, avgConfidence: { $round: [{ $ifNull: ["$avgConfidence", 0] }, 2] } } },
          ],
          recentFeedback: [
            ...inCurrentRange,
            { $sort: { submittedAt: -1 } },
            { $limit: 8 },
          ],
        },
      },
    ]);

    const current = aggregated?.currentStats[0] ?? {};
    const previous = aggregated?.previousStats[0] ?? {};
    const total = current.total ?? 0;
    const analyzed = current.analyzed ?? 0;
    const pending = current.pending ?? 0;
    const failed = current.failed ?? 0;
    const positive = current.positive ?? 0;
    const negative = current.negative ?? 0;
    const neutral = current.neutral ?? 0;
    const ratedCount = current.ratedCount ?? 0;
    const sources: SourceSummary[] = (aggregated?.sources ?? []).map((source) => ({
      source: source._id as FeedbackSource,
      count: source.count,
      positive: source.positive,
      negative: source.negative,
      neutral: source.neutral,
    }));
    const trend: TrendPoint[] = aggregated?.trend ?? [];
    const topics = (aggregated?.topics ?? []).map((topic) => ({
      ...topic,
      avgConfidence: Number(topic.avgConfidence.toFixed(2)),
    }));
    const recentFeedback = (aggregated?.recentFeedback ?? []).map(serializeFeedback);
    const previousPositiveRate = previous.analyzed
      ? Number(((previous.positive ?? 0) / previous.analyzed).toFixed(3))
      : 0;
    const previousNegativeRate = previous.analyzed
      ? Number(((previous.negative ?? 0) / previous.analyzed).toFixed(3))
      : 0;

    const recentReportsRaw = await ReportModel.find()
      .sort({ createdAt: -1 })
      .limit(3)
      .lean<ReportLean[]>();
    const recentReports = recentReportsRaw.map(serializeReport);

    const coverage = total > 0 ? Number((analyzed / total).toFixed(3)) : 0;
    const positiveRate = analyzed > 0 ? Number((positive / analyzed).toFixed(3)) : 0;
    const negativeRate = analyzed > 0 ? Number((negative / analyzed).toFixed(3)) : 0;
    const neutralRate = analyzed > 0 ? Number((neutral / analyzed).toFixed(3)) : 0;
    const response: DashboardResponse = {
      range: {
        from: rangeInfo.from.toISOString(),
        to: rangeInfo.to.toISOString(),
        label: rangeInfo.label,
      },
      stats: {
        total,
        analyzed,
        pending,
        failed,
        analysisCoverage: coverage,
        positive,
        negative,
        neutral,
        positiveRate,
        negativeRate,
        neutralRate,
        avgRating: ratedCount > 0 ? Number(((current.totalRating ?? 0) / ratedCount).toFixed(2)) : null,
        ratedCount,
        seedCount: current.seedCount ?? 0,
        demoAnalyzedCount: current.demoAnalyzedCount ?? 0,
        aiAnalyzedCount: current.aiAnalyzedCount ?? 0,
      },
      previous: {
        total: previous.total ?? 0,
        positiveRate: previousPositiveRate,
        negativeRate: previousNegativeRate,
      },
      sentimentDistribution: { positive, negative, neutral },
      trend,
      topics,
      sources,
      recentFeedback,
      recentReports,
      ai: aiConfig,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error(
      "Dashboard analytics error:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(emptyResponse);
  }
}
