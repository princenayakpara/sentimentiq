import { NextRequest } from "next/server";
import { runDatabaseSeed } from "@/lib/services/seed";
import { handleApiError, jsonOk } from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "settings:seed", 5, 60_000);
    if (rateLimitError) return rateLimitError;

    const result = await runDatabaseSeed();

    return jsonOk({
      success: true,
      message: `Database seed completed: ${result.insertedCount} inserted, ${result.existingCount} already present.`,
      ...result,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
