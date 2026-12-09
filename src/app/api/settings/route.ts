import { NextRequest } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db/mongoose";
import { SettingsModel, DEFAULT_SETTINGS, type SettingsLean } from "@/lib/models/settings";
import { serializeSettings } from "@/lib/serializers";
import { SOURCES } from "@/types";
import { handleApiError, jsonOk, HttpError, readJsonBody } from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

const updateSettingsSchema = z.object({
  workspaceName: z.string().trim().min(1).max(80).optional(),
  defaultSource: z.enum(SOURCES).optional(),
  defaultDateRangeDays: z.number().int().min(7).max(365).optional(),
  autoAnalyze: z.boolean().optional(),
  confidenceThreshold: z.number().min(0).max(1).optional(),
  analysisBatchSize: z.number().int().min(1).max(10).optional(),
  notifyOnFailures: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "settings:get", 60, 60_000);
    if (rateLimitError) return rateLimitError;

    await connectToDatabase();

    let settings = await SettingsModel.findOne({ key: "default" }).lean<SettingsLean>();
    if (!settings) {
      const created = await SettingsModel.create({
        ...DEFAULT_SETTINGS,
      });
      settings = created.toObject() as SettingsLean;
    }

    return jsonOk({ settings: serializeSettings(settings) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "settings:update", 30, 60_000);
    if (rateLimitError) return rateLimitError;

    const rawBody = await readJsonBody(request);
    const parsed = updateSettingsSchema.safeParse(rawBody);

    if (!parsed.success) {
      throw new HttpError(400, "Invalid settings payload.", "VALIDATION_ERROR");
    }

    await connectToDatabase();

    const updated = await SettingsModel.findOneAndUpdate(
      { key: "default" },
      { $set: parsed.data },
      { returnDocument: "after", upsert: true, runValidators: true },
    ).lean<SettingsLean>();

    if (!updated) {
      throw new HttpError(500, "Failed to save settings.", "DATABASE_ERROR");
    }

    return jsonOk({ settings: serializeSettings(updated), message: "Settings updated successfully." });
  } catch (error) {
    return handleApiError(error);
  }
}
