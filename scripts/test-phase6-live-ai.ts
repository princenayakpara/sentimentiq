import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });

import OpenAI from "openai";
import type { APIError } from "openai";
import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db/mongoose";
import { FeedbackModel } from "../src/lib/models/feedback";
import { ReportModel } from "../src/lib/models/report";
import { SettingsModel } from "../src/lib/models/settings";
import { createDedupeKey } from "../src/lib/services/dedupe";
import {
  getAIConfig,
  isPlaceholderApiKey,
  resetAIProviderStateForTesting,
  setOpenAIClientFactoryForTesting,
} from "../src/lib/ai/config";
import { executeStructuredAI } from "../src/lib/ai/provider";
import { analysisAISchema } from "../src/lib/ai/schemas";
import { analyzeFeedbackBatch, analyzeFeedbackById } from "../src/lib/ai/analyze";
import { demoAnalyzeFeedback } from "../src/lib/ai/demo";
import { GET as getHealth } from "../src/app/api/health/route";
import { GET as getSettings } from "../src/app/api/settings/route";
import { POST as analyzeRoute } from "../src/app/api/analyze/route";
import { POST as summaryRoute } from "../src/app/api/summary/route";
import { POST as insightsRoute } from "../src/app/api/insights/route";

function makeApiError(status: number, message: string): APIError {
  return new OpenAI.APIError(status, { error: { message } }, message, new Headers());
}

