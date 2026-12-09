/**
 * Removes common direct identifiers before feedback is sent to a third-party
 * AI provider. The original feedback remains unchanged in MongoDB.
 */
export function redactPersonalInformation(text: string): string {
  return text
    .replace(
      /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
      "[email redacted]",
    )
    .replace(
      /(?<!\d)(?:\+?\d[\d\s().-]{7,}\d)(?!\d)/g,
      "[phone redacted]",
    )
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[link redacted]")
    .slice(0, 5000);
}
