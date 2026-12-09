import type { Types } from "mongoose";
import type { FeedbackLean } from "@/lib/models/feedback";
import type { ReportLean } from "@/lib/models/report";
import type { SettingsLean } from "@/lib/models/settings";
import type {
  FeedbackDTO,
  ReportDTO,
  SettingsDTO,
  SupportingFeedback,
} from "@/types";
import type { FeedbackDocument } from "@/lib/models/feedback";
import type { ReportDocument } from "@/lib/models/report";
import type { SettingsDocument } from "@/lib/models/settings";

type FeedbackLike =
  | FeedbackLean
  | (FeedbackDocument & { _id: Types.ObjectId });

type ReportLike = ReportLean | (ReportDocument & { _id: Types.ObjectId });

type SettingsLike =
  | SettingsLean
  | (SettingsDocument & { _id: Types.ObjectId });

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function serializeFeedback(document: FeedbackLike): FeedbackDTO {
  return {
    id: document._id.toString(),
    text: document.text,
    source: document.source,
    rating: document.rating ?? null,
    submittedAt: iso(document.submittedAt) ?? new Date().toISOString(),
    sentiment: document.sentiment ?? null,
    confidence: document.confidence ?? null,
    topics: document.topics ?? [],
    keyPhrases: document.keyPhrases ?? [],
    complaints: document.complaints ?? [],
    positiveObservations: document.positiveObservations ?? [],
    analysisStatus: document.analysisStatus,
    analysisError: document.analysisError ?? null,
    needsReview: Boolean(document.needsReview),
    analyzedAt: iso(document.analyzedAt),
    analysisMode: document.analysisMode ?? null,
    isSeed: Boolean(document.isSeed),
    importBatchId: document.importBatchId ?? null,
    createdAt: iso(document.createdAt) ?? new Date().toISOString(),
    updatedAt: iso(document.updatedAt) ?? new Date().toISOString(),
  };
}

export function serializeReport(document: ReportLike): ReportDTO {
  return {
    id: document._id.toString(),
    title: document.title,
    type: document.type,
    dateRange: {
      from: iso(document.dateRange?.from) ?? new Date().toISOString(),
      to: iso(document.dateRange?.to) ?? new Date().toISOString(),
    },
    summary: document.summary,
    sentimentBreakdown: {
      positive: document.sentimentBreakdown?.positive ?? 0,
      negative: document.sentimentBreakdown?.negative ?? 0,
      neutral: document.sentimentBreakdown?.neutral ?? 0,
    },
    topics: (document.topics ?? []).map((topic) => ({
      topic: topic.topic,
      count: topic.count,
      negativeCount: topic.negativeCount,
      positiveCount: topic.positiveCount,
      neutralCount: topic.neutralCount,
    })),
    complaints: document.complaints ?? [],
    positiveExperiences: document.positiveExperiences ?? [],
    customerNeeds: document.customerNeeds ?? [],
    recommendations: document.recommendations ?? [],
    keyFindings: (document.keyFindings ?? []).map((finding) => ({
      title: finding.title,
      detail: finding.detail,
    })),
    supportingFeedbackIds: (document.supportingFeedbackIds ?? []).map((id) =>
      typeof id === "string" ? id : id.toString(),
    ),
    analysisMode: document.analysisMode,
    isSeed: Boolean(document.isSeed),
    createdAt: iso(document.createdAt) ?? new Date().toISOString(),
    updatedAt: iso(document.updatedAt) ?? new Date().toISOString(),
  };
}

export function serializeSettings(document: SettingsLike): SettingsDTO {
  return {
    workspaceName: document.workspaceName,
    defaultSource: document.defaultSource,
    defaultDateRangeDays: document.defaultDateRangeDays,
    autoAnalyze: document.autoAnalyze,
    confidenceThreshold: document.confidenceThreshold,
    analysisBatchSize: document.analysisBatchSize,
    notifyOnFailures: document.notifyOnFailures,
    updatedAt: iso(document.updatedAt) ?? new Date().toISOString(),
  };
}

export function serializeSupportingFeedback(
  document: Pick<
    FeedbackLean,
    "_id" | "text" | "source" | "submittedAt" | "sentiment" | "rating" | "isSeed"
  >,
): SupportingFeedback {
  return {
    id: document._id.toString(),
    text: document.text,
    source: document.source,
    submittedAt: iso(document.submittedAt) ?? new Date().toISOString(),
    sentiment: document.sentiment ?? null,
    rating: document.rating ?? null,
    isSeed: Boolean(document.isSeed),
  };
}
