import { z } from "zod";
import {
  ANALYSIS_STATUSES,
  SENTIMENTS,
  SOURCES,
  type FeedbackSource,
} from "@/types";
import { LIMITS, SORT_OPTIONS } from "@/lib/constants";
import {
  dateOnlySchema,
  emptyToNull,
  emptyToUndefined,
  limitSchema,
  objectIdSchema,
  optionalQueryEnum,
  pageSchema,
  sanitizedString,
} from "@/lib/validation/common";

const sourceSchema = z.enum(SOURCES);
const sentimentSchema = z.enum(SENTIMENTS);
const statusSchema = z.enum(ANALYSIS_STATUSES);

const ratingSchema = z.preprocess(
  emptyToNull,
  z.coerce
    .number()
    .int("Rating must be a whole number.")
    .min(1, "Rating must be between 1 and 5.")
    .max(5, "Rating must be between 1 and 5.")
    .nullable(),
);

const submittedAtSchema = z.preprocess(
  emptyToUndefined,
  z.coerce.date().optional(),
);

const textSchema = sanitizedString.pipe(
  z
    .string()
    .min(3, "Feedback must be at least 3 characters.")
    .max(
      LIMITS.feedbackTextMax,
      `Feedback must be ${LIMITS.feedbackTextMax.toLocaleString()} characters or fewer.`,
    ),
);

export const feedbackQuerySchema = z.object({
  page: pageSchema,
  limit: limitSchema,
  search: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(LIMITS.searchMax).optional(),
  ),
  sentiment: optionalQueryEnum(SENTIMENTS),
  source: optionalQueryEnum(SOURCES),
  status: optionalQueryEnum(ANALYSIS_STATUSES),
  rating: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(5).optional(),
  ),
  from: z.preprocess(emptyToUndefined, dateOnlySchema.optional()),
  to: z.preprocess(emptyToUndefined, dateOnlySchema.optional()),
  sort: z.preprocess(
    (value) => (value === undefined || value === "" ? "newest" : value),
    z.enum(SORT_OPTIONS.map((option) => option.value) as [string, ...string[]]),
  ),
  origin: z.preprocess(
    (value) => (value === undefined || value === "" || value === "all" ? undefined : value),
    z.enum(["seed", "real"]).optional(),
  ),
});

export const createFeedbackSchema = z.object({
  text: textSchema,
  source: sourceSchema.default("support" as FeedbackSource),
  rating: ratingSchema.optional(),
  submittedAt: submittedAtSchema.optional(),
});

export const updateFeedbackSchema = z
  .object({
    text: textSchema.optional(),
    source: sourceSchema.optional(),
    rating: ratingSchema.optional(),
    submittedAt: submittedAtSchema.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Provide at least one field to update.",
  });

export const analyzeBulkSchema = z
  .object({
    ids: z
      .array(objectIdSchema)
      .min(1, "Select at least one feedback item.")
      .max(LIMITS.bulkAnalyzeMax)
      .optional(),
    status: z.enum(["pending", "failed", "all"]).optional(),
    limit: z.coerce.number().int().min(1).max(LIMITS.bulkAnalyzeMax).optional(),
  })
  .refine((data) => data.ids?.length || data.status, {
    message: "Provide feedback ids or a status to analyze.",
  });

export const summaryRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("ids"),
    ids: z
      .array(objectIdSchema)
      .min(1, "Select at least one feedback item.")
      .max(LIMITS.summaryFeedbackMax),
  }),
  z.object({
    mode: z.literal("range"),
    from: dateOnlySchema,
    to: dateOnlySchema,
    source: sourceSchema.optional(),
    sentiment: sentimentSchema.optional(),
  }),
]);

export const insightsRequestSchema = z.object({
  from: dateOnlySchema,
  to: dateOnlySchema,
  source: sourceSchema.optional(),
  focus: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(200).optional(),
  ),
});

export type FeedbackQueryInput = z.infer<typeof feedbackQuerySchema>;
export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;
export type UpdateFeedbackInput = z.infer<typeof updateFeedbackSchema>;
export type AnalyzeBulkInput = z.infer<typeof analyzeBulkSchema>;
export type SummaryRequestInput = z.infer<typeof summaryRequestSchema>;
export type InsightsRequestInput = z.infer<typeof insightsRequestSchema>;

export { statusSchema, sentimentSchema, sourceSchema };
