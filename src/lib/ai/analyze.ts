import { FeedbackModel, type FeedbackLean } from "@/lib/models/feedback";
import { connectToDatabase } from "@/lib/db/mongoose";
import { HttpError } from "@/lib/api/errors";
import {
  classifyAIError,
  getAIConfig,
} from "@/lib/ai/config";
import { executeStructuredAI } from "@/lib/ai/provider";
import { analysisAISchema } from "@/lib/ai/schemas";
import { ANALYSIS_SYSTEM_PROMPT, buildAnalysisPrompt } from "@/lib/ai/prompts";
import { demoAnalyzeFeedback } from "@/lib/ai/demo";
import { serializeFeedback } from "@/lib/serializers";
import { getEffectiveSettings } from "@/lib/services/settings";
import { LIMITS } from "@/lib/constants";
import { clamp, sleep } from "@/lib/utils";
import type { FeedbackDTO, Sentiment } from "@/types";

function uniqueStrings(values: string[], max: number, maxLength: number): string[] {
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

async function runModelAnalysis(feedback: FeedbackLean) {
  const { data } = await executeStructuredAI({
    operation: "analyze",
    systemPrompt: ANALYSIS_SYSTEM_PROMPT,
    userPrompt: buildAnalysisPrompt({
      text: feedback.text,
      source: feedback.source,
      rating: feedback.rating,
      submittedAt: feedback.submittedAt,
    }),
    schemaName: "feedback_analysis",
    schema: analysisAISchema,
    maxCompletionTokens: 900,
  });

  return {
    ...data,
    analysisMode: "ai" as const,
  };
}

export async function analyzeFeedbackContent(feedback: FeedbackLean): Promise<{
  sentiment: "positive" | "negative" | "neutral";
  confidence: number;
  topics: string[];
  keyPhrases: string[];
  complaints: string[];
  positiveObservations: string[];
  analysisMode: "ai" | "demo";
}> {
  const config = getAIConfig();

  if (!config.configured) {
    const demo = demoAnalyzeFeedback({ text: feedback.text, rating: feedback.rating });
    return { ...demo, analysisMode: "demo" };
  }

  const result = await runModelAnalysis(feedback);
  return {
    sentiment: result.sentiment,
    confidence: Number(clamp(result.confidence, 0, 1).toFixed(2)),
    topics: uniqueStrings(result.topics, 6, 80),
    keyPhrases: uniqueStrings(result.keyPhrases, 8, 160),
    complaints: uniqueStrings(result.complaints, 6, 500),
    positiveObservations: uniqueStrings(result.positiveObservations, 6, 500),
    analysisMode: "ai",
  };
}

export function applyConfidenceThreshold(
  sentiment: Sentiment,
  confidence: number,
  confidenceThreshold: number,
): { sentiment: Sentiment; needsReview: boolean } {
  const belowThreshold = confidence < confidenceThreshold;
  return {
    sentiment: belowThreshold ? "neutral" : sentiment,
    needsReview: belowThreshold,
  };
}

export async function analyzeFeedbackById(id: string): Promise<FeedbackDTO> {
  await connectToDatabase();
  const feedback = await FeedbackModel.findById(id).lean<FeedbackLean | null>();

  if (!feedback) {
    throw new HttpError(404, "Feedback not found.", "FEEDBACK_NOT_FOUND");
  }

  if (
    feedback.analysisStatus === "processing" &&
    Date.now() - new Date(feedback.updatedAt).getTime() < 90_000
  ) {
    throw new HttpError(
      409,
      "This feedback is already being analyzed. Wait a moment and refresh.",
      "ANALYSIS_IN_PROGRESS",
    );
  }

  const settings = await getEffectiveSettings();

  await FeedbackModel.findByIdAndUpdate(id, {
    $set: { analysisStatus: "processing", analysisError: null },
  });

  try {
    const analysis = await analyzeFeedbackContent(feedback);
    const thresholded = applyConfidenceThreshold(
      analysis.sentiment,
      analysis.confidence,
      settings.confidenceThreshold,
    );

    const updated = await FeedbackModel.findByIdAndUpdate(
      id,
      {
        $set: {
          sentiment: thresholded.sentiment,
          confidence: analysis.confidence,
          needsReview: thresholded.needsReview,
          topics: analysis.topics,
          keyPhrases: analysis.keyPhrases,
          complaints: analysis.complaints,
          positiveObservations: analysis.positiveObservations,
          analysisStatus: "completed",
          analysisError: null,
          analyzedAt: new Date(),
          analysisMode: analysis.analysisMode,
        },
      },
      { returnDocument: "after", lean: true },
    ).lean<FeedbackLean | null>();

    if (!updated) {
      throw new HttpError(404, "Feedback not found after analysis.", "FEEDBACK_NOT_FOUND");
    }

    return serializeFeedback(updated);
  } catch (error) {
    const classified = classifyAIError(error, "analyze");
    const message = classified.message;
    console.error("[ai] Analysis failed:", classified.code, message);

    await FeedbackModel.findByIdAndUpdate(id, {
      $set: {
        sentiment: null,
        confidence: null,
        needsReview: false,
        topics: [],
        keyPhrases: [],
        complaints: [],
        positiveObservations: [],
        analysisStatus: "failed",
        analysisError: message.slice(0, 1000),
        analyzedAt: null,
        analysisMode: null,
      },
    });

    throw new HttpError(classified.httpStatus, message, classified.code);
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  handler: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await handler(items[index]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}

export interface BulkAnalysisResult {
  analyzed: number;
  failed: number;
  results: Array<{
    id: string;
    status: "completed" | "failed";
    error?: string;
  }>;
}

export async function analyzeFeedbackBatch(options: {
  ids?: string[];
  status?: "pending" | "failed" | "all";
  limit?: number;
}): Promise<BulkAnalysisResult> {
  await connectToDatabase();
  const settings = await getEffectiveSettings();
  const effectiveLimit = Math.max(
    1,
    Math.min(
      options.limit ?? settings.analysisBatchSize,
      settings.analysisBatchSize,
      LIMITS.bulkAnalyzeMax,
    ),
  );

  let feedbackIds = options.ids ?? [];
  if (feedbackIds.length === 0) {
    const statusFilter =
      options.status === "all"
        ? { $in: ["pending", "failed"] as const }
        : (options.status ?? "pending");
    const docs = await FeedbackModel.find({ analysisStatus: statusFilter })
      .sort({ submittedAt: -1 })
      .limit(effectiveLimit)
      .select("_id")
      .lean<Array<{ _id: unknown }>>();
    feedbackIds = docs.map((doc) => String(doc._id));
  }

  feedbackIds = [...new Set(feedbackIds)].slice(0, effectiveLimit);
  const config = getAIConfig();

  const results = await mapWithConcurrency(feedbackIds, config.configured ? 3 : 6, async (id) => {
    try {
      await analyzeFeedbackById(id);
      return { id, status: "completed" as const };
    } catch (error) {
      return {
        id,
        status: "failed" as const,
        error: error instanceof Error ? error.message : "Analysis failed.",
      };
    } finally {
      if (config.configured) await sleep(120);
    }
  });

  return {
    analyzed: results.filter((result) => result.status === "completed").length,
    failed: results.filter((result) => result.status === "failed").length,
    results,
  };
}
