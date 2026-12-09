import { NextRequest } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";
import { FeedbackModel } from "@/lib/models/feedback";
import { serializeFeedback } from "@/lib/serializers";
import { updateFeedbackById } from "@/lib/services/feedback";
import { objectIdSchema } from "@/lib/validation/common";
import { updateFeedbackSchema } from "@/lib/validation/feedback";
import {
  handleApiError,
  jsonOk,
  readJsonBody,
  HttpError,
} from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  request: NextRequest,
  context: RouteParams
) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "feedback:get", 120, 60_000);
    if (rateLimitError) return rateLimitError;

    const { id: rawId } = await context.params;
    const id = objectIdSchema.parse(rawId);

    await connectToDatabase();
    const doc = await FeedbackModel.findById(id);

    if (!doc) {
      throw new HttpError(404, "Feedback record not found.", "NOT_FOUND");
    }

    return jsonOk(serializeFeedback(doc));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteParams
) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "feedback:patch", 60, 60_000);
    if (rateLimitError) return rateLimitError;

    const { id: rawId } = await context.params;
    const id = objectIdSchema.parse(rawId);

    await connectToDatabase();
    const body = await readJsonBody(request);
    const updates = updateFeedbackSchema.parse(body);

    const updated = await updateFeedbackById(id, updates);
    return jsonOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteParams
) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "feedback:delete", 60, 60_000);
    if (rateLimitError) return rateLimitError;

    const { id: rawId } = await context.params;
    const id = objectIdSchema.parse(rawId);

    await connectToDatabase();
    const deleted = await FeedbackModel.findByIdAndDelete(id);

    if (!deleted) {
      throw new HttpError(404, "Feedback record not found.", "NOT_FOUND");
    }

    return jsonOk({ success: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
