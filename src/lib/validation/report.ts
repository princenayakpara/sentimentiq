import { z } from "zod";
import { REPORT_TYPES } from "@/types";
import { LIMITS } from "@/lib/constants";
import {
  dateOnlySchema,
  limitSchema,
  objectIdSchema,
  optionalQueryEnum,
  pageSchema,
  sanitizedString,
} from "@/lib/validation/common";

const topicSchema = z.object({
  topic: sanitizedString.pipe(z.string().min(1).max(120)),
  count: z.coerce.number().int().min(0).default(0),
  negativeCount: z.coerce.number().int().min(0).default(0),
  positiveCount: z.coerce.number().int().min(0).default(0),
  neutralCount: z.coerce.number().int().min(0).default(0),
});

const findingSchema = z.object({
  title: sanitizedString.pipe(z.string().min(1).max(300)),
  detail: sanitizedString.pipe(z.string().min(1).max(2000)),
});

const shortTextSchema = sanitizedString.pipe(z.string().min(1).max(1000));

export const createReportSchema = z.object({
  title: sanitizedString.pipe(
    z.string().min(3, "Title must be at least 3 characters.").max(LIMITS.reportTitleMax),
  ),
  type: z.enum(REPORT_TYPES),
  dateRange: z.object({
    from: z.coerce.date(),
    to: z.coerce.date(),
  }),
  summary: sanitizedString.pipe(
    z.string().min(20, "Summary must be at least 20 characters.").max(LIMITS.reportSummaryMax),
  ),
  sentimentBreakdown: z
    .object({
      positive: z.coerce.number().int().min(0).default(0),
      negative: z.coerce.number().int().min(0).default(0),
      neutral: z.coerce.number().int().min(0).default(0),
    })
    .optional(),
  topics: z.array(topicSchema).max(30).default([]),
  complaints: z.array(shortTextSchema).max(20).default([]),
  positiveExperiences: z.array(shortTextSchema).max(20).default([]),
  customerNeeds: z.array(shortTextSchema).max(20).default([]),
  recommendations: z.array(shortTextSchema).max(20).default([]),
  keyFindings: z.array(findingSchema).max(20).default([]),
  supportingFeedbackIds: z.array(objectIdSchema).max(LIMITS.summaryFeedbackMax).default([]),
  analysisMode: z.enum(["ai", "demo"]).default("demo"),
});

export const reportQuerySchema = z.object({
  page: pageSchema,
  limit: limitSchema,
  search: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined),
    z.string().max(200).optional(),
  ),
  type: optionalQueryEnum(REPORT_TYPES),
  from: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value : undefined),
    dateOnlySchema.optional(),
  ),
  to: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value : undefined),
    dateOnlySchema.optional(),
  ),
});

export const updateReportSchema = z
  .object({
    title: sanitizedString.pipe(z.string().min(3).max(LIMITS.reportTitleMax)).optional(),
  })
  .refine((data) => data.title !== undefined, {
    message: "Provide a title to update.",
  });

export const exportReportQuerySchema = z.object({
  ids: z.preprocess(
    (value) => {
      if (typeof value === "string") return value.split(",").filter(Boolean);
      return value;
    },
    z.array(objectIdSchema).max(50).optional(),
  ),
  type: optionalQueryEnum(REPORT_TYPES),
});

export type CreateReportInput = z.infer<typeof createReportSchema>;
export type ReportQueryInput = z.infer<typeof reportQuerySchema>;
