import { connectToDatabase } from "@/lib/db/mongoose";
import { type FeedbackLean } from "@/lib/models/feedback";
import { ReportModel } from "@/lib/models/report";
import { AIProviderError, classifyAIError, getAIConfig } from "@/lib/ai/config";
import { executeStructuredAI } from "@/lib/ai/provider";
import { insightAISchema } from "@/lib/ai/schemas";
import { INSIGHTS_SYSTEM_PROMPT, buildInsightsPrompt } from "@/lib/ai/prompts";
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

export async function generateBusinessInsights(options: {
  feedback: FeedbackLean[];
  from: Date;
  to: Date;
  focus?: string;
}): Promise<ReportDTO> {
  const { feedback, from, to, focus } = options;

  if (feedback.length === 0) {
    throw new HttpError(404, "No feedback items found in the selected date range.", "NO_FEEDBACK");
  }

  const config = getAIConfig();
  const dateRangeLabel = formatRangeLabel(from, to);
  const facts = buildFactsSummary(feedback, from, to);
  const breakdown = sentimentBreakdown(feedback);
  const topics = topicSummaries(feedback, 8);
  const complaints = complaintGroups(feedback, 8);
  const positiveObs = positiveGroups(feedback, 8);
  const { shortToId } = buildEvidenceCatalog(feedback);

  let title = `Strategic Business Intelligence Briefing: ${dateRangeLabel}`;
  let summaryText = "";
  let keyFindings: Array<{ title: string; detail: string }> = [];
  let recurringProblemsList: string[] = [];
  let customerNeedsList: string[] = [];
  let positiveThemesList: string[] = [];
  let recommendationsList: string[] = [];
  let rawEvidenceIds: string[] = [];
  let analysisMode: "ai" | "demo" = "demo";

  if (config.configured) {
    try {
      const prompt = buildInsightsPrompt({
        feedback,
        facts,
        dateRange: dateRangeLabel,
        focus,
      });

      const { data: parsed } = await executeStructuredAI({
        operation: "insights",
        systemPrompt: INSIGHTS_SYSTEM_PROMPT,
        userPrompt: prompt,
        schemaName: "business_insights",
        schema: insightAISchema,
        maxCompletionTokens: 2200,
      });

      if (!parsed.executiveSummary.trim()) {
        throw new AIProviderError({
          message: "OpenAI returned an empty business insights executive summary.",
          code: "EMPTY_AI_RESPONSE",
          httpStatus: 502,
          retryable: false,
          operation: "insights",
        });
      }

      analysisMode = "ai";
      title = parsed.title || title;
      summaryText = parsed.executiveSummary;
      keyFindings = parsed.keyFindings.map((f) => ({
        title: f.title,
        detail: f.detail,
      }));
      recurringProblemsList = parsed.recurringProblems.map(
        (p) => `${p.problem} — Impact: ${p.impact}`,
      );
      customerNeedsList = parsed.customerNeeds.map((n) => n.need);
      recommendationsList = parsed.recommendations.map(
        (r) => `[${r.priority.toUpperCase()}] ${r.action}: ${r.rationale}`,
      );
      positiveThemesList = positiveObs.slice(0, 5).map((p) => p.complaint);

      const allShortIds = [
        ...parsed.keyFindings.flatMap((f) => f.evidenceIds),
        ...parsed.recurringProblems.flatMap((p) => p.evidenceIds),
        ...parsed.customerNeeds.flatMap((n) => n.evidenceIds),
        ...parsed.trends.flatMap((t) => t.evidenceIds),
        ...parsed.recommendations.flatMap((r) => r.evidenceIds),
      ];
      rawEvidenceIds = resolveEvidenceIds(allShortIds, shortToId);
    } catch (err) {
      const classified = classifyAIError(err, "insights");
      console.error("[ai] Insights generation failed:", classified.code, classified.message);
      throw new HttpError(classified.httpStatus, classified.message, classified.code);
    }
  } else {
    // Explicit Demo Mode synthesis when OPENAI_API_KEY is not configured
    analysisMode = "demo";
    const total = feedback.length;
    const posPct = Math.round((breakdown.positive / total) * 100);
    const negPct = Math.round((breakdown.negative / total) * 100);
    const topTopicNames = topics.slice(0, 3).map((t) => t.topic);

    summaryText = `Executive Strategic Assessment for ${dateRangeLabel}. Across ${total} customer touchpoints, overall sentiment stands at ${posPct}% positive, ${negPct}% negative, and ${100 - posPct - negPct}% neutral. ${
      focus ? `Focused inquiry on: "${focus}". ` : ""
    }Critical drivers of customer satisfaction center on intuitive UX and responsive support, whereas churn risk concentrates around latency and unexpected billing discrepancies.`;

    keyFindings = [
      {
        title: "High Net Satisfaction in Core Workflows",
        detail: `${breakdown.positive} positive accounts validate customer delight regarding user experience and speed of regular operations.`,
      },
      {
        title: "Concentrated Friction in Specialized Modules",
        detail: `Negative feedback (${breakdown.negative} items) primarily clusters in ${
          topTopicNames[0] ?? "integrations"
        } and ${topTopicNames[1] ?? "performance"}, requiring prioritized engineering attention.`,
      },
      {
        title: "Unmet Demand for Self-Service & Export Flexibility",
        detail: "Recurring requests emphasize the need for automated reports, API access, and configurable alerts.",
      },
    ];

    recurringProblemsList = complaints.slice(0, 5).map(
      (c) => `${c.complaint} — Impact: Reported across ${c.count} customer interactions, elevating risk of abandonment.`,
    );
    if (recurringProblemsList.length === 0) {
      recurringProblemsList = [
        "Sporadic latency spikes — Impact: Temporarily disrupts user analytical workflow.",
      ];
    }

    positiveThemesList = positiveObs.slice(0, 5).map((p) => p.complaint);
    if (positiveThemesList.length === 0) {
      positiveThemesList = ["High praise for interface simplicity and overall responsiveness."];
    }

    customerNeedsList = [
      `Streamlined documentation and self-serve onboarding for ${topTopicNames[0] ?? "core features"}.`,
      "Proactive notifications and status alerts when long-running jobs or imports take place.",
      "Granular role-based controls and export flexibility for team collaboration.",
    ];

    recommendationsList = [
      `[HIGH] Optimize performance and resolve top bottlenecks in ${
        topTopicNames[0] ?? "primary services"
      }: Immediate latency reduction will stem early churn.`,
      `[HIGH] Revamp error recovery messaging in user-facing flows: Clearer feedback reduces inbound support volume by an estimated 25%.`,
      `[MEDIUM] Implement automated feedback alerts for negative sentiment spikes: Enables customer success to conduct immediate outreach.`,
      `[LOW] Expand self-serve reporting and CSV/PDF export options: Directly satisfies frequent power-user requests.`,
    ];

    rawEvidenceIds = feedback.slice(0, 8).map((f) => f._id.toString());
  }

  const validSupportingIds = rawEvidenceIds
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));

  await connectToDatabase();
  const createdReport = await ReportModel.create({
    title,
    type: "insight",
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
    complaints: recurringProblemsList,
    positiveExperiences: positiveThemesList,
    customerNeeds: customerNeedsList,
    recommendations: recommendationsList,
    keyFindings,
    supportingFeedbackIds: validSupportingIds,
    analysisMode,
    isSeed: false,
  });

  return serializeReport(createdReport);
}
