import { NextRequest } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "@/lib/models/feedback";
import { generateBusinessInsights } from "@/lib/ai/insights";
import { resolvePresetRange, parseDateInput, endOfDayUtc } from "@/lib/date";
import { handleApiError, jsonOk, HttpError, readJsonBody } from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";
import { LIMITS } from "@/lib/constants";
import { dateOnlySchema } from "@/lib/validation/common";

const generateInsightsSchema = z.object({
  range: z.enum(["7d", "30d", "90d", "365d", "all", "custom"]).default("30d"),
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
  focus: z.string().max(300).optional(),
});

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "insights:generate", 15, 60_000);
    if (rateLimitError) return rateLimitError;

    const rawBody = await readJsonBody(request);
    const parsed = generateInsightsSchema.safeParse(rawBody);

    if (!parsed.success) {
      throw new HttpError(400, "Invalid insight generation request payload.", "VALIDATION_ERROR");
    }

    let from: Date;
    let to: Date;

    if (parsed.data.range === "all") {
      from = new Date(0);
      to = endOfDayUtc(new Date());
    } else if (parsed.data.range === "custom") {
      const parsedFrom = parseDateInput(parsed.data.from, "start");
      const parsedTo = parseDateInput(parsed.data.to, "end");
      if (!parsedFrom || !parsedTo) {
        throw new HttpError(400, "Invalid custom date range parameters.", "INVALID_DATE");
      }
      from = parsedFrom;
      to = parsedTo;
    } else {
      const resolved = resolvePresetRange(parsed.data.range);
      from = resolved.from;
      to = resolved.to;
    }

    await connectToDatabase();

    const query: Record<string, unknown> = {
      submittedAt: { $gte: from, $lte: to },
    };

    const feedback = await FeedbackModel.find(query)
      .sort({ submittedAt: -1 })
      .limit(LIMITS.insightFeedbackMax)
      .lean<FeedbackLean[]>();

    if (feedback.length === 0) {
      throw new HttpError(
        404,
        "No feedback records found in the selected date range. Import or seed feedback first.",
        "NO_FEEDBACK",
      );
    }

    const report = await generateBusinessInsights({
      feedback,
      from,
      to,
      focus: parsed.data.focus,
    });

    return jsonOk({ report }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
