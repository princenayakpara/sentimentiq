import { z } from "zod";
import { SOURCES } from "@/types";
import { LIMITS } from "@/lib/constants";
import {
  emptyToUndefined,
  sanitizedString,
} from "@/lib/validation/common";

export const validateCsvSchema = z.object({
  csv: z.string().min(1, "The CSV file is empty."),
});

export const importRecordSchema = z.object({
  text: sanitizedString.pipe(
    z
      .string()
      .min(3, "Feedback must be at least 3 characters.")
      .max(LIMITS.feedbackTextMax),
  ),
  source: z.enum(SOURCES).default("other"),
  rating: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(5).nullable().optional(),
  ),
  submittedAt: z.coerce.date(),
  dedupeKey: z.string().trim().min(1).optional(),
});

export const commitImportSchema = z.object({
  records: z
    .array(importRecordSchema)
    .min(1, "Provide at least one record.")
    .max(
      LIMITS.csvRowsMax,
      `CSV exceeds maximum allowed limit of ${LIMITS.csvRowsMax.toLocaleString()} rows per import.`,
    ),
  batchId: z.string().trim().max(100).optional(),
  importId: z.string().trim().max(100).optional(),
});

export type ImportRecordInput = z.infer<typeof importRecordSchema>;
export type CommitImportInput = z.infer<typeof commitImportSchema>;
