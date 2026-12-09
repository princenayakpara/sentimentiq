import { config } from "dotenv";
config({ path: ".env.local" });

import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "../src/lib/models/feedback";
import { ReportModel } from "../src/lib/models/report";
import { analyzeFeedbackById } from "../src/lib/ai/analyze";
import { topicSummaries, complaintGroups } from "../src/lib/analytics/facts";
import { generateSummaryReport } from "../src/lib/ai/summary";
import { generateBusinessInsights } from "../src/lib/ai/insights";
import { validateCsvData, commitImportRows } from "../src/lib/services/import";
import { createDedupeKey } from "../src/lib/services/dedupe";

async function runE2E() {
  console.log("==================================================");
  console.log("🚀 SentimentIQ Full End-to-End Regression Suite");
  console.log("==================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, msg: string) {
    if (condition) {
      console.log(`  ✅ [PASS] ${msg}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${msg}`);
      failed++;
    }
  }

  let connected = false;
  let createdDocId: string | null = null;
  let summaryReportId: string | null = null;
  let insightReportId: string | null = null;
  const runTag = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  try {
    // 1. Database Connection
    console.log("\n[1/7] Testing MongoDB Atlas Connection...");
    await connectToDatabase();
    connected = true;
    assert(true, "Successfully connected to MongoDB Atlas");

    // 2. Feedback Ingestion & Deduplication
    console.log("\n[2/7] Testing Feedback Ingestion & Deduplication...");
    const sampleText =
      `The customer sentiment intelligence dashboard saves our team 5 hours every week. ${runTag}`;
    const dedupeKey = createDedupeKey({
      text: sampleText,
      source: "support",
      submittedAt: new Date("2026-11-20"),
    });

    const createdDoc = await FeedbackModel.create({
      text: sampleText,
      source: "support",
      rating: 5,
      submittedAt: new Date("2026-11-20"),
      sentiment: null,
      analysisStatus: "pending",
      isSeed: false,
      dedupeKey,
    });
    createdDocId = createdDoc._id.toString();

    assert(Boolean(createdDoc._id), "Created single feedback item");

    // Verify unique duplicate prevention
    let dupCaught = false;
    try {
      await FeedbackModel.create({
        text: sampleText,
        source: "support",
        rating: 5,
        submittedAt: new Date("2026-11-20"),
        dedupeKey,
      });
    } catch {
      dupCaught = true;
    }
    assert(dupCaught, "Deduplication index correctly rejected duplicate record");

    // 3. AI Sentiment Analysis
    console.log("\n[3/7] Testing AI Sentiment Analysis...");
    const analyzed = await analyzeFeedbackById(createdDocId);
    assert(analyzed.analysisStatus === "completed", "Analysis status set to completed");
    assert(Boolean(analyzed.sentiment), `Classified sentiment: ${analyzed.sentiment}`);
    assert(typeof analyzed.confidence === "number", `Confidence score: ${analyzed.confidence}`);
    assert(Array.isArray(analyzed.topics) && analyzed.topics.length > 0, "Extracted topics array");

    // 4. Topic Discovery & Complaint Aggregation
    console.log("\n[4/7] Testing Topic Discovery & Complaints Grouping...");
    const allFeedback = await FeedbackModel.find().limit(30).lean<FeedbackLean[]>();
    const topics = topicSummaries(allFeedback, 5);
    const complaints = complaintGroups(allFeedback, 5);
    assert(topics.length > 0, `Discovered ${topics.length} recurring feedback topics`);
    assert(complaints.length > 0, `Aggregated ${complaints.length} recurring complaints`);

    // 5. Executive Summary Generation
    console.log("\n[5/7] Testing Executive Summary Generation...");
    const summaryReport = await generateSummaryReport({
      feedback: allFeedback,
      from: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
      to: new Date(),
    });
    summaryReportId = summaryReport.id ?? null;
    assert(Boolean(summaryReport.id), "Executive summary generated and persisted");
    assert(summaryReport.type === "summary", "Report type confirmed as 'summary'");
    assert(
      summaryReport.supportingFeedbackIds.length > 0,
      "Supporting evidence citations included",
    );

    // 6. Strategic Business Insights Generation
    console.log("\n[6/7] Testing Strategic Business Insights Generation...");
    const insightReport = await generateBusinessInsights({
      feedback: allFeedback,
      from: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
      to: new Date(),
      focus: "Enterprise billing transparency and mobile stability",
    });
    insightReportId = insightReport.id ?? null;
    assert(Boolean(insightReport.id), "Business insight report generated");
    assert(insightReport.type === "insight", "Report type confirmed as 'insight'");
    assert(insightReport.keyFindings.length > 0, "Key diagnostic findings present");
    assert(insightReport.recommendations.length > 0, "Prioritized action items generated");

    // 7. CSV Import Processing
    console.log("\n[7/7] Testing CSV Import Pipeline...");
    const csvRaw = `text,source,rating,date
"Intuitive navigation and snappy UI performance.",survey,5,2026-11-21
"Billing breakdown lacks line-item detail on sales tax.",email,2,2026-11-21`;
    const valRes = await validateCsvData(csvRaw);
    assert(valRes.validCount === 2, "CSV validator approved 2 clean rows");

    const commitRes = await commitImportRows(
      valRes.rows.filter((r) => r.status === "valid"),
      runTag,
    );
    assert(commitRes.importedCount === 2, "Batch ingestion committed 2 rows");
  } finally {
    if (connected) {
      try {
        console.log("\nCleaning up test artifacts...");
        if (createdDocId) await FeedbackModel.deleteOne({ _id: createdDocId });
        await FeedbackModel.deleteMany({ importBatchId: runTag });
        if (summaryReportId) await ReportModel.deleteOne({ _id: summaryReportId });
        if (insightReportId) await ReportModel.deleteOne({ _id: insightReportId });
        console.log("  🧹 Temporary test documents cleaned up.");
      } finally {
        await mongoose.disconnect();
      }
    }
  }

  console.log("\n==================================================");
  console.log(`E2E Suite Results: ${passed} Passed, ${failed} Failed`);
  console.log("==================================================");

  if (failed > 0) {
    process.exitCode = 1;
  }
}

runE2E().catch((err) => {
  console.error("E2E Test Failure:", err);
  process.exitCode = 1;
});
