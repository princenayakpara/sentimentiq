import { NextRequest } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db/mongoose";
import { analyzeFeedbackById, analyzeFeedbackBatch } from "@/lib/ai/analyze";
import { getEffectiveSettings } from "@/lib/services/settings";
import { LIMITS } from "@/lib/constants";
import { objectIdSchema } from "@/lib/validation/common";
import {
  handleApiError,
  jsonOk,
  readJsonBody,
} from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

const analyzeRequestSchema = z.union([
  z.object({
    id: objectIdSchema,
  }),
  z.object({
    ids: z.array(objectIdSchema).min(1).max(50).optional(),
    status: z.enum(["pending", "failed", "all"]).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  }),
]);

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "ai:analyze", 30, 60_000);
    if (rateLimitError) return rateLimitError;

    await connectToDatabase();
    const rawBody = await readJsonBody(request);
    const body = analyzeRequestSchema.parse(rawBody);

    // Single item analysis (manual Analyze Now always works regardless of autoAnalyze)
    if ("id" in body && typeof body.id === "string") {
      const result = await analyzeFeedbackById(body.id);
      return jsonOk(result);
    }

    // Batch analysis strictly bounded by configured analysisBatchSize
    const settings = await getEffectiveSettings();
    const batchBody = body as {
      ids?: string[];
      status?: "pending" | "failed" | "all";
      limit?: number;
    };

    const effectiveLimit = Math.max(
      1,
      Math.min(
        batchBody.limit ?? settings.analysisBatchSize,
        settings.analysisBatchSize,
        LIMITS.bulkAnalyzeMax,
      ),
    );

    const batchResult = await analyzeFeedbackBatch({
      ids: batchBody.ids,
      status: batchBody.status ?? "pending",
      limit: effectiveLimit,
    });
    return jsonOk(batchResult);
  } catch (error) {
    return handleApiError(error);
  }
}
