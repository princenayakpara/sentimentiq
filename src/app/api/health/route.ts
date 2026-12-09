import { NextRequest, NextResponse } from "next/server";
import { checkDatabaseConnection } from "@/lib/db/mongoose";
import { getAIConfig } from "@/lib/ai/config";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  const rateLimitError = enforceRateLimit(request, "health:read", 60, 60_000);
  if (rateLimitError) return rateLimitError;

  const ai = getAIConfig();
  const dbCheck = await checkDatabaseConnection();

  return NextResponse.json(
    {
      status: dbCheck.status === "connected" ? "ok" : "degraded",
      database: { status: dbCheck.status },
      ai: { mode: ai.mode, providerStatus: ai.providerStatus },
      timestamp: new Date().toISOString(),
      version: "1.0.0",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