function makeRequest(
  url: string,
  method = "GET",
  body?: unknown,
  ip = "127.0.0.66",
): NextRequest {
  return new NextRequest(url, {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      "x-forwarded-for": ip,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function createMockOpenAIClient(
  handler: (
    params: Record<string, unknown>,
    options?: { signal?: AbortSignal },
  ) => Promise<unknown>,
): OpenAI {
  return {
    chat: {
      completions: {
        parse: handler,
      },
    },
  } as unknown as OpenAI;
}

async function runPhase6LiveAITests() {
  console.log("==================================================");
  console.log("🤖 SentimentIQ Phase 6 Live AI & Reliability Suite");
  console.log("==================================================");

  let passed = 0;
  let failed = 0;

  function assert(name: string, condition: boolean, details?: string) {
    if (condition) {
      console.log(`  ✅ [PASS] ${name}`);
      passed += 1;
    } else {
      console.error(`  ❌ [FAIL] ${name}${details ? ` — ${details}` : ""}`);
      failed += 1;
    }
  }

  await connectToDatabase();

  const initialCounts = {
    feedback: await FeedbackModel.countDocuments(),
    seedFeedback: await FeedbackModel.countDocuments({ isSeed: true }),
    reports: await ReportModel.countDocuments(),
  };
  console.log(
    `\nBaseline MongoDB counts: feedback=${initialCounts.feedback}, seed=${initialCounts.seedFeedback}, reports=${initialCounts.reports}`,
  );

  const originalApiKey = process.env.OPENAI_API_KEY;
  const originalSettings = await SettingsModel.findOne({ key: "default" }).lean();
  const createdFeedbackIds: string[] = [];
  const createdReportIds: string[] = [];
  const tag = `p6ai-${Date.now()}`;
  const FAKE_SECRET = "sk-proj-TestSecretKeyDoNotLeak9876543210";

  async function createIsolatedFeedback(suffix: string, text: string, daysAgo = 1) {
    const submittedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    const fullText = `[${tag}-${suffix}] ${text}`;
    const doc = await FeedbackModel.create({
      text: fullText,
      source: "support",
      rating: 4,
      submittedAt,
      analysisStatus: "pending",
      isSeed: false,
      dedupeKey: createDedupeKey({ text: fullText, source: "support", submittedAt }),
    });
    const id = doc._id.toString();
    createdFeedbackIds.push(id);
    return id;
  }

  try {
    await SettingsModel.findOneAndUpdate(
      { key: "default" },
      { $set: { confidenceThreshold: 0.6, analysisBatchSize: 10 } },
      { upsert: true, returnDocument: "after" },
    );

    // ---------------------------------------------------------
    // 1. Provider Detection (Demo / Unconfigured / Live / Error)
    // ---------------------------------------------------------
    console.log("\n[1/6] Testing Provider Detection & Health Reporting...");
    delete process.env.OPENAI_API_KEY;
    resetAIProviderStateForTesting();
    const demoCfg = getAIConfig();
    assert(
      "1. Missing API key selects Demo Mode",
      demoCfg.mode === "demo" &&
        !demoCfg.configured &&
        demoCfg.providerStatus === "demo" &&
        demoCfg.requiresApiKey,
    );

    process.env.OPENAI_API_KEY = "your_openai_api_key_here";
    resetAIProviderStateForTesting();
    const placeholderCfg = getAIConfig();
    assert(
      "1b. Placeholder key reports providerStatus='unconfigured' & Demo fallback",
      placeholderCfg.mode === "demo" &&
        !placeholderCfg.configured &&
        placeholderCfg.providerStatus === "unconfigured" &&
        placeholderCfg.requiresApiKey,
    );

    process.env.OPENAI_API_KEY = FAKE_SECRET;
    resetAIProviderStateForTesting();
    const liveCfg = getAIConfig();
    assert(
      "2. Configured API key selects Live Mode",
      liveCfg.mode === "ai" &&
        liveCfg.configured &&
        liveCfg.providerStatus === "live" &&
        !liveCfg.requiresApiKey,
    );

    const healthLiveRes = await getHealth(makeRequest("http://localhost:3000/api/health"));
    const healthLiveJson = await healthLiveRes.json();
    assert(
      "17a. Health endpoint reports live provider mode when configured",
      healthLiveRes.status === 200 &&
        healthLiveJson.ai?.mode === "ai" &&
        healthLiveJson.ai?.providerStatus === "live" &&
        healthLiveJson.ai?.requiresApiKey === false,
    );

    // ---------------------------------------------------------
    // 2. Structured Parsing, Invalid/Empty Responses & Deterministic Demo
    // ---------------------------------------------------------
    console.log("\n[2/6] Testing OpenAI Parsing, Malformed & Empty Output Handling...");
    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(async () => ({
        choices: [
          {
            message: {
              parsed: {
                sentiment: "positive",
                confidence: 0.91,
                topics: ["Checkout UX"],
                keyPhrases: ["fast payment"],
                complaints: [],
                positiveObservations: ["checkout was effortless"],
              },
            },
          },
        ],
      })),
    );
    const validParsed = await executeStructuredAI({
      operation: "analyze",
      systemPrompt: "sys",
      userPrompt: "usr",
      schemaName: "test",
      schema: analysisAISchema,
      baseDelayMs: 5,
    });
    assert(
      "3. Valid OpenAI structured response parsed cleanly",
      validParsed.mode === "ai" &&
        validParsed.data.sentiment === "positive" &&
        validParsed.attempts === 1,
    );

    let invalidCaught = false;
    let invalidCalls = 0;
    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(async () => {
        invalidCalls += 1;
        return {
          choices: [
            {
              message: {
                parsed: null,
                content: "{bad-json",
              },
            },
          ],
        };
      }),
    );
    try {
      await executeStructuredAI({
        operation: "analyze",
        systemPrompt: "sys",
        userPrompt: "usr",
        schemaName: "test",
        schema: analysisAISchema,
        maxRetries: 2,
        baseDelayMs: 5,
      });
    } catch (err: unknown) {
      invalidCaught =
        err instanceof Error &&
        "code" in err &&
        (err as { code: string }).code === "INVALID_AI_RESPONSE";
    }
    assert(
      "4. Invalid/malformed OpenAI response rejected without retry",
      invalidCaught && invalidCalls === 1,
      `invalidCaught=${invalidCaught}, calls=${invalidCalls}`,
    );

    let emptyCaught = false;
    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(async () => ({
        choices: [{ message: { parsed: null, content: "   " } }],
      })),
    );
    try {
      await executeStructuredAI({
        operation: "analyze",
        systemPrompt: "sys",
        userPrompt: "usr",
        schemaName: "test",
        schema: analysisAISchema,
        baseDelayMs: 5,
      });
    } catch (err: unknown) {
      emptyCaught =
        err instanceof Error &&
        "code" in err &&
        (err as { code: string }).code === "EMPTY_AI_RESPONSE";
    }
    assert("5. Empty OpenAI response rejected safely", emptyCaught);

    const demoOne = demoAnalyzeFeedback({
      text: "Great fast support and super clear dashboard analytics!",
      rating: 5,
    });
    const demoTwo = demoAnalyzeFeedback({
      text: "Great fast support and super clear dashboard analytics!",
      rating: 5,
    });
    assert(
      "16. Demo Mode classification remains strictly deterministic",
      JSON.stringify(demoOne) === JSON.stringify(demoTwo),
    );

    // ---------------------------------------------------------
    // 3. Error Classification, Bounded Retries & Timeouts
    // ---------------------------------------------------------
    console.log("\n[3/6] Testing Auth Failures, Rate Limits, Network & Timeout Retries...");
    let authAttempts = 0;
    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(async () => {
        authAttempts += 1;
        throw makeApiError(401, `Incorrect API key provided: ${FAKE_SECRET}`);
      }),
    );
    let authCode = "";
    let authMsg = "";
    try {
      await executeStructuredAI({
        operation: "analyze",
        systemPrompt: "sys",
        userPrompt: "usr",
        schemaName: "test",
        schema: analysisAISchema,
        maxRetries: 3,
        baseDelayMs: 5,
      });
    } catch (err: unknown) {
      if (err instanceof Error && "code" in err) {
        authCode = (err as { code: string }).code;
        authMsg = err.message;
      }
    }
    assert(
      "6 & 11. Invalid API key fails with INVALID_API_KEY, never retries, and strips secret",
      authCode === "INVALID_API_KEY" && authAttempts === 1 && !authMsg.includes(FAKE_SECRET),
      `code=${authCode}, attempts=${authAttempts}`,
    );

    // Health reflects error state without leaking key
    const healthErrRes = await getHealth(makeRequest("http://localhost:3000/api/health"));
    const healthErrJson = await healthErrRes.json();
    const settingsRes = await getSettings(makeRequest("http://localhost:3000/api/settings"));
    const settingsBody = await settingsRes.text();
    const healthBody = JSON.stringify(healthErrJson);
    assert(
      "17b & 18. Health reports providerStatus='error' and zero secret leakage across endpoints",
      healthErrJson.ai?.providerStatus === "error" &&
        healthErrJson.ai?.lastError?.code === "INVALID_API_KEY" &&
        !healthBody.includes(FAKE_SECRET) &&
        !settingsBody.includes(FAKE_SECRET) &&
        !healthBody.includes("mongodb+srv"),
    );

    // Rate limit 429 bounded retry recovery
    let rateAttempts = 0;
    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(async () => {
        rateAttempts += 1;
        if (rateAttempts < 3) {
          throw makeApiError(429, "Rate limit exceeded");
        }
        return {
          choices: [
            {
              message: {
                parsed: {
                  sentiment: "neutral",
                  confidence: 0.78,
                  topics: ["Billing"],
                  keyPhrases: ["invoice timing"],
                  complaints: [],
                  positiveObservations: [],
                },
              },
            },
          ],
        };
      }),
    );
    const rateRecovered = await executeStructuredAI({
      operation: "analyze",
      systemPrompt: "sys",
      userPrompt: "usr",
      schemaName: "test",
      schema: analysisAISchema,
      maxRetries: 2,
      baseDelayMs: 5,
    });
    assert(
      "7 & 10. Rate limit retries with bounded backoff and clears error on success",
      rateRecovered.attempts === 3 && getAIConfig().providerStatus === "live",
    );

    // Network failure exhausted after maxRetries + 1
    let netAttempts = 0;
    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(async () => {
        netAttempts += 1;
        const netErr = new Error("connect ECONNRESET 104.18.0.1");
        netErr.name = "APIConnectionError";
        throw netErr;
      }),
    );
    let netCode = "";
    try {
      await executeStructuredAI({
        operation: "analyze",
        systemPrompt: "sys",
        userPrompt: "usr",
        schemaName: "test",
        schema: analysisAISchema,
        maxRetries: 2,
        baseDelayMs: 5,
      });
    } catch (err: unknown) {
      if (err instanceof Error && "code" in err) {
        netCode = (err as { code: string }).code;
      }
    }
    assert(
      "8. Network failure classified as NETWORK_ERROR and bounded at maxRetries+1",
      netCode === "NETWORK_ERROR" && netAttempts === 3,
      `netCode=${netCode}, netAttempts=${netAttempts}`,
    );

    // Timeout enforcement
    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(
        async (_params, opts) =>
          new Promise((_resolve, reject) => {
            opts?.signal?.addEventListener("abort", () => {
              reject(new Error("aborted"));
            });
          }),
      ),
    );
    let timeoutCode = "";
    try {
      await executeStructuredAI({
        operation: "analyze",
        systemPrompt: "sys",
        userPrompt: "usr",
        schemaName: "test",
        schema: analysisAISchema,
        timeoutMs: 35,
        maxRetries: 0,
        baseDelayMs: 5,
      });
    } catch (err: unknown) {
      if (err instanceof Error && "code" in err) {
        timeoutCode = (err as { code: string }).code;
      }
    }
    assert("9. Request timeout triggers controlled TIMEOUT error", timeoutCode === "TIMEOUT");

    // ---------------------------------------------------------
    // 4. DB Failure Preservation, Partial Batch & Manual/Retry Flows
    // ---------------------------------------------------------
    console.log("\n[4/6] Testing Persistence, Partial Batch Failures & Retry Analysis...");
    const idOk1 = await createIsolatedFeedback("ok1", "Fantastic reliability and fast API!");
    const idFail = await createIsolatedFeedback("fail1", "FAIL_TRIGGER invoice sync stalled");
    const idOk2 = await createIsolatedFeedback("ok2", "Helpful customer support agent!");

    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(async (params) => {
        const messages = (params.messages ?? []) as Array<{ content?: string }>;
        const userText = messages[1]?.content ?? "";
        if (userText.includes("FAIL_TRIGGER")) {
          throw makeApiError(503, `Upstream outage with key ${FAKE_SECRET}`);
        }
        return {
          choices: [
            {
              message: {
                parsed: {
                  sentiment: "positive",
                  confidence: 0.89,
                  topics: ["Reliability"],
                  keyPhrases: ["fast API"],
                  complaints: [],
                  positiveObservations: ["strong reliability"],
                },
              },
            },
          ],
        };
      }),
    );

    const batchRes = await analyzeFeedbackBatch({ ids: [idOk1, idFail, idOk2] });
    const failedDoc = await FeedbackModel.findById(idFail).lean();
    const okDoc1 = await FeedbackModel.findById(idOk1).lean();
    const okDoc2 = await FeedbackModel.findById(idOk2).lean();
    assert(
      "12, 13, 14, 15. Batch preserves completed records while marking failed item with redacted analysisError",
      batchRes.analyzed === 2 &&
        batchRes.failed === 1 &&
        failedDoc?.analysisStatus === "failed" &&
        failedDoc.sentiment === null &&
        Boolean(failedDoc.analysisError) &&
        !String(failedDoc.analysisError).includes(FAKE_SECRET) &&
        okDoc1?.analysisStatus === "completed" &&
        okDoc1.analysisMode === "ai" &&
        okDoc2?.analysisStatus === "completed",
      JSON.stringify(batchRes),
    );

    // Fix provider & verify manual Retry Failed recovers failedDoc
    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(async () => ({
        choices: [
          {
            message: {
              parsed: {
                sentiment: "negative",
                confidence: 0.87,
                topics: ["Billing & invoicing"],
                keyPhrases: ["invoice sync stalled"],
                complaints: ["invoice sync stalled"],
                positiveObservations: [],
              },
            },
          },
        ],
      })),
    );

    const retryRes = await analyzeRoute(
      makeRequest("http://localhost:3000/api/analyze", "POST", { status: "failed" }),
    );
    const retryJson = await retryRes.json();
    const recoveredDoc = await FeedbackModel.findById(idFail).lean();
    assert(
      "19a. Retry Failed recovers failed record in Live AI mode",
      retryRes.status === 200 &&
        retryJson.data?.analyzed >= 1 &&
        recoveredDoc?.analysisStatus === "completed" &&
        recoveredDoc.sentiment === "negative" &&
        !recoveredDoc.analysisError,
    );

    const manualRes = await analyzeRoute(
      makeRequest("http://localhost:3000/api/analyze", "POST", { id: idOk1 }),
    );
    const manualJson = await manualRes.json();
    assert(
      "19b. Manual single Analyze Now works in Live AI mode",
      manualRes.status === 200 &&
        manualJson.data?.analysisStatus === "completed" &&
        manualJson.data?.analysisMode === "ai",
    );

    // ---------------------------------------------------------
    // 5. Summary & Insights: Live Success + Failure No Silent Demo Fallback
    // ---------------------------------------------------------
    console.log("\n[5/6] Testing Live Summaries & Insights + No Silent Demo Fallback...");
    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(async (params) => {
        const formatName = (params.response_format as { json_schema?: { name?: string } })
          ?.json_schema?.name;
        if (formatName === "feedback_summary") {
          return {
            choices: [
              {
                message: {
                  parsed: {
                    title: `Live AI Summary ${tag}`,
                    overview: "Mocked live executive overview grounded in evidence.",
                    positiveExperiences: [{ text: "Fast API reliability", evidenceIds: ["f1"] }],
                    complaints: [{ text: "Invoice sync delay", evidenceIds: ["f2"] }],
                    customerNeeds: [{ text: "Faster sync feedback", evidenceIds: ["f2"] }],
                    recommendedActions: [{ text: "Add webhook retry monitor", evidenceIds: ["f2"] }],
                  },
                },
              },
            ],
          };
        }
        return {
          choices: [
            {
              message: {
                parsed: {
                  title: `Live AI Insights ${tag}`,
                  executiveSummary: "Mocked live strategic insight executive summary.",
                  keyFindings: [
                    { title: "Reliability Lead", detail: "Strong positive API score.", evidenceIds: ["f1"] },
                  ],
                  recurringProblems: [
                    { problem: "Invoice sync lag", impact: "Delays finance reconciliation", evidenceIds: ["f2"] },
                  ],
                  customerNeeds: [{ need: "Real-time sync status", evidenceIds: ["f2"] }],
                  trends: [{ trend: "API usage growth", evidenceIds: ["f1"] }],
                  recommendations: [
                    {
                      action: "Harden invoice sync worker",
                      rationale: "Reduces failed invoice retries",
                      priority: "high",
                      evidenceIds: ["f2"],
                    },
                  ],
                },
              },
            },
          ],
        };
      }),
    );

    const liveSumRes = await summaryRoute(
      makeRequest("http://localhost:3000/api/summary", "POST", {
        mode: "ids",
        ids: [idOk1, idFail],
      }),
    );
    const liveSumJson = await liveSumRes.json();
    if (liveSumJson.data?.id) createdReportIds.push(liveSumJson.data.id);
    assert(
      "20a. Summary endpoint succeeds in Live Mode with analysisMode='ai'",
      liveSumRes.ok && liveSumJson.data?.analysisMode === "ai",
    );

    const liveInsRes = await insightsRoute(
      makeRequest("http://localhost:3000/api/insights", "POST", { range: "7d" }),
    );
    const liveInsJson = await liveInsRes.json();
    if (liveInsJson.data?.report?.id) createdReportIds.push(liveInsJson.data.report.id);
    assert(
      "20b. Insights endpoint succeeds in Live Mode with analysisMode='ai'",
      liveInsRes.ok && liveInsJson.data?.report?.analysisMode === "ai",
    );

    // Crucial Phase 6 requirement: failing OpenAI MUST NOT silently degrade into Demo Mode report!
    setOpenAIClientFactoryForTesting(() =>
      createMockOpenAIClient(async () => {
        throw makeApiError(401, "Invalid OpenAI credentials");
      }),
    );
    const countBeforeFail = await ReportModel.countDocuments();
    const failSumRes = await summaryRoute(
      makeRequest("http://localhost:3000/api/summary", "POST", {
        mode: "ids",
        ids: [idOk1, idFail],
      }),
    );
    const failInsRes = await insightsRoute(
      makeRequest("http://localhost:3000/api/insights", "POST", { range: "7d" }),
    );
    const countAfterFail = await ReportModel.countDocuments();
    assert(
      "20c. Failed Live Summary & Insights fail explicitly (no silent Demo Mode fallback or false report)",
      !failSumRes.ok && !failInsRes.ok && countAfterFail === countBeforeFail,
      `sumStatus=${failSumRes.status}, insStatus=${failInsRes.status}, reportsDelta=${countAfterFail - countBeforeFail}`,
    );

    // Verify unused helper import not flagged: direct analyzeFeedbackById failure keeps DB safe
    let singleThrow = false;
    try {
      await analyzeFeedbackById(idOk2);
    } catch {
      singleThrow = true;
    }
    const afterSingleFail = await FeedbackModel.findById(idOk2).lean();
    assert(
      "12b. Single live analysis failure marks status='failed' cleanly",
      singleThrow && afterSingleFail?.analysisStatus === "failed",
    );

    // ---------------------------------------------------------
    // 6. Optional Live Smoke Test (Only if real env key existed originally)
    // ---------------------------------------------------------
    if (originalApiKey?.trim() && !isPlaceholderApiKey(originalApiKey)) {
      console.log("\n[6/6] Running Controlled Live OpenAI Smoke Test...");
      process.env.OPENAI_API_KEY = originalApiKey;
      resetAIProviderStateForTesting();
      const liveId = await createIsolatedFeedback("real-live", "Customer praised fast checkout flow.");
      const realResult = await analyzeFeedbackById(liveId);
      assert(
        "Live OpenAI smoke test returned valid structure in ai mode",
        realResult.analysisStatus === "completed" &&
          realResult.analysisMode === "ai" &&
          realResult.confidence !== null,
      );
    } else {
      console.log("\n[6/6] Optional Live OpenAI Smoke Test skipped (OPENAI_API_KEY not configured in environment).");
    }
  } finally {
    console.log("\nCleaning up Phase 6 Live AI isolated test artifacts...");
    if (originalApiKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = originalApiKey;
    }
    resetAIProviderStateForTesting();

    if (createdReportIds.length > 0) {
      await ReportModel.deleteMany({ _id: { $in: createdReportIds } });
    }
    if (createdFeedbackIds.length > 0) {
      await FeedbackModel.deleteMany({ _id: { $in: createdFeedbackIds } });
    }
    if (originalSettings) {
      await SettingsModel.findOneAndUpdate(
        { key: "default" },
        {
          $set: {
            autoAnalyze: originalSettings.autoAnalyze,
            analysisBatchSize: originalSettings.analysisBatchSize,
            confidenceThreshold: originalSettings.confidenceThreshold,
          },
        },
      );
    } else {
      await SettingsModel.deleteOne({ key: "default" });
    }

    const finalCounts = {
      feedback: await FeedbackModel.countDocuments(),
      seedFeedback: await FeedbackModel.countDocuments({ isSeed: true }),
      reports: await ReportModel.countDocuments(),
    };
    console.log(
      `Final MongoDB counts: feedback=${finalCounts.feedback}, seed=${finalCounts.seedFeedback}, reports=${finalCounts.reports}`,
    );
    assert(
      "MongoDB Atlas counts match pre-test baseline (zero leakage)",
      finalCounts.feedback === initialCounts.feedback &&
        finalCounts.seedFeedback === initialCounts.seedFeedback &&
        finalCounts.reports === initialCounts.reports,
      `before=${JSON.stringify(initialCounts)}, after=${JSON.stringify(finalCounts)}`,
    );

    await mongoose.disconnect();
  }

  console.log("\n==================================================");
  console.log(`🏁 Phase 6 Live AI Suite Complete: ${passed} passed, ${failed} failed.`);
  console.log("==================================================");

  if (failed > 0) {
    process.exitCode = 1;
  }
}

runPhase6LiveAITests().catch(async (err) => {
  console.error("❌ Phase 6 Live AI suite fatal error:", err);
  resetAIProviderStateForTesting();
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
