import Papa from "papaparse";

/**
 * Matches strings that begin (optionally after whitespace or control chars)
 * with spreadsheet formula trigger characters (=, +, -, @).
 */
const FORMULA_TRIGGER_PATTERN = /^[\u0000-\u0020\u007F-\u00A0\s]*[=+\-@]/;

/**
 * Neutralizes spreadsheet formula injection by prefixing risky leading values
 * with a single quote while preserving ordinary text, numbers, dates, and CSV quoting.
 */
export function sanitizeCsvCell(value: unknown): string | number {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : "";
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }

  const str = value instanceof Date ? value.toISOString() : String(value);
  if (FORMULA_TRIGGER_PATTERN.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Sanitizes all cell values in row objects and serializes them with PapaParse.
 */
export function toSafeCsv<T extends Record<string, unknown>>(rows: T[]): string {
  const sanitizedRows = rows.map((row) => {
    const cleanRow: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(row)) {
      cleanRow[key] = sanitizeCsvCell(value);
    }
    return cleanRow;
  });

  return Papa.unparse(sanitizedRows);
}
