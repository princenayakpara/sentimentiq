import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "@/lib/models/feedback";
import { buildFeedbackFilter } from "@/lib/services/feedback-range";
import { parseDateInput } from "@/lib/date";
import { toSafeCsv } from "@/lib/csv";
import { handleApiError } from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";
import { feedbackQuerySchema } from "@/lib/validation/feedback";
import { getQueryObject } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "feedback:export", 20, 60_000);
    if (rateLimitError) return rateLimitError;

    await connectToDatabase();

    const parsedQuery = feedbackQuerySchema.parse(getQueryObject(request));
    const { from: fromStr, to: toStr, source, sentiment, status, search } = parsedQuery;

    const from = parseDateInput(fromStr, "start") ?? undefined;
    const to = parseDateInput(toStr, "end") ?? undefined;

    const filter = buildFeedbackFilter({
      from,
      to,
      source,
      sentiment,
      status,
      search,
    });

    const items = await FeedbackModel.find(filter)
      .sort({ submittedAt: -1 })
      .limit(5000)
      .lean<FeedbackLean[]>();

    const rows = items.map((item) => ({
      ID: item._id.toString(),
      "Submitted At": item.submittedAt
        ? new Date(item.submittedAt).toISOString().slice(0, 10)
        : "",
      Source: item.source,
      Rating: item.rating ?? "",
      Sentiment: item.sentiment ?? "unclassified",
      Confidence:
        item.confidence !== null && item.confidence !== undefined
          ? (item.confidence * 100).toFixed(0) + "%"
          : "",
      Status: item.analysisStatus,
      Topics: (item.topics || []).join("; "),
      Complaints: (item.complaints || []).join("; "),
      "Positive Observations": (item.positiveObservations || []).join("; "),
      "Feedback Text": item.text,
      "Is Seed Data": item.isSeed ? "true" : "false",
    }));

    const csvString = toSafeCsv(rows);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `sentimentiq-feedback-${dateStamp}.csv`;

    return new NextResponse(csvString, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
