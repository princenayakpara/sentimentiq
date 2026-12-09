import { NextRequest } from "next/server";
import { z } from "zod";
import { LIMITS } from "@/lib/constants";
import {
  assertCsvByteSize,
  assertCsvRowCount,
  commitImportRows,
  estimateCommitRecordsCsvBytes,
} from "@/lib/services/import";
import { SOURCES } from "@/types";
import { handleApiError, jsonOk, HttpError, readTextBody } from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

const commitRecordSchema = z.object({
  text: z.string().trim().min(3).max(LIMITS.feedbackTextMax),
  source: z.enum(SOURCES).default("other"),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  submittedAt: z.string().or(z.date()),
  dedupeKey: z.string().min(1).optional(),
});

const commitSchema = z.object({
  batchId: z.string().trim().max(100).optional(),
  records: z.array(commitRecordSchema),
});

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "import:commit", 20, 60_000);
    if (rateLimitError) return rateLimitError;

    const rawText = await readTextBody(request, LIMITS.csvBytesMax + 512 * 1024);
    const rawBytes = Buffer.byteLength(rawText, "utf8");
    // Allow reasonable JSON key/dedupeKey wrapper overhead around a <= 2MB CSV, while
    // rejecting oversized payloads before JSON.parse.
    if (rawBytes > LIMITS.csvBytesMax + 512 * 1024) {
      assertCsvByteSize(rawBytes);
    }

    if (!rawText.trim()) {
      throw new HttpError(400, "The request body is empty.", "EMPTY_BODY");
    }

    let rawBody: unknown;
    try {
      rawBody = JSON.parse(rawText);
    } catch {
      throw new HttpError(400, "The request body is not valid JSON.", "INVALID_JSON");
    }

    const parsed = commitSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new HttpError(400, "Invalid import commit payload.", "VALIDATION_ERROR");
    }

    // Enforce identical row-count and byte-size limits as POST /api/import/validate
    assertCsvRowCount(parsed.data.records.length);

    const normalizedRecords = parsed.data.records.map((r) => ({
      ...r,
      rating: r.rating ?? null,
    }));

    assertCsvByteSize(estimateCommitRecordsCsvBytes(normalizedRecords));

    const result = await commitImportRows(
      normalizedRecords,
      parsed.data.batchId,
    );

    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
