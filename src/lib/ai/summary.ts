import { connectToDatabase } from "@/lib/db/mongoose";
import { type FeedbackLean } from "@/lib/models/feedback";
import { ReportModel } from "@/lib/models/report";
import { AIProviderError, classifyAIError, getAIConfig } from "@/lib/ai/config";
import { executeStructuredAI } from "@/lib/ai/provider";
import { summaryAISchema } from "@/lib/ai/schemas";
import { SUMMARY_SYSTEM_PROMPT, buildSummaryPrompt } from "@/lib/ai/prompts";
import {
  buildFactsSummary,
  buildEvidenceCatalog,
  resolveEvidenceIds,
  sentimentBreakdown,
  topicSummaries,
  complaintGroups,
  positiveGroups,
} from "@/lib/analytics/facts";
import { serializeReport } from "@/lib/serializers";
import { formatRangeLabel } from "@/lib/date";
import { HttpError } from "@/lib/api/errors";
import type { ReportDTO } from "@/types";
import { Types } from "mongoose";

export async function generateSummaryReport(options: {
  feedback: FeedbackLean[];
  from: Date;
  to: Date;
}): Promise<ReportDTO> {
  const { feedback, from, to } = options;

  if (feedback.length === 0) {
    throw new HttpError(404, "No feedback items found in the selected date range.", "NO_FEEDBACK");
  }

  const config = getAIConfig();
  const dateRangeLabel = formatRangeLabel(from, to);
  const facts = buildFactsSummary(feedback, from, to);
  const breakdown = sentimentBreakdown(feedback);
  const topics = topicSummaries(feedback, 6);
  const complaints = complaintGroups(feedback, 6);
  const positiveObs = positiveGroups(feedback, 6);
  const { shortToId } = buildEvidenceCatalog(feedback);

  let title = `Customer Feedback Summary: ${dateRangeLabel}`;
  let summaryText = "";
  let positiveExperiences: string[] = [];
  let topComplaints: string[] = [];
  let customerNeeds: string[] = [];
  let recommendations: string[] = [];
  let rawEvidenceIds: string[] = [];
  let analysisMode: "ai" | "demo" = "demo";

  if (config.configured) {
    try {
      const prompt = buildSummaryPrompt({ feedback, facts, dateRange: dateRangeLabel });
      const { data: parsed } = await executeStructuredAI({
        operation: "summary",
        systemPrompt: SUMMARY_SYSTEM_PROMPT,
        userPrompt: prompt,
        schemaName: "feedback_summary",
        schema: summaryAISchema,
        maxCompletionTokens: 1500,
      });

      if (!parsed.overview.trim()) {
        throw new AIProviderError({
          message: "OpenAI returned an empty summary overview.",
          code: "EMPTY_AI_RESPONSE",
          httpStatus: 502,
          retryable: false,
          operation: "summary",
        });
      }

      analysisMode = "ai";
      title = parsed.title || title;
      summaryText = parsed.overview;
      positiveExperiences = parsed.positiveExperiences.map((p) => p.text);
      topComplaints = parsed.complaints.map((c) => c.text);
      customerNeeds = parsed.customerNeeds.map((n) => n.text);
      recommendations = parsed.recommendedActions.map((r) => r.text);

      const allShortIds = [
        ...parsed.positiveExperiences.flatMap((p) => p.evidenceIds),
        ...parsed.complaints.flatMap((c) => c.evidenceIds),
        ...parsed.customerNeeds.flatMap((n) => n.evidenceIds),
        ...parsed.recommendedActions.flatMap((r) => r.evidenceIds),
      ];
      rawEvidenceIds = resolveEvidenceIds(allShortIds, shortToId);
    } catch (err) {
      const classified = classifyAIError(err, "summary");
      console.error("[ai] Summary generation failed:", classified.code, classified.message);
      throw new HttpError(classified.httpStatus, classified.message, classified.code);
    }
  } else {
    // Explicit Demo Mode synthesis when OPENAI_API_KEY is not configured
    analysisMode = "demo";
    const total = feedback.length;
    const posPct = Math.round((breakdown.positive / total) * 100);
    const negPct = Math.round((breakdown.negative / total) * 100);

    summaryText = `During ${dateRangeLabel}, analyzed ${total} customer feedback entries. Overall sentiment is ${
      breakdown.positive >= breakdown.negative ? "predominantly favorable" : "impacted by recurring friction"
    } (${posPct}% positive vs ${negPct}% negative). Top focus areas include ${topics.map((t) => t.topic).slice(0, 3).join(", ") || "core product experience"}.`;

    positiveExperiences = positiveObs.slice(0, 4).map((p) => p.complaint);
    if (positiveExperiences.length === 0) {
      positiveExperiences = ["Positive remarks noted regarding response turnaround and usability."];
    }

    topComplaints = complaints.slice(0, 4).map((c) => c.complaint);
    if (topComplaints.length === 0) {
      topComplaints = ["No recurring friction points identified in this sample."];
    }

    customerNeeds = [
      `Streamline user experience around ${topics[0]?.topic ?? "primary features"}.`,
      "Provide proactive in-app notifications and clearer status updates.",
    ];

    recommendations = [
      `Prioritize resolution of top reported issues in ${topics.slice(0, 2).map((t) => t.topic).join(" and ") || "key areas"}.`,
      "Establish automated feedback alerts for negative sentiment spikes.",
    ];

    rawEvidenceIds = feedback.slice(0, 6).map((f) => f._id.toString());
  }

  // Ensure all supportingFeedbackIds are valid Types.ObjectId
  const validSupportingIds = rawEvidenceIds
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));

  // Save report to MongoDB
  await connectToDatabase();
  const createdReport = await ReportModel.create({
    title,
    type: "summary",
    dateRange: { from, to },
    summary: summaryText,
    sentimentBreakdown: breakdown,
    topics: topics.map((t) => ({
      topic: t.topic,
      count: t.count,
      negativeCount: t.negativeCount,
      positiveCount: t.positiveCount,
      neutralCount: t.neutralCount,
    })),
    complaints: topComplaints,
    positiveExperiences,
    customerNeeds,
    recommendations,
    keyFindings: [
      {
        title: "Primary Sentiment Driver",
        detail: `The majority of feedback in this range was driven by ${topics[0]?.topic ?? "general product usage"}.`,
      },
    ],
    supportingFeedbackIds: validSupportingIds,
    analysisMode,
    isSeed: false,
  });

  return serializeReport(createdReport);
}
