import { NextResponse } from "next/server";
import { ZodError } from "zod";
import mongoose from "mongoose";
import { DatabaseNotConfiguredError } from "@/lib/db/mongoose";
import { zodFieldErrors } from "@/lib/validation/common";

export class HttpError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = "REQUEST_ERROR", details?: unknown) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function safeErrorLabel(error: unknown): string {
  if (!(error instanceof Error)) return typeof error;

  const errorName = /^[A-Za-z0-9_.-]{1,80}$/.test(error.name) ? error.name : "Error";
  const errorCode =
    error && "code" in error && typeof error.code === "string" && /^[A-Za-z0-9_.-]{1,80}$/.test(error.code)
      ? error.code
      : undefined;
  return errorCode ? `${errorName} (${errorCode})` : errorName;
}

function logSafeError(context: string, error: unknown): void {
  console.error(context, safeErrorLabel(error));
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(
    { data },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export function jsonError(
  message: string,
  status = 400,
  code = "REQUEST_ERROR",
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    {
      error: {
        message,
        code,
        ...(details === undefined ? {} : { details }),
      },
    },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export function handleApiError(error: unknown): NextResponse {
  // Let Next.js internal prerender bailout signals pass through
  if (
    error instanceof Error &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    ((error as { digest: string }).digest.startsWith("NEXT_") ||
      (error as { digest: string }).digest === "DYNAMIC_SERVER_USAGE")
  ) {
    throw error;
  }

  if (error instanceof DatabaseNotConfiguredError) {
    return jsonError(error.message, 503, "DATABASE_NOT_CONFIGURED");
  }

  if (error instanceof HttpError) {
    return jsonError(error.message, error.status, error.code, error.details);
  }

  if (error instanceof ZodError) {
    return jsonError(
      "Some fields are invalid. Review the highlighted values and try again.",
      400,
      "VALIDATION_ERROR",
      zodFieldErrors(error),
    );
  }

  if (error instanceof mongoose.Error.ValidationError) {
    const details: Record<string, string[]> = {};
    for (const [field, fieldError] of Object.entries(error.errors)) {
      details[field] = [fieldError.message];
    }
    return jsonError("Validation failed.", 400, "VALIDATION_ERROR", details);
  }

  if (error instanceof mongoose.Error.CastError) {
    return jsonError("The provided identifier is invalid.", 400, "INVALID_ID");
  }

  if (
    error instanceof Error &&
    [
      "MongoNetworkError",
      "MongoNetworkTimeoutError",
      "MongoServerSelectionError",
      "MongooseServerSelectionError",
      "MongoTopologyClosedError",
      "MongoNotConnectedError",
    ].includes(error.name)
  ) {
    logSafeError("[api] MongoDB unavailable:", error);
    return jsonError(
      "The database is temporarily unavailable. Please retry shortly.",
      503,
      "DATABASE_UNAVAILABLE",
    );
  }

  if (error instanceof Error && "code" in error && error.code === 11000) {
    return jsonError(
      "A duplicate record already exists. This feedback may have been imported before.",
      409,
      "DUPLICATE_RECORD",
    );
  }

  if (error instanceof Error && error.name === "MongoServerError") {
    logSafeError("[api] MongoDB error:", error);
    return jsonError(
      "The database rejected the request. Check the connection and try again.",
      503,
      "DATABASE_ERROR",
    );
  }

  logSafeError("[api] Unhandled error:", error);
  return jsonError(
    "Something went wrong while processing the request. Please try again.",
    500,
    "INTERNAL_ERROR",
  );
}

export async function readRequestBytes(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new HttpError(413, "The request body is too large.", "PAYLOAD_TOO_LARGE");
  }

  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new HttpError(413, "The request body is too large.", "PAYLOAD_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readTextBody(
  request: Request,
  maxBytes: number,
): Promise<string> {
  const bytes = await readRequestBytes(request, maxBytes);
  return new TextDecoder().decode(bytes);
}

export async function readJsonBody(
  request: Request,
  maxBytes = 1_000_000,
): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new HttpError(
      415,
      "Send the request body as JSON with a Content-Type of application/json.",
      "UNSUPPORTED_MEDIA_TYPE",
    );
  }

  const raw = await readTextBody(request, maxBytes);

  if (!raw.trim()) {
    throw new HttpError(400, "The request body is empty.", "EMPTY_BODY");
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new HttpError(400, "The request body is not valid JSON.", "INVALID_JSON");
  }
}

export function getQueryObject(request: Request): Record<string, string> {
  const url = new URL(request.url);
  const result: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    if (!(key in result)) result[key] = value;
  }
  return result;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") ?? "unknown";
}

export function assertDateRange(from: Date, to: Date, maxDays = 366): void {
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    throw new HttpError(400, "The date range is invalid.", "INVALID_DATE_RANGE");
  }
  if (from > to) {
    throw new HttpError(400, "The start date must be before the end date.", "INVALID_DATE_RANGE");
  }
  const days = (to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000);
  if (days > maxDays) {
    throw new HttpError(
      400,
      `Choose a date range of ${maxDays} days or fewer.`,
      "DATE_RANGE_TOO_LARGE",
    );
  }
}
