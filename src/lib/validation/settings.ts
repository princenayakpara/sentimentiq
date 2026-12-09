import { z } from "zod";
import { SOURCES } from "@/types";
import { sanitizedString } from "@/lib/validation/common";

export const updateSettingsSchema = z
  .object({
    workspaceName: sanitizedString.pipe(z.string().min(2).max(80)).optional(),
    defaultSource: z.enum(SOURCES).optional(),
    defaultDateRangeDays: z.coerce.number().int().min(7).max(365).optional(),
    autoAnalyze: z.boolean().optional(),
    confidenceThreshold: z.coerce.number().min(0).max(1).optional(),
    analysisBatchSize: z.coerce.number().int().min(1).max(10).optional(),
    notifyOnFailures: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Provide at least one setting to update.",
  });

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
