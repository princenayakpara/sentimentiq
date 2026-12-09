import { NextRequest } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";
import { ReportModel, type ReportLean } from "@/lib/models/report";
import { serializeReport } from "@/lib/serializers";
import { handleApiError, jsonOk } from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "reports:list", 60, 60_000);
    if (rateLimitError) return rateLimitError;

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");

    const filter: Record<string, unknown> = {};
    if (type && (type === "summary" || type === "insight")) {
      filter.type = type;
    }

    const reports = await ReportModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(30)
      .lean<ReportLean[]>();

    return jsonOk({ items: reports.map(serializeReport) });
  } catch (error) {
    return handleApiError(error);
  }
}
