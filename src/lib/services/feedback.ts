import { connectToDatabase } from "@/lib/db/mongoose";
import { FeedbackModel } from "@/lib/models/feedback";
import { createDedupeKey } from "@/lib/services/dedupe";
import { serializeFeedback } from "@/lib/serializers";
import { HttpError } from "@/lib/api/errors";
import type { FeedbackDTO, FeedbackSource } from "@/types";

export interface FeedbackUpdateInput {
  text?: string;
  source?: FeedbackSource;
  rating?: number | null;
  submittedAt?: Date;
}

export async function updateFeedbackById(
  id: string,
  updates: FeedbackUpdateInput,
): Promise<FeedbackDTO> {
  await connectToDatabase();

  const existing = await FeedbackModel.findById(id);
  if (!existing) {
    throw new HttpError(404, "Feedback record not found.", "NOT_FOUND");
  }

  const textChanged = updates.text !== undefined && updates.text !== existing.text;
  const sourceChanged = updates.source !== undefined && updates.source !== existing.source;
  const dateChanged =
    updates.submittedAt !== undefined &&
    updates.submittedAt.getTime() !== new Date(existing.submittedAt).getTime();
  const ratingChanged =
    updates.rating !== undefined && updates.rating !== existing.rating;

  if (!textChanged && !sourceChanged && !dateChanged && !ratingChanged) {
    return serializeFeedback(existing);
  }

  const setPayload: Record<string, unknown> = {};
  if (textChanged && updates.text !== undefined) setPayload.text = updates.text;
  if (sourceChanged && updates.source !== undefined) setPayload.source = updates.source;
  if (dateChanged && updates.submittedAt !== undefined) {
    setPayload.submittedAt = updates.submittedAt;
  }
  if (ratingChanged) setPayload.rating = updates.rating ?? null;

  const affectsDedupe = textChanged || sourceChanged || dateChanged;
  if (affectsDedupe && !existing.isSeed) {
    const nextText = updates.text ?? existing.text;
    const nextSource = updates.source ?? existing.source;
    const nextSubmittedAt = updates.submittedAt ?? existing.submittedAt;

    const nextDedupeKey = createDedupeKey({
      text: nextText,
      source: nextSource,
      submittedAt: nextSubmittedAt,
    });

    if (nextDedupeKey !== existing.dedupeKey) {
      const conflict = await FeedbackModel.findOne({
        dedupeKey: nextDedupeKey,
        _id: { $ne: existing._id },
      })
        .select("_id")
        .lean();

      if (conflict) {
        throw new HttpError(
          409,
          "Duplicate feedback detected. Another record with identical text, channel, and date already exists.",
          "DUPLICATE_FEEDBACK",
        );
      }

      setPayload.dedupeKey = nextDedupeKey;
    }
  }

  const updated = await FeedbackModel.findByIdAndUpdate(
    existing._id,
    { $set: setPayload },
    { returnDocument: "after", runValidators: true },
  );

  if (!updated) {
    throw new HttpError(404, "Feedback record not found.", "NOT_FOUND");
  }

  return serializeFeedback(updated);
}
