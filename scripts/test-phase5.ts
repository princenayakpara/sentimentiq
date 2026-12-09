import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });

import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db/mongoose";
import { FeedbackModel } from "../src/lib/models/feedback";
import { ReportModel } from "../src/lib/models/report";
import { SettingsModel } from "../src/lib/models/settings";
import { createDedupeKey } from "../src/lib/services/dedupe";
import { GET as getFeedbackList, POST as createFeedback } from "../src/app/api/feedback/route";
import { GET as getFeedbackDetail } from "../src/app/api/feedback/[id]/route";
import { POST as analyzeRoute } from "../src/app/api/analyze/route";
import { POST as generateSummaryRoute } from "../src/app/api/summary/route";
import { GET as getReportsList } from "../src/app/api/reports/route";
import { GET as getReportDetail } from "../src/app/api/reports/[id]/route";
import { GET as getAnalytics } from "../src/app/api/analytics/route";
import { GET as getTopics } from "../src/app/api/topics/route";
import { GET as getHealth } from "../src/app/api/health/route";

function makeRequest(
  url: string,
  method = "GET",
  body?: unknown,
  ip = "127.0.0.55",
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

async function runPhase5Tests() {
  console.log("==================================================");
  console.log("🧪 SentimentIQ Phase 5 Frontend-Backend Integration Test Suite");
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

  const createdFeedbackIds: string[] = [];
  const createdReportIds: string[] = [];
  const originalSettings = await SettingsModel.findOne({ key: "default" }).lean();
  const uniqueTag = `p5-${Date.now()}`;

  try {
    // Ensure deterministic isolated feedback creation (autoAnalyze off during fixture setup)
    await SettingsModel.findOneAndUpdate(
      { key: "default" },
      { $set: { autoAnalyze: false, analysisBatchSize: 2, confidenceThreshold: 0.65 } },
      { upsert: true, returnDocument: "after" },
    );

    const dayA = "2026-01-12";
    const dayB = "2026-01-15";
    const dayC = "2026-01-20";

    // Create 3 isolated pending feedback records across different dates & channels
    const fixtures = [
      {
        text: `Phase5 (${uniqueTag}) checkout billing error prevented payment completion on mobile`,
        source: "support",
        rating: 2,
        submittedAt: `${dayA}T10:00:00.000Z`,
      },
      {
        text: `Phase5 (${uniqueTag}) onboarding checklist saved our customer team hours of setup`,
        source: "survey",
        rating: 5,
        submittedAt: `${dayB}T12:00:00.000Z`,
      },
      {
        text: `Phase5 (${uniqueTag}) dashboard analytics latency during CSV export spikes`,
        source: "email",
        rating: 3,
        submittedAt: `${dayC}T14:00:00.000Z`,
      },
    ];

    for (const f of fixtures) {
      const res = await createFeedback(
        makeRequest("http://localhost:3000/api/feedback", "POST", f),
      );
      const json = await res.json();
      assert(
        `Fixture created (${f.source}, ${f.submittedAt.slice(0, 10)})`,
        res.status === 201 && Boolean(json.data?.id),
        JSON.stringify(json),
      );
      if (json.data?.id) createdFeedbackIds.push(json.data.id);
    }

    // ---------------------------------------------------------
    // 1. Combined Feedback Date + Search + Source + Status Filters
    // ---------------------------------------------------------
    console.log("\n[1/8] Testing Combined Feedback Date & Multi-Filters...");
    const dateFilterRes = await getFeedbackList(
      makeRequest(
        `http://localhost:3000/api/feedback?search=${encodeURIComponent(uniqueTag)}&from=${dayA}&to=${dayB}&source=survey&status=pending`,
      ),
    );
    const dateFilterJson = await dateFilterRes.json();
    assert(
      "Combined search + from + to + source + status returns exact matching record",
      dateFilterRes.status === 200 &&
        dateFilterJson.data?.items?.length === 1 &&
        dateFilterJson.data.items[0].id === createdFeedbackIds[1],
      JSON.stringify(dateFilterJson),
    );

    const invalidDateRes = await getFeedbackList(
      makeRequest(
        `http://localhost:3000/api/feedback?search=${encodeURIComponent(uniqueTag)}&from=${dayC}&to=${dayA}`,
      ),
    );
    assert(
      "Out-of-order date range yields 0 items cleanly or clear validation",
      invalidDateRes.status === 200 || invalidDateRes.status === 400,
    );

    // ---------------------------------------------------------
    // 2. Bulk Analyze Selected & Batch Size Respect
    // ---------------------------------------------------------
    console.log("\n[2/8] Testing Bulk Analyze Selected...");
    const selectedIds = createdFeedbackIds.slice(0, 2);
    const bulkRes = await analyzeRoute(
      makeRequest("http://localhost:3000/api/analyze", "POST", { ids: selectedIds }),
    );
    const bulkJson = await bulkRes.json();
    assert(
      "Bulk analyze selected succeeds for selected IDs",
      bulkRes.status === 200 &&
        bulkJson.data?.analyzed === 2 &&
        bulkJson.data?.failed === 0,
      JSON.stringify(bulkJson),
    );

    // ---------------------------------------------------------
    // 3 & 4 & 5. Feedback Detail Update, Failed Error Diagnostic & Retry Failed
    // ---------------------------------------------------------
    console.log("\n[3/8] Testing Feedback Detail & Retry Failed Flow...");
    const detailAfterAnalyzeRes = await getFeedbackDetail(
      makeRequest(`http://localhost:3000/api/feedback/${createdFeedbackIds[0]}`),
      { params: Promise.resolve({ id: createdFeedbackIds[0] }) },
    );
    const detailAfterAnalyze = (await detailAfterAnalyzeRes.json()).data;
    assert(
      "Detail endpoint reflects updated sentiment, confidence, topics, and completed status",
      detailAfterAnalyzeRes.status === 200 &&
        detailAfterAnalyze.analysisStatus === "completed" &&
        typeof detailAfterAnalyze.sentiment === "string" &&
        typeof detailAfterAnalyze.confidence === "number" &&
        Array.isArray(detailAfterAnalyze.topics),
      JSON.stringify(detailAfterAnalyze),
    );

    // Create an isolated failed record to simulate failed analysis + Retry Failed
    const failedDate = new Date(`${dayC}T15:00:00.000Z`);
    const failedText = `Phase5 (${uniqueTag}) simulated timeout failure on export gateway`;
    const failedDoc = await FeedbackModel.create({
      text: failedText,
      source: "chat",
      rating: 1,
      submittedAt: failedDate,
      analysisStatus: "failed",
      analysisError: "Upstream rate limit timeout (simulated Phase 5 test)",
      isSeed: false,
      dedupeKey: createDedupeKey({
        text: failedText,
        source: "chat",
        submittedAt: failedDate,
      }),
    });
    createdFeedbackIds.push(failedDoc._id.toString());

    const failedDetailRes = await getFeedbackDetail(
      makeRequest(`http://localhost:3000/api/feedback/${failedDoc._id.toString()}`),
      { params: Promise.resolve({ id: failedDoc._id.toString() }) },
    );
    const failedDetailJson = await failedDetailRes.json();
    assert(
      "Failed feedback detail exposes analysisError cleanly",
      failedDetailRes.status === 200 &&
        failedDetailJson.data?.analysisStatus === "failed" &&
        failedDetailJson.data?.analysisError?.includes("Upstream rate limit timeout"),
      JSON.stringify(failedDetailJson),
    );

    // Check notifications / health counts reflect pending + failed accurately BEFORE retrying
    const healthBeforeRetry = await getHealth(makeRequest("http://localhost:3000/api/health"));
    const healthJson = await healthBeforeRetry.json();
    assert(
      "Health API returns live pending & failed counts without leaking connection URIs",
      healthBeforeRetry.status === 200 &&
        typeof healthJson.counts?.pending === "number" &&
        healthJson.counts.pending >= 1 &&
        typeof healthJson.counts?.failed === "number" &&
        healthJson.counts.failed >= 1 &&
        !JSON.stringify(healthJson).includes("mongodb+srv"),
      JSON.stringify(healthJson),
    );

    // Trigger Retry Failed (`status: "failed"`)
    const retryFailedRes = await analyzeRoute(
      makeRequest("http://localhost:3000/api/analyze", "POST", { status: "failed" }),
    );
    const retryFailedJson = await retryFailedRes.json();
    assert(
      "Retry Failed recovers simulated failed item to completed",
      retryFailedRes.status === 200 && retryFailedJson.data?.analyzed >= 1,
      JSON.stringify(retryFailedJson),
    );

    const recoveredDoc = await FeedbackModel.findById(failedDoc._id).lean();
    assert(
      "Recovered failed record now has completed status and cleared error",
      recoveredDoc?.analysisStatus === "completed" && !recoveredDoc.analysisError,
    );

    // ---------------------------------------------------------
    // 6, 7, 8, 9. Summary Custom Range, Selected IDs Mode, Citations, & Safe CSV Export
    // ---------------------------------------------------------
    console.log("\n[4/8] Testing Summary Custom Range, Selected IDs, Citations & Export...");
    const customSummaryRes = await generateSummaryRoute(
      makeRequest("http://localhost:3000/api/summary", "POST", {
        mode: "range",
        from: dayA,
        to: dayC,
      }),
    );
    const customSummaryJson = await customSummaryRes.json();
    if (customSummaryJson.data?.id) {
      createdReportIds.push(customSummaryJson.data.id);
    }
    assert(
      "Custom date-range summary succeeds and persists report",
      customSummaryRes.ok &&
        Boolean(customSummaryJson.data?.id) &&
        typeof customSummaryJson.data?.summary === "string",
      JSON.stringify(customSummaryJson),
    );

    const idsSummaryRes = await generateSummaryRoute(
      makeRequest("http://localhost:3000/api/summary", "POST", {
        mode: "ids",
        ids: [createdFeedbackIds[0], createdFeedbackIds[1]],
      }),
    );
    const idsSummaryJson = await idsSummaryRes.json();
    const idsReportId = idsSummaryJson.data?.id as string | undefined;
    if (idsReportId) {
      createdReportIds.push(idsReportId);
    }
    assert(
      "Selected-feedback summary mode ('ids') generates saved report",
      idsSummaryRes.ok &&
        Boolean(idsReportId) &&
        Array.isArray(idsSummaryJson.data?.supportingFeedbackIds) &&
        idsSummaryJson.data.supportingFeedbackIds.length > 0,
      JSON.stringify(idsSummaryJson),
    );

    const emptyIdsSummaryRes = await generateSummaryRoute(
      makeRequest("http://localhost:3000/api/summary", "POST", {
        mode: "ids",
        ids: [],
      }),
    );
    assert(
      "Empty selected-feedback summary rejects with 400 validation error",
      emptyIdsSummaryRes.status === 400,
    );

    if (idsReportId) {
      const reportDetailRes = await getReportDetail(
        makeRequest(`http://localhost:3000/api/reports/${idsReportId}`),
        { params: Promise.resolve({ id: idsReportId }) },
      );
      const reportDetailJson = await reportDetailRes.json();
      assert(
        "Report detail resolves navigable supportingFeedback citations",
        reportDetailRes.status === 200 &&
          Array.isArray(reportDetailJson.data?.supportingFeedback) &&
          reportDetailJson.data.supportingFeedback.length > 0 &&
          Boolean(reportDetailJson.data.supportingFeedback[0]?.id),
        JSON.stringify(reportDetailJson),
      );

      const reportCsvRes = await getReportDetail(
        makeRequest(`http://localhost:3000/api/reports/${idsReportId}?export=csv`),
        { params: Promise.resolve({ id: idsReportId }) },
      );
      const reportCsvBody = await reportCsvRes.text();
      assert(
        "Report CSV export returns downloadable CSV attachment",
        reportCsvRes.status === 200 &&
          (reportCsvRes.headers.get("content-type") ?? "").includes("text/csv") &&
          reportCsvBody.includes("Summary"),
      );
    }

    // ---------------------------------------------------------
    // 10. Dashboard Source Breakdown Analytics
    // ---------------------------------------------------------
    console.log("\n[5/8] Testing Dashboard Source Breakdown Analytics...");
    const analyticsAllRes = await getAnalytics(
      makeRequest("http://localhost:3000/api/analytics?range=all"),
    );
    const analyticsAllJson = await analyticsAllRes.json();
    const sourcesArray = Array.isArray(analyticsAllJson.sources)
      ? (analyticsAllJson.sources as Array<{ source: string; count: number }>)
      : [];
    const totalFromSources = sourcesArray.reduce((sum, item) => sum + item.count, 0);
    assert(
      "Dashboard analytics returns non-empty sources breakdown summing to total feedback",
      analyticsAllRes.status === 200 &&
        sourcesArray.length > 0 &&
        totalFromSources === analyticsAllJson.stats?.total,
      `sources=${sourcesArray.length}, sourceSum=${totalFromSources}, statsTotal=${analyticsAllJson.stats?.total}`,
    );

    // ---------------------------------------------------------
    // 11. Live Global Search (Feedback + Topics)
    // ---------------------------------------------------------
    console.log("\n[6/8] Testing Live Global Search Queries...");
    const liveSearchRes = await getFeedbackList(
      makeRequest(
        `http://localhost:3000/api/feedback?search=${encodeURIComponent(uniqueTag)}&limit=6`,
      ),
    );
    const liveSearchJson = await liveSearchRes.json();
    assert(
      "Live feedback search finds matching records quickly",
      liveSearchRes.status === 200 && liveSearchJson.data?.items?.length >= 3,
      JSON.stringify(liveSearchJson),
    );

    const topicsSearchRes = await getTopics(
      makeRequest("http://localhost:3000/api/topics?range=all"),
    );
    const topicsSearchJson = await topicsSearchRes.json();
    assert(
      "Topics search index returns real aggregated topics",
      topicsSearchRes.status === 200 &&
        Array.isArray(topicsSearchJson.data?.topics) &&
        topicsSearchJson.data.topics.length > 0,
    );

    // ---------------------------------------------------------
    // 12. Live Notifications Feeds (Reports + Health)
    // ---------------------------------------------------------
    console.log("\n[7/8] Testing Live Notifications Feed Sources...");
    const notifReportsRes = await getReportsList(
      makeRequest("http://localhost:3000/api/reports"),
    );
    const notifReportsJson = await notifReportsRes.json();
    assert(
      "Reports list endpoint serves real saved reports for NotificationsPopover",
      notifReportsRes.status === 200 &&
        Array.isArray(notifReportsJson.data?.items) &&
        notifReportsJson.data.items.some((r: { id: string }) =>
          createdReportIds.includes(r.id),
        ),
    );
  } finally {
    console.log("\n[8/8] Cleaning up Phase 5 isolated test fixtures...");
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
      "MongoDB Atlas record counts match pre-test baseline (zero leakage)",
      finalCounts.feedback === initialCounts.feedback &&
        finalCounts.seedFeedback === initialCounts.seedFeedback &&
        finalCounts.reports === initialCounts.reports,
      `before=${JSON.stringify(initialCounts)}, after=${JSON.stringify(finalCounts)}`,
    );

    await mongoose.disconnect();
  }

  console.log("\n==================================================");
  console.log(`🏁 Phase 5 Suite Complete: ${passed} passed, ${failed} failed.`);
  console.log("==================================================");

  if (failed > 0) {
    process.exitCode = 1;
  }
}

runPhase5Tests().catch(async (err) => {
  console.error("❌ Phase 5 test suite fatal error:", err);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
