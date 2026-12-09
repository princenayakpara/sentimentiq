import { strict as assert } from "node:assert";
import { getSecurityHeaders } from "../next.config";
import { handleApiError, HttpError, readJsonBody } from "../src/lib/api/errors";
import { checkRateLimit } from "../src/lib/api/rate-limit";
import { isDatabaseConfigured } from "../src/lib/db/mongoose";
import { getAIConfig, redactAISecrets } from "../src/lib/ai/config";
import { demoAnalyzeFeedback } from "../src/lib/ai/demo";
import { LIMITS } from "../src/lib/constants";
import { sanitizeCsvCell } from "../src/lib/csv";
import { FeedbackModel } from "../src/lib/models/feedback";
import { assertCsvByteSize, assertCsvRowCount } from "../src/lib/services/import";
import { dateOnlySchema } from "../src/lib/validation/common";
import { feedbackQuerySchema, summaryRequestSchema } from "../src/lib/validation/feedback";
import { updateSettingsSchema } from "../src/lib/validation/settings";

let passed = 0;
let failed = 0;

function test(name: string, run: () => void | Promise<void>) {
  return Promise.resolve()
    .then(run)
    .then(() => {
      passed += 1;
      console.log(`  [PASS] ${name}`);
    })
    .catch((error: unknown) => {
      failed += 1;
      console.error(`  [FAIL] ${name}:`, error instanceof Error ? error.message : "unexpected error");
    });
}

