import Papa from "papaparse";
import { connectToDatabase } from "@/lib/db/mongoose";
import { LIMITS } from "@/lib/constants";
import { HttpError } from "@/lib/api/errors";
import { FeedbackModel } from "@/lib/models/feedback";
import { createDedupeKey } from "@/lib/services/dedupe";
import { getEffectiveSettings } from "@/lib/services/settings";
import { analyzeFeedbackBatch } from "@/lib/ai/analyze";
import { SOURCES, type FeedbackSource } from "@/types";

export interface ParsedCsvRow {
  rowNumber: number;
  text: string;
  source: FeedbackSource;
  rating: number | null;
  submittedAt: Date;
  dedupeKey: string;
  status: "valid" | "duplicate" | "invalid";
  error?: string;
}

export interface CsvValidationResult {
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  headers: string[];
  detectedColumns: {
    text: string | null;
    source: string | null;
    rating: string | null;
    date: string | null;
  };
  rows: ParsedCsvRow[];
  batchId: string;
}

export function assertCsvByteSize(byteLength: number): void {
  if (byteLength > LIMITS.csvBytesMax) {
    throw new HttpError(
      400,
      `CSV payload exceeds the maximum allowed size of ${LIMITS.csvBytesMax.toLocaleString()} bytes (2MB).`,
      "FILE_TOO_LARGE",
    );
  }
}

export function assertCsvRowCount(rowCount: number): void {
  if (rowCount === 0) {
    throw new HttpError(
      400,
      "The CSV contains headers but no feedback rows.",
      "EMPTY_CSV_ROWS",
    );
  }
  if (rowCount > LIMITS.csvRowsMax) {
    throw new HttpError(
      400,
      `CSV exceeds the maximum allowed limit of ${LIMITS.csvRowsMax.toLocaleString()} rows (received ${rowCount.toLocaleString()}).`,
      "TOO_MANY_ROWS",
    );
  }
}

export function estimateCommitRecordsCsvBytes(
  records: Array<{
    text: string;
    source: string;
    rating: number | null;
    submittedAt: string | Date;
  }>,
): number {
  let total = Buffer.byteLength("text,source,rating,date\n", "utf8");
  for (const r of records) {
    const line = `${r.text},${r.source},${r.rating ?? ""},${String(r.submittedAt)}\n`;
    total += Buffer.byteLength(line, "utf8");
  }
  return total;
}

function findHeader(headers: string[], candidates: string[]): string | null {
  for (const candidate of candidates) {
    const match = headers.find(
      (h) => h.trim().toLowerCase() === candidate.toLowerCase(),
    );
    if (match) return match;
  }
  return null;
}

function normalizeSource(val: string | undefined | null): FeedbackSource {
  if (!val) return "other";
  const cleaned = val.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (SOURCES.includes(cleaned as FeedbackSource)) {
    return cleaned as FeedbackSource;
  }
  if (cleaned.includes("ticket") || cleaned.includes("desk")) return "support";
  if (cleaned.includes("mail")) return "email";
  if (cleaned.includes("survey") || cleaned.includes("nps")) return "survey";
  if (cleaned.includes("store") || cleaned.includes("play") || cleaned.includes("ios")) return "app_store";
  if (cleaned.includes("twitter") || cleaned.includes("x") || cleaned.includes("social")) return "social";
  if (cleaned.includes("chat") || cleaned.includes("intercom")) return "chat";
  return "other";
}

