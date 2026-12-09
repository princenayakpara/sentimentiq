import { NextRequest } from "next/server";
import { LIMITS } from "@/lib/constants";
import { assertCsvByteSize, validateCsvData } from "@/lib/services/import";
import { handleApiError, jsonOk, HttpError, readRequestBytes } from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "import:validate", 30, 60_000);
    if (rateLimitError) return rateLimitError;

    let csvContent = "";
    const contentType = request.headers.get("content-type") || "";
    const bodyBytes = await readRequestBytes(request, LIMITS.csvBytesMax + 512 * 1024);

    if (contentType.toLowerCase().includes("multipart/form-data")) {
      const bodyBuffer = new ArrayBuffer(bodyBytes.byteLength);
      new Uint8Array(bodyBuffer).set(bodyBytes);
      const formData = await new Response(bodyBuffer, {
        headers: { "Content-Type": contentType },
      }).formData();
      const file = formData.get("file");
      if (!file || typeof file === "string") {
        throw new HttpError(400, "Please upload a valid CSV file.", "INVALID_FILE");
      }
      const blob = file as Blob;
      assertCsvByteSize(blob.size);
      csvContent = await blob.text();
    } else {
      const rawText = new TextDecoder().decode(bodyBytes);
      if (!rawText.trim()) {
        throw new HttpError(400, "CSV content string is required.", "MISSING_CSV");
      }
      let body: Record<string, unknown>;
      try {
        body = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        throw new HttpError(400, "The request body is not valid JSON.", "INVALID_JSON");
      }
      if (!body.csv || typeof body.csv !== "string") {
        throw new HttpError(400, "CSV content string is required.", "MISSING_CSV");
      }
      csvContent = body.csv;
    }

    if (!csvContent.trim()) {
      throw new HttpError(400, "The provided CSV file or content is empty.", "EMPTY_CSV");
    }

    assertCsvByteSize(Buffer.byteLength(csvContent, "utf8"));

    const validation = await validateCsvData(csvContent);

    return jsonOk(validation);
  } catch (error) {
    return handleApiError(error);
  }
}
