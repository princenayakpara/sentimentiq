import { NextRequest } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db/mongoose";
import { FeedbackModel } from "@/lib/models/feedback";
import { objectIdSchema } from "@/lib/validation/common";
import {
  handleApiError,
  jsonOk,
  readJsonBody,
  HttpError,
} from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

const bulkFeedbackSchema = z.object({
  action: z.enum(["delete", "reset_status"]),
  ids: z.array(objectIdSchema).min(1, "Select at least one feedback record.").max(100),
});

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "feedback:bulk", 30, 60_000);
    if (rateLimitError) return rateLimitError;

    await connectToDatabase();
    const body = await readJsonBody(request);
    const { action, ids } = bulkFeedbackSchema.parse(body);

    if (action === "delete") {
      const result = await FeedbackModel.deleteMany({ _id: { $in: ids } });
      return jsonOk({
        action: "delete",
        deletedCount: result.deletedCount,
        ids,
      });
    }

    if (action === "reset_status") {
      const result = await FeedbackModel.updateMany(
        { _id: { $in: ids } },
        {
          $set: {
            analysisStatus: "pending",
            analysisError: null,
            sentiment: null,
            confidence: null,
            topics: [],
            keyPhrases: [],
            complaints: [],
            positiveObservations: [],
            analyzedAt: null,
          },
        }
      );
      return jsonOk({
        action: "reset_status",
        modifiedCount: result.modifiedCount,
        ids,
      });
    }

    throw new HttpError(400, "Unsupported bulk action.", "INVALID_ACTION");
  } catch (error) {
    return handleApiError(error);
  }
}
