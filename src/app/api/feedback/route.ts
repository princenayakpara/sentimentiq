import { NextRequest } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "@/lib/models/feedback";
import { serializeFeedback } from "@/lib/serializers";
import { createDedupeKey } from "@/lib/services/dedupe";
import { getEffectiveSettings } from "@/lib/services/settings";
import { analyzeFeedbackById } from "@/lib/ai/analyze";
import {
  feedbackQuerySchema,
  createFeedbackSchema,
} from "@/lib/validation/feedback";
import {
  handleApiError,
  jsonOk,
  readJsonBody,
  getQueryObject,
  HttpError,
} from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { parseDateInput } from "@/lib/date";
import type { FeedbackListResponse } from "@/types";
import { requireAdmin } from "@/lib/auth/guard";

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "feedback:list", 120, 60_000);
    if (rateLimitError) return rateLimitError;

    await connectToDatabase();

    const queryParams = getQueryObject(request);
    const parsedQuery = feedbackQuerySchema.parse(queryParams);

    const {
      page,
      limit,
      search,
      sentiment,
      source,
      status,
      rating,
      from,
      to,
      sort,
      origin,
    } = parsedQuery;

    // Build Mongoose filter
    const filter: Record<string, unknown> = {};

    if (sentiment) filter.sentiment = sentiment;
    if (source) filter.source = source;
    if (status) filter.analysisStatus = status;
    if (rating !== undefined) filter.rating = rating;

    if (origin === "seed") filter.isSeed = true;
    else if (origin === "real") filter.isSeed = false;

    // Date range filter
    if (from || to) {
      const dateFilter: Record<string, Date> = {};
      if (from) {
        const fromDate = parseDateInput(from, "start");
        if (fromDate) dateFilter.$gte = fromDate;
      }
      if (to) {
        const toDate = parseDateInput(to, "end");
        if (toDate) dateFilter.$lte = toDate;
      }
      if (Object.keys(dateFilter).length > 0) {
        filter.submittedAt = dateFilter;
      }
    }

    // Search filter across text and topics
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { text: { $regex: escaped, $options: "i" } },
        { topics: { $regex: escaped, $options: "i" } },
      ];
    }

    // Sort mapping
    const sortMapping: Record<string, Record<string, 1 | -1>> = {
      newest: { submittedAt: -1, _id: -1 },
      oldest: { submittedAt: 1, _id: 1 },
      rating_desc: { rating: -1, submittedAt: -1 },
      rating_asc: { rating: 1, submittedAt: -1 },
      confidence_desc: { confidence: -1, submittedAt: -1 },
      confidence_asc: { confidence: 1, submittedAt: -1 },
    };

    const sortOption = sortMapping[sort] ?? sortMapping.newest;
    const skip = (page - 1) * limit;

    // Run parallel count, items, and status summary queries
    const [total, items, pendingCount, failedCount] = await Promise.all([
      FeedbackModel.countDocuments(filter),
      FeedbackModel.find(filter)
        .sort(sortOption)
        .skip(skip)
        .limit(limit)
        .lean<FeedbackLean[]>(),
      FeedbackModel.countDocuments({ ...filter, analysisStatus: "pending" }),
      FeedbackModel.countDocuments({ ...filter, analysisStatus: "failed" }),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    const response: FeedbackListResponse = {
      items: items.map(serializeFeedback),
      pagination: {
        page,
        limit,
        total,
        pages: totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      summary: {
        total,
        pending: pendingCount,
        failed: failedCount,
      },
    };

    return jsonOk(response);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "feedback:create", 60, 60_000);
    if (rateLimitError) return rateLimitError;

    await connectToDatabase();

    const body = await readJsonBody(request);
    const parsed = createFeedbackSchema.parse(body);

    const submittedAt = parsed.submittedAt ?? new Date();
    const dedupeKey = createDedupeKey({
      text: parsed.text,
      source: parsed.source,
      submittedAt,
    });

    // Check for duplicate record
    const existing = await FeedbackModel.findOne({ dedupeKey });
    if (existing) {
      throw new HttpError(
        409,
        "Duplicate feedback detected. An identical feedback item from this source has already been recorded.",
        "DUPLICATE_FEEDBACK"
      );
    }

    const createdDoc = await FeedbackModel.create({
      text: parsed.text,
      source: parsed.source,
      rating: parsed.rating ?? null,
      submittedAt,
      analysisStatus: "pending",
      analysisMode: null,
      sentiment: null,
      confidence: null,
      needsReview: false,
      topics: [],
      keyPhrases: [],
      complaints: [],
      positiveObservations: [],
      isSeed: false,
      dedupeKey,
    });

    const settings = await getEffectiveSettings();
    if (settings.autoAnalyze) {
      try {
        const analyzed = await analyzeFeedbackById(createdDoc._id.toString());
        return jsonOk(analyzed, 201);
      } catch (analysisError) {
        console.warn(
          "[feedback:create] Auto-analysis failed:",
          analysisError instanceof Error ? analysisError.name : "UnknownError",
        );
        const latest = await FeedbackModel.findById(createdDoc._id);
        if (latest) {
          return jsonOk(serializeFeedback(latest), 201);
        }
      }
    }

    const serialized = serializeFeedback(createdDoc);
    return jsonOk(serialized, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
