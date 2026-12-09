import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });

import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "../src/lib/models/feedback";
import { ReportModel } from "../src/lib/models/report";
import { analyzeFeedbackById } from "../src/lib/ai/analyze";
import { generateSummaryReport } from "../src/lib/ai/summary";
import { topicSummaries, complaintGroups } from "../src/lib/analytics/facts";
import { createDedupeKey } from "../src/lib/services/dedupe";

async function testPhase6() {
  console.log("==================================================");
  console.log("🧪 Phase 6 AI Sentiment, Topics & Summary Test");
  console.log("==================================================");

  let passed = 0;
  let failed = 0;

  function assert(name: string, condition: boolean, details?: string) {
    if (condition) {
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${name}${details ? ` - ${details}` : ""}`);
      failed++;
    }
  }

  const runTag = `phase6_test_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const createdFeedbackIds: string[] = [];
  const createdReportIds: string[] = [];
  let connected = false;

  try {
    console.log("[step 0] Connecting to MongoDB Atlas...");
    await connectToDatabase();
    connected = true;
    console.log("[step 0] Connected.");

    // Seed dedicated isolated test feedback records (never touch isSeed records)
    const now = new Date();
    const posText = `The dashboard analytics are blazing fast and our team loves the intuitive workflow! [${runTag}]`;
    const negText = `The CSV export is broken and crashes with a frustrating error on billing invoices. [${runTag}]`;
    const neuText = `Submitted a standard inquiry regarding account documentation details. [${runTag}]`;

    console.log("[step 1] Inserting isolated test feedback records...");
    const testDocs = await FeedbackModel.insertMany([
      {
        text: posText,
        source: "survey",
        rating: 5,
        submittedAt: now,
        analysisStatus: "pending",
        isSeed: false,
        importBatchId: runTag,
        dedupeKey: createDedupeKey({ text: posText, source: "survey", submittedAt: now }),
      },
      {
        text: negText,
        source: "support",
        rating: 1,
        submittedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        analysisStatus: "pending",
        isSeed: false,
        importBatchId: runTag,
        dedupeKey: createDedupeKey({
          text: negText,
          source: "support",
          submittedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        }),
      },
      {
        text: neuText,
        source: "email",
        rating: 3,
        submittedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
        analysisStatus: "pending",
        isSeed: false,
        importBatchId: runTag,
        dedupeKey: createDedupeKey({
          text: neuText,
          source: "email",
          submittedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
        }),
      },
    ]);

    for (const doc of testDocs) {
      createdFeedbackIds.push(doc._id.toString());
    }
    console.log(`[step 1] Inserted ${createdFeedbackIds.length} isolated test records.`);

    // Test 1: Single feedback analysis across positive, negative, and neutral isolated items
    console.log("\n1. Testing Sentiment Analysis Engine...");
    const posAnalyzed = await analyzeFeedbackById(createdFeedbackIds[0]);
    const negAnalyzed = await analyzeFeedbackById(createdFeedbackIds[1]);
    const neuAnalyzed = await analyzeFeedbackById(createdFeedbackIds[2]);

    assert(
      "Analysis completed",
      posAnalyzed.analysisStatus === "completed" &&
        negAnalyzed.analysisStatus === "completed" &&
        neuAnalyzed.analysisStatus === "completed",
    );
    assert(
      "Sentiment classified (pos/neg/neu)",
      posAnalyzed.sentiment === "positive" &&
        negAnalyzed.sentiment === "negative" &&
        neuAnalyzed.sentiment === "neutral",
      `pos=${posAnalyzed.sentiment}, neg=${negAnalyzed.sentiment}, neu=${neuAnalyzed.sentiment}`,
    );
    assert(
      "Confidence score present (0-1)",
      [posAnalyzed.confidence, negAnalyzed.confidence, neuAnalyzed.confidence].every(
        (c) => typeof c === "number" && c >= 0 && c <= 1,
      ),
    );
    assert(
      "Topics array extracted",
      Array.isArray(posAnalyzed.topics) &&
        posAnalyzed.topics.length > 0 &&
        Array.isArray(negAnalyzed.topics) &&
        negAnalyzed.topics.length > 0,
    );

    // Test 2: Topic Analysis & Frequency Clustering using only isolated test records
    console.log("\n2. Testing Topic Discovery & Aggregation...");
    const testFeedback = await FeedbackModel.find({
      _id: { $in: createdFeedbackIds },
    }).lean<FeedbackLean[]>();

    const topics = topicSummaries(testFeedback, 10);
    const complaints = complaintGroups(testFeedback, 5);

    assert("Topics clustered from feedback", topics.length > 0, `Discovered ${topics.length} topics`);
    assert(
      "Recurring complaints grouped",
      complaints.length > 0,
      `Grouped ${complaints.length} complaints`,
    );

    // Test 3: Executive Summary Generation
    console.log("\n3. Testing Executive Summary Generation...");
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const summaryReport = await generateSummaryReport({
      feedback: testFeedback,
      from: thirtyDaysAgo,
      to: now,
    });
    if (summaryReport.id) {
      createdReportIds.push(summaryReport.id);
    }

    assert("Summary report created", Boolean(summaryReport.id));
    assert("Summary text narrative generated", summaryReport.summary.length > 50);
    assert(
      "Sentiment breakdown included",
      typeof summaryReport.sentimentBreakdown.positive === "number" &&
        typeof summaryReport.sentimentBreakdown.negative === "number" &&
        typeof summaryReport.sentimentBreakdown.neutral === "number",
    );
    assert(
      "Supporting feedback citations included",
      Array.isArray(summaryReport.supportingFeedbackIds) &&
        summaryReport.supportingFeedbackIds.length > 0,
    );
  } finally {
    if (connected) {
      try {
        console.log("\n[cleanup] Removing temporary Phase 6 records...");
        const deletedReports =
          createdReportIds.length > 0
            ? await ReportModel.deleteMany({ _id: { $in: createdReportIds } })
            : { deletedCount: 0 };

        const deletedFeedback =
          createdFeedbackIds.length > 0
            ? await FeedbackModel.deleteMany({
                $or: [{ _id: { $in: createdFeedbackIds } }, { importBatchId: runTag }],
              })
            : await FeedbackModel.deleteMany({ importBatchId: runTag });

        console.log(
          `[cleanup] Deleted ${deletedReports.deletedCount} report(s) and ${deletedFeedback.deletedCount} feedback record(s).`,
        );
      } finally {
        console.log("[cleanup] Closing MongoDB connection...");
        await mongoose.disconnect();
        console.log("[cleanup] MongoDB connection closed.");
      }
    }
  }

  console.log("\n==================================================");
  console.log(`Phase 6 Summary: ${passed} Passed, ${failed} Failed`);
  console.log("==================================================");

  if (failed > 0) {
    process.exitCode = 1;
  }
}

testPhase6().catch((err) => {
  console.error("Phase 6 Test Failure:", err);
  process.exitCode = 1;
});
