import { NextRequest } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "@/lib/models/feedback";
import { serializeSupportingFeedback } from "@/lib/serializers";
import { resolvePresetRange } from "@/lib/date";
import type { DateRangePreset } from "@/lib/constants";
import { handleApiError, jsonOk } from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";
import type { TopicAnalyticsResponse } from "@/types";
import { z } from "zod";
import { HttpError } from "@/lib/api/errors";

const rangeSchema = z.enum(["7d", "30d", "90d", "365d", "all"]);

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "topics:list", 60, 60_000);
    if (rateLimitError) return rateLimitError;

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const parsedRange = rangeSchema.safeParse(searchParams.get("range") || "30d");
    if (!parsedRange.success) {
      throw new HttpError(400, "Invalid topic date range.", "INVALID_QUERY");
    }
    const rawRange = parsedRange.data;
    const rangeParam: DateRangePreset =
      rawRange === "7d" || rawRange === "30d" || rawRange === "90d" || rawRange === "365d"
        ? rawRange
        : "custom";

    const isAllTime = rawRange === "all";
    const rangeInfo = isAllTime
      ? resolvePresetRange("custom", "2020-01-01")
      : resolvePresetRange(rangeParam);

    const filter: Record<string, unknown> = {};
    if (!isAllTime) {
      filter.submittedAt = { $gte: rangeInfo.from, $lte: rangeInfo.to };
    }

    type GroupRow = { _id: string; display: string; count: number; evidenceIds: string[] };
    type TopicRow = { _id: string; topic: string; count: number; positiveCount: number; negativeCount: number; neutralCount: number; avgConfidence: number; evidenceIds: string[] };
    const [aggregated] = await FeedbackModel.aggregate<{
      totals: Array<{ feedbackCount: number; analyzedCount: number }>;
      topics: TopicRow[];
      complaints: GroupRow[];
      positives: GroupRow[];
    }>([
      { $match: filter },
      { $facet: {
        totals: [{ $group: { _id: null, feedbackCount: { $sum: 1 }, analyzedCount: { $sum: { $cond: [{ $eq: ["$analysisStatus", "completed"] }, 1, 0] } } } }],
        topics: [
          { $sort: { submittedAt: -1 } },
          { $unwind: "$topics" },
          { $set: { topicKey: { $toLower: { $trim: { input: "$topics" } } }, topicLabel: { $trim: { input: "$topics" } } } },
          { $match: { topicKey: { $ne: "" } } },
          { $group: { _id: "$topicKey", topic: { $first: "$topicLabel" }, count: { $sum: 1 },
            positiveCount: { $sum: { $cond: [{ $eq: ["$sentiment", "positive"] }, 1, 0] } },
            negativeCount: { $sum: { $cond: [{ $eq: ["$sentiment", "negative"] }, 1, 0] } },
            neutralCount: { $sum: { $cond: [{ $eq: ["$sentiment", "neutral"] }, 1, 0] } },
            avgConfidence: { $avg: "$confidence" }, evidenceIds: { $topN: { output: { $toString: "$_id" }, sortBy: { submittedAt: -1 }, n: 5 } } } },
          { $sort: { count: -1, topic: 1 } },
          { $limit: 15 },
          { $project: { _id: 1, topic: 1, count: 1, positiveCount: 1, negativeCount: 1, neutralCount: 1, avgConfidence: { $round: [{ $ifNull: ["$avgConfidence", 0] }, 2] }, evidenceIds: 1 } },
        ],
        complaints: [
          { $sort: { submittedAt: -1 } },
          { $unwind: "$complaints" },
          { $set: { display: { $trim: { input: "$complaints" } } } },
          { $match: { display: { $ne: "" } } },
          { $group: { _id: { $toLower: "$display" }, display: { $first: "$display" }, count: { $sum: 1 }, evidenceIds: { $topN: { output: { $toString: "$_id" }, sortBy: { submittedAt: -1 }, n: 6 } } } },
          { $sort: { count: -1, display: 1 } },
          { $limit: 10 },
          { $project: { _id: 1, display: 1, count: 1, evidenceIds: 1 } },
        ],
        positives: [
          { $sort: { submittedAt: -1 } },
          { $unwind: "$positiveObservations" },
          { $set: { display: { $trim: { input: "$positiveObservations" } } } },
          { $match: { display: { $ne: "" } } },
          { $group: { _id: { $toLower: "$display" }, display: { $first: "$display" }, count: { $sum: 1 }, evidenceIds: { $topN: { output: { $toString: "$_id" }, sortBy: { submittedAt: -1 }, n: 6 } } } },
          { $sort: { count: -1, display: 1 } },
          { $limit: 10 },
          { $project: { _id: 1, display: 1, count: 1, evidenceIds: 1 } },
        ],
      } },
    ]);

    const totals = aggregated?.totals[0] ?? { feedbackCount: 0, analyzedCount: 0 };
    const rawTopics = aggregated?.topics ?? [];
    const rawComplaints = aggregated?.complaints ?? [];
    const rawPositive = aggregated?.positives ?? [];
    const evidenceIds = [...new Set([
      ...rawTopics.flatMap((row) => row.evidenceIds),
      ...rawComplaints.flatMap((row) => row.evidenceIds),
      ...rawPositive.flatMap((row) => row.evidenceIds),
    ])];
    const evidence = evidenceIds.length
      ? await FeedbackModel.find({ _id: { $in: evidenceIds } }).lean<FeedbackLean[]>()
      : [];
    const feedbackMap = new Map(evidence.map((item) => [item._id.toString(), item]));
    const supportingFor = (ids: string[]) => ids
      .map((id) => feedbackMap.get(id))
      .filter((item): item is FeedbackLean => Boolean(item))
      .slice(0, 5)
      .map(serializeSupportingFeedback);

    const topics = rawTopics.map(({ evidenceIds: ids, ...topic }) => ({
      ...topic,
      supportingFeedback: supportingFor(ids),
    }));
    const recurringComplaints = rawComplaints.map(({ evidenceIds: ids, ...item }) => ({
      complaint: item.display,
      count: item.count,
      supportingFeedback: supportingFor(ids),
    }));
    const positiveThemes = rawPositive.map(({ evidenceIds: ids, ...item }) => ({
      theme: item.display,
      count: item.count,
      supportingFeedback: supportingFor(ids),
    }));

    const topTopicNames = rawTopics.slice(0, 5).map((topic) => topic._id);
    const trendRows = topTopicNames.length ? await FeedbackModel.aggregate<{
      _id: { topic: string; date: string }; count: number;
    }>([
      { $match: filter },
      { $unwind: "$topics" },
      { $set: { topicKey: { $toLower: { $trim: { input: "$topics" } } } } },
      { $match: { topicKey: { $in: topTopicNames } } },
      { $group: { _id: { topic: "$topicKey", date: { $dateToString: { format: "%Y-%m-%d", date: "$submittedAt", timezone: "UTC" } }, feedbackId: "$_id" } } },
      { $group: { _id: { topic: "$_id.topic", date: "$_id.date" }, count: { $sum: 1 } } },
      { $sort: { "_id.date": 1 } },
    ]) : [];
    const trendMap = new Map<string, Array<{ date: string; count: number }>>();
    for (const row of trendRows) {
      const points = trendMap.get(row._id.topic) ?? [];
      points.push({ date: row._id.date, count: row.count });
      trendMap.set(row._id.topic, points);
    }
    const trends = topTopicNames.map((topicName) => ({
      topic: topicName,
      points: trendMap.get(topicName) ?? [],
    }));

    const response: TopicAnalyticsResponse = {
      range: {
        from: rangeInfo.from.toISOString(),
        to: rangeInfo.to.toISOString(),
        label: rangeInfo.label,
      },
      totals: {
        feedbackCount: totals.feedbackCount,
        analyzedCount: totals.analyzedCount,
        topicCount: rawTopics.length,
        complaintCount: rawComplaints.length,
      },
      topics,
      recurringComplaints,
      positiveThemes,
      trends,
    };

    return jsonOk(response);
  } catch (error) {
    return handleApiError(error);
  }
}