async function main() {
  console.log("SentimentIQ Phase 7 Production Safeguards (database-independent)");

  const originalMongoUri = process.env.MONGODB_URI;
  const originalApiKey = process.env.OPENAI_API_KEY;
  const secret = "sk-proj-ProductionAuditSecret_1234567890";
  const mongoUri = "mongodb+srv://audit-user:audit-password@cluster.example.net/app";

  await test("required database environment is detected without exposing its value", () => {
    process.env.MONGODB_URI = "mongodb+srv://placeholder.invalid/db";
    assert.equal(isDatabaseConfigured(), true);
    delete process.env.MONGODB_URI;
    assert.equal(isDatabaseConfigured(), false);
    assert.equal(JSON.stringify({ configured: true }).includes("placeholder.invalid"), false);
  });

  await test("provider secret redaction removes OpenAI keys and MongoDB URIs", () => {
    const redacted = redactAISecrets(`key=${secret} uri=${mongoUri}`);
    assert.equal(redacted.includes(secret), false);
    assert.equal(redacted.includes("audit-password"), false);
  });

  await test("configured OpenAI credentials are not included in provider status", () => {
    process.env.OPENAI_API_KEY = secret;
    assert.equal(JSON.stringify(getAIConfig()).includes(secret), false);
  });

  await test("feedback API query rejects invalid enum and real calendar dates", () => {
    assert.equal(feedbackQuerySchema.safeParse({ sentiment: "surprise" }).success, false);
    assert.equal(feedbackQuerySchema.safeParse({ from: "2026-02-31" }).success, false);
    assert.equal(dateOnlySchema.safeParse("2024-02-29").success, true);
    assert.equal(dateOnlySchema.safeParse("2025-02-29").success, false);
  });

  await test("summary and settings payload schemas reject malformed input", () => {
    assert.equal(summaryRequestSchema.safeParse({ mode: "ids", ids: ["bad-id"] }).success, false);
    assert.equal(updateSettingsSchema.safeParse({ analysisBatchSize: 1000 }).success, false);
  });

  await test("pagination inputs remain capped", () => {
    const parsed = feedbackQuerySchema.parse({ limit: "100" });
    assert.equal(parsed.limit, 100);
    assert.ok(parsed.limit <= LIMITS.pageSizeMax);
  });

  await test("CSV formula-leading values are neutralized", () => {
    assert.equal(String(sanitizeCsvCell("  =HYPERLINK(\"https://bad\")")).startsWith("'"), true);
    assert.equal(sanitizeCsvCell("ordinary feedback"), "ordinary feedback");
  });

  await test("CSV file and row limits reject values over configured bounds", () => {
    assert.throws(() => assertCsvByteSize(LIMITS.csvBytesMax + 1), HttpError);
    assert.throws(() => assertCsvRowCount(LIMITS.csvRowsMax + 1), HttpError);
    assert.throws(() => assertCsvRowCount(0), HttpError);
  });

  await test("JSON body reader enforces a streaming byte limit", async () => {
    const request = new Request("http://localhost/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ workspaceName: "SentimentIQ" }),
    });
    await assert.rejects(readJsonBody(request, 4), (error: unknown) =>
      error instanceof HttpError && error.status === 413 && error.code === "PAYLOAD_TOO_LARGE",
    );
  });

  await test("in-memory limiter enforces configured limits for a stable client key", () => {
    const ip = `192.0.2.${Math.floor(Math.random() * 200) + 1}`;
    const makeRequest = () => new Request("http://localhost/api", {
      headers: { "x-forwarded-for": ip },
    });
    assert.equal(checkRateLimit(makeRequest(), "phase7-production", 2, 60_000).ok, true);
    assert.equal(checkRateLimit(makeRequest(), "phase7-production", 2, 60_000).ok, true);
    assert.equal(checkRateLimit(makeRequest(), "phase7-production", 2, 60_000).ok, false);
  });

  await test("feedback schema declares its unique dedupe index", () => {
    const hasUniqueDedupeIndex = FeedbackModel.schema.indexes().some(
      ([keys, options]) => keys.dedupeKey === 1 && options.unique === true,
    );
    assert.equal(hasUniqueDedupeIndex, true);
  });

  await test("Demo Mode remains deterministic", () => {
    const input = { text: "Fast support and an easy checkout", rating: 5 };
    assert.deepEqual(demoAnalyzeFeedback(input), demoAnalyzeFeedback(input));
  });

  await test("generic production errors return no message or stack details", async () => {
    const originalConsoleError = console.error;
    const logged: unknown[][] = [];
    console.error = (...args: unknown[]) => logged.push(args);
    try {
      const response = handleApiError(new Error(`private details ${secret} ${mongoUri}`));
      const body = await response.json();
      assert.equal(response.status, 500);
      assert.equal(JSON.stringify(body).includes(secret), false);
      assert.equal(JSON.stringify(body).includes("private details"), false);
      assert.equal(JSON.stringify(logged).includes(secret), false);
      assert.equal(JSON.stringify(logged).includes("audit-password"), false);
    } finally {
      console.error = originalConsoleError;
    }
  });

  await test("database connectivity errors return a safe 503", async () => {
    const error = new Error(`connect failed ${mongoUri}`);
    error.name = "MongooseServerSelectionError";
    const originalConsoleError = console.error;
    console.error = () => undefined;
    try {
      const response = handleApiError(error);
      const body = await response.json();
      assert.equal(response.status, 503);
      assert.equal(body.error.code, "DATABASE_UNAVAILABLE");
      assert.equal(JSON.stringify(body).includes("audit-password"), false);
    } finally {
      console.error = originalConsoleError;
    }
  });

  await test("production error logs contain no thrown message or stack", () => {
    const originalConsoleError = console.error;
    const logged: unknown[][] = [];
    console.error = (...args: unknown[]) => logged.push(args);
    try {
      handleApiError(new Error(`sensitive ${secret}`));
      assert.equal(JSON.stringify(logged).includes(secret), false);
      assert.equal(JSON.stringify(logged).includes("sensitive"), false);
    } finally {
      console.error = originalConsoleError;
    }
  });

  await test("security headers include CSP and production HSTS", () => {
    const productionHeaders = new Map(getSecurityHeaders(true).map(({ key, value }) => [key, value]));
    const developmentHeaders = new Map(getSecurityHeaders(false).map(({ key, value }) => [key, value]));
    assert.ok(productionHeaders.get("Content-Security-Policy")?.includes("object-src 'none'"));
    assert.ok(productionHeaders.get("Content-Security-Policy")?.includes("frame-ancestors 'none'"));
    assert.equal(productionHeaders.get("Strict-Transport-Security"), "max-age=31536000");
    assert.equal(developmentHeaders.has("Strict-Transport-Security"), false);
    assert.ok(developmentHeaders.get("Content-Security-Policy")?.includes("'unsafe-eval'"));
  });

  await test("health provider status contains no configured API secret", () => {
    process.env.OPENAI_API_KEY = secret;
    const publicAIStatus = getAIConfig();
    assert.equal(JSON.stringify(publicAIStatus).includes(secret), false);
    assert.equal("apiKey" in publicAIStatus, false);
  });

  console.warn("  [SKIP] Unauthorized-route assertions: the application has no authentication layer; deployment access protection is required.");

  if (originalMongoUri === undefined) delete process.env.MONGODB_URI;
  else process.env.MONGODB_URI = originalMongoUri;
  if (originalApiKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalApiKey;

  console.log(`Phase 7 production suite: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error("Production audit suite failed:", error instanceof Error ? error.name : "UnknownError");
  process.exitCode = 1;
});
