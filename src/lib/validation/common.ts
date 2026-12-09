import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid identifier.");

export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date in YYYY-MM-DD format.")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }, "Use a real calendar date.");

export function sanitizeText(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

export const sanitizedString = z.string().transform(sanitizeText);

export function emptyToUndefined(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string" && value.trim() === "") return undefined;
  return value;
}

export function emptyToNull(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  return value;
}

export const optionalQueryEnum = <T extends readonly [string, ...string[]]>(
  values: T,
) =>
  z.preprocess(
    (value) => {
      if (value === null || value === undefined || value === "" || value === "all") {
        return undefined;
      }
      return value;
    },
    z.enum(values).optional(),
  );

export const pageSchema = z.preprocess(
  (value) => (value === undefined || value === "" ? 1 : value),
  z.coerce.number().int().min(1).max(100000).catch(1),
);

export const limitSchema = z.preprocess(
  (value) => (value === undefined || value === "" ? 20 : value),
  z.coerce.number().int().min(1).max(100).catch(20),
);

export function zodFieldErrors(error: z.ZodError): Record<string, string[]> {
  const flattened: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "form";
    flattened[key] ??= [];
    flattened[key].push(issue.message);
  }
  return flattened;
}
