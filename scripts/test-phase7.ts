import { config } from "dotenv";
config({ path: ".env.local" });

import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "../src/lib/models/feedback";
import { ReportModel } from "../src/lib/models/report";
import { generateBusinessInsights } from "../src/lib/ai/insights";

async function run() {
  console.log("==================================================");
  console.log("🧪 Phase 7 Business Insights & Reports Test");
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
  let reportId: string | null = null;

  try {
    await connectToDatabase();
    connected = true;

    const feedback = await FeedbackModel.find().limit(15).lean<FeedbackLean[]>();
    assert(feedback.length > 0, "Loaded feedback items from database");

    console.log("\n1. Testing Business Insights Generation...");
    const from = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    const to = new Date();

    const report = await generateBusinessInsights({
      feedback,
      from,
      to,
      focus: "Product onboarding and performance latency",
    });
    reportId = report.id ?? null;

    assert(Boolean(report.id), "Report created with ID");
    assert(report.type === "insight", "Report type is 'insight'");
    assert(report.keyFindings.length > 0, "Diagnostic key findings present");
    assert(report.recommendations.length > 0, "Prioritized recommendations generated");
    assert(report.supportingFeedbackIds.length > 0, "Supporting customer citations linked");

    console.log("\n2. Testing Report Retrieval & Persistence...");
    const retrieved = await ReportModel.findById(report.id).lean();
    assert(Boolean(retrieved), "Report persists in MongoDB Atlas");
    assert(retrieved?.type === "insight", "Retrieved report has matching type");
  } finally {
    if (connected) {
      try {
        if (reportId) {
          await ReportModel.deleteOne({ _id: reportId });
          console.log("  🧹 Cleaned up temporary test report.");
        }
      } finally {
        await mongoose.disconnect();
      }
    }
  }

  console.log("\n==================================================");
  console.log(`Phase 7 Summary: ${passed} Passed, ${failed} Failed`);
  console.log("==================================================");

  if (failed > 0) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