export async function validateCsvData(csvString: string): Promise<CsvValidationResult> {
  if (!csvString.trim()) {
    throw new HttpError(400, "The provided CSV file or content is empty.", "EMPTY_CSV");
  }

  assertCsvByteSize(Buffer.byteLength(csvString, "utf8"));

  const parsed = Papa.parse<Record<string, string>>(csvString, {
    header: true,
    skipEmptyLines: "greedy",
  });

  const headers = parsed.meta.fields || [];
  const textHeader = findHeader(headers, [
    "text",
    "feedback",
    "comment",
    "comments",
    "review",
    "reviews",
    "content",
    "message",
    "body",
  ]);
  const sourceHeader = findHeader(headers, [
    "source",
    "channel",
    "platform",
    "origin",
    "type",
  ]);
  const ratingHeader = findHeader(headers, [
    "rating",
    "stars",
    "score",
    "rate",
    "score_1_5",
  ]);
  const dateHeader = findHeader(headers, [
    "date",
    "submittedat",
    "submitted_at",
    "timestamp",
    "created",
    "createdat",
    "created_at",
  ]);

  if (!textHeader) {
    throw new HttpError(
      400,
      `CSV must contain a feedback text column (e.g. 'text', 'feedback', 'comment', or 'review'). Found headers: ${headers.join(", ") || "none"}`,
      "MISSING_TEXT_HEADER",
    );
  }

  assertCsvRowCount(parsed.data.length);

  const seenInFileDedupeKeys = new Set<string>();
  const parsedRows: ParsedCsvRow[] = [];

  for (let i = 0; i < parsed.data.length; i++) {
    const rawRow = parsed.data[i];
    const rowNum = i + 1;
    const rawText = (rawRow[textHeader] || "").trim();

    if (!rawText || rawText.length < 3) {
      parsedRows.push({
        rowNumber: rowNum,
        text: rawText,
        source: "other",
        rating: null,
        submittedAt: new Date(),
        dedupeKey: "",
        status: "invalid",
        error: "Feedback text is too short or missing (minimum 3 characters).",
      });
      continue;
    }

    if (rawText.length > LIMITS.feedbackTextMax) {
      parsedRows.push({
        rowNumber: rowNum,
        text: rawText.slice(0, 100) + "...",
        source: "other",
        rating: null,
        submittedAt: new Date(),
        dedupeKey: "",
        status: "invalid",
        error: `Feedback text exceeds ${LIMITS.feedbackTextMax.toLocaleString()} character maximum.`,
      });
      continue;
    }

    const source = normalizeSource(sourceHeader ? rawRow[sourceHeader] : null);

    let rating: number | null = null;
    if (ratingHeader && rawRow[ratingHeader]) {
      const parsedNum = parseFloat(rawRow[ratingHeader]);
      if (!isNaN(parsedNum) && parsedNum >= 1 && parsedNum <= 5) {
        rating = Math.round(parsedNum);
      }
    }

    let submittedAt = new Date();
    if (dateHeader && rawRow[dateHeader]) {
      const parsedDate = new Date(rawRow[dateHeader]);
      if (!isNaN(parsedDate.getTime())) {
        submittedAt = parsedDate;
      }
    }

    const dedupeKey = createDedupeKey({
      text: rawText,
      source,
      submittedAt,
    });

    if (seenInFileDedupeKeys.has(dedupeKey)) {
      parsedRows.push({
        rowNumber: rowNum,
        text: rawText,
        source,
        rating,
        submittedAt,
        dedupeKey,
        status: "duplicate",
        error: "Duplicate record within this CSV file.",
      });
      continue;
    }
    seenInFileDedupeKeys.add(dedupeKey);

    parsedRows.push({
      rowNumber: rowNum,
      text: rawText,
      source,
      rating,
      submittedAt,
      dedupeKey,
      status: "valid",
    });
  }

  // Check database for existing duplicates
  await connectToDatabase();
  const validDedupeKeys = parsedRows
    .filter((r) => r.status === "valid")
    .map((r) => r.dedupeKey);

  if (validDedupeKeys.length > 0) {
    const existingMatches = await FeedbackModel.find(
      { dedupeKey: { $in: validDedupeKeys } },
      { dedupeKey: 1 },
    ).lean();

    const existingSet = new Set(existingMatches.map((m) => m.dedupeKey));
    for (const row of parsedRows) {
      if (row.status === "valid" && existingSet.has(row.dedupeKey)) {
        row.status = "duplicate";
        row.error = "Record already exists in the SentimentIQ database.";
      }
    }
  }

  const validCount = parsedRows.filter((r) => r.status === "valid").length;
  const duplicateCount = parsedRows.filter((r) => r.status === "duplicate").length;
  const invalidCount = parsedRows.filter((r) => r.status === "invalid").length;
  const batchId = `import_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  return {
    totalRows: parsedRows.length,
    validCount,
    duplicateCount,
    invalidCount,
    headers,
    detectedColumns: {
      text: textHeader,
      source: sourceHeader,
      rating: ratingHeader,
      date: dateHeader,
    },
    rows: parsedRows,
    batchId,
  };
}

export async function commitImportRows(
  rows: Array<{
    text: string;
    source: FeedbackSource;
    rating: number | null;
    submittedAt: string | Date;
    dedupeKey?: string;
  }>,
  batchId?: string,
): Promise<{
  importedCount: number;
  skippedCount: number;
  batchId: string;
  autoAnalyzedCount: number;
}> {
  assertCsvRowCount(rows.length);
  assertCsvByteSize(estimateCommitRecordsCsvBytes(rows));

  await connectToDatabase();
  const finalBatchId = batchId || `import_${Date.now()}`;

  const documents = rows.map((r) => {
    const submittedAt = new Date(r.submittedAt);
    const dedupeKey =
      r.dedupeKey && r.dedupeKey.trim()
        ? r.dedupeKey.trim()
        : createDedupeKey({
            text: r.text,
            source: r.source,
            submittedAt,
          });
    return {
      text: r.text,
      source: r.source,
      rating: r.rating,
      submittedAt,
      sentiment: null,
      confidence: null,
      needsReview: false,
      topics: [],
      keyPhrases: [],
      complaints: [],
      positiveObservations: [],
      analysisStatus: "pending" as const,
      analysisError: null,
      analyzedAt: null,
      analysisMode: null,
      isSeed: false,
      importBatchId: finalBatchId,
      dedupeKey,
    };
  });

  let insertedIds: string[] = [];
  let importedCount = 0;
  let skippedCount = 0;

  try {
    const result = await FeedbackModel.insertMany(documents, {
      ordered: false,
    });
    insertedIds = result.map((doc) => doc._id.toString());
    importedCount = result.length;
  } catch (err: unknown) {
    // Handle duplicate key collisions or partial successes gracefully
    const insertedDocs =
      typeof err === "object" &&
      err !== null &&
      "insertedDocs" in err &&
      Array.isArray((err as { insertedDocs?: unknown }).insertedDocs)
        ? (err as { insertedDocs: Array<{ _id: unknown }> }).insertedDocs
        : [];
    insertedIds = insertedDocs.map((doc) => String(doc._id));
    importedCount = insertedIds.length;
    skippedCount = documents.length - importedCount;
  }

  let autoAnalyzedCount = 0;
  if (insertedIds.length > 0) {
    const settings = await getEffectiveSettings();
    if (settings.autoAnalyze) {
      const batchResult = await analyzeFeedbackBatch({
        ids: insertedIds,
        limit: settings.analysisBatchSize,
      });
      autoAnalyzedCount = batchResult.analyzed;
    }
  }

  return {
    importedCount,
    skippedCount,
    batchId: finalBatchId,
    autoAnalyzedCount,
  };
}
