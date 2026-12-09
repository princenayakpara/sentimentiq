import { createHash } from "node:crypto";

export function normalizeForDedupe(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N} .,!?'-]/gu, "")
    .trim()
    .slice(0, 1200);
}

export function createDedupeKey(input: {
  text: string;
  source: string;
  submittedAt: Date | string;
}): string {
  const date = new Date(input.submittedAt);
  const day = Number.isNaN(date.getTime())
    ? "unknown"
    : date.toISOString().slice(0, 10);
  const payload = `${normalizeForDedupe(input.text)}|${input.source}|${day}`;
  return createHash("sha256").update(payload).digest("hex");
}

export function createSeedKey(seedId: string): string {
  return `seed:${seedId}`;
}
