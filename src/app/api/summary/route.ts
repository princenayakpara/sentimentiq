import { NextRequest } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "@/lib/models/feedback";
import { summaryRequestSchema } from "@/lib/validation/feedback";
import { generateSummaryReport } from "@/lib/ai/summary";
import { parseDateInput } from "@/lib/date";
import {
  handleApiError,
  jsonOk,
  readJsonBody,
  HttpError,
} from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "ai:summary", 20, 60_000);
    if (rateLimitError) return rateLimitError;

    await connectToDatabase();
    const rawBody = await readJsonBody(request);
    const parsed = summaryRequestSchema.parse(rawBody);

    let feedback: FeedbackLean[] = [];
    let fromDate: Date;
    let toDate: Date;

    if (parsed.mode === "ids") {
      feedback = await FeedbackModel.find({ _id: { $in: parsed.ids } })
        .sort({ submittedAt: -1 })
        .lean<FeedbackLean[]>();

      if (feedback.length === 0) {
        throw new HttpError(404, "None of the selected feedback items were found.", "NOT_FOUND");
      }

      const timestamps = feedback.map((f) => new Date(f.submittedAt).getTime());
      fromDate = new Date(Math.min(...timestamps));
      toDate = new Date(Math.max(...timestamps));
    } else {
      const parsedFrom = parseDateInput(parsed.from, "start");
      const parsedTo = parseDateInput(parsed.to, "end");

      if (!parsedFrom || !parsedTo) {
        throw new HttpError(400, "Invalid date range parameters.", "INVALID_DATE");
      }

      fromDate = parsedFrom;
      toDate = parsedTo;

      const filter: Record<string, unknown> = {
        submittedAt: { $gte: fromDate, $lte: toDate },
      };
      if (parsed.source) filter.source = parsed.source;
      if (parsed.sentiment) filter.sentiment = parsed.sentiment;

      feedback = await FeedbackModel.find(filter)
        .sort({ submittedAt: -1 })
        .limit(60)
        .lean<FeedbackLean[]>();

      if (feedback.length === 0) {
        throw new HttpError(
          404,
          "No feedback records found matching this date range and criteria.",
          "NO_FEEDBACK_IN_RANGE"
        );
      }
    }

    const report = await generateSummaryReport({ feedback, from: fromDate, to: toDate });
    return jsonOk(report, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
