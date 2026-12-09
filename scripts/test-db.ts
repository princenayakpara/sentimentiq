import { config } from "dotenv";
import { resolve } from "node:path";

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), ".env.local") });

import mongoose from "mongoose";
import { connectToDatabase, checkDatabaseConnection } from "../src/lib/db/mongoose";
import { FeedbackModel } from "../src/lib/models/feedback";
import { ReportModel } from "../src/lib/models/report";
import { SettingsModel } from "../src/lib/models/settings";
import { createDedupeKey } from "../src/lib/services/dedupe";

async function runDatabaseTests() {
  console.log("==================================================");
  console.log("🧪 SentimentIQ Phase 4: Database Operations Test");
  console.log("==================================================");

  let passed = 0;
  let failed = 0;
  let createdFeedbackId: string | null = null;

  function assert(name: string, condition: boolean, details?: string) {
    if (condition) {
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${name}${details ? ` - ${details}` : ""}`);
      failed++;
    }
  }

  try {
    // Test 1: Connectivity & Ping
    console.log("\n1. Testing Database Connectivity...");
    const health = await checkDatabaseConnection();
    assert("MongoDB Atlas Ping", health.status === "connected", health.message);

    await connectToDatabase();
    await FeedbackModel.createIndexes();
    await ReportModel.createIndexes();
    await SettingsModel.createIndexes();

    // Test 2: Model Compilation & Schema Validation
    console.log("\n2. Verifying Mongoose Models & Schemas...");
    assert("FeedbackModel defined", typeof FeedbackModel.create === "function");
    assert("ReportModel defined", typeof ReportModel.create === "function");
    assert("SettingsModel defined", typeof SettingsModel.create === "function");

    // Test 3: CRUD Workflow (Create, Read, Update, Delete ONLY the test record)
    console.log("\n3. Testing CRUD Lifecycle with a Test Feedback Record...");
    const testSubmittedAt = new Date();
    const testRunTag = `db-audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const testText = `Temporary validation test feedback text: 100% reliable. ${testRunTag}`;
    const testDedupeKey = createDedupeKey({
      text: testText,
      source: "support",
      submittedAt: testSubmittedAt,
    });

    // CREATE
    const created = await FeedbackModel.create({
      text: testText,
      source: "support",
      rating: 5,
      submittedAt: testSubmittedAt,
      sentiment: "positive",
      confidence: 0.98,
      topics: ["test-validation"],
      keyPhrases: ["test feedback text", "reliable"],
      complaints: [],
      positiveObservations: ["100% reliable"],
      analysisStatus: "completed",
      isSeed: false,
      dedupeKey: testDedupeKey,
    });
    createdFeedbackId = created._id.toString();
    assert("Record Creation (CREATE)", Boolean(created._id));

    // READ
    const found = await FeedbackModel.findById(created._id);
    assert(
      "Record Retrieval (READ)",
      Boolean(found && found.text === testText && found.sentiment === "positive")
    );

    // UPDATE
    const updated = await FeedbackModel.findByIdAndUpdate(
      created._id,
      { $set: { rating: 4, sentiment: "neutral" } },
      { returnDocument: "after" }
    );
    assert(
      "Record Modification (UPDATE)",
      Boolean(updated && updated.rating === 4 && updated.sentiment === "neutral")
    );

    // Test 4: Deduplication Constraint
    console.log("\n4. Testing Deduplication Constraint...");
    let duplicateRejected = false;
    try {
      await FeedbackModel.create({
        text: testText,
        source: "support",
        submittedAt: testSubmittedAt,
        dedupeKey: testDedupeKey, // duplicate of existing created record
      });
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? (err as { code?: unknown }).code
          : undefined;
      const message = err instanceof Error ? err.message : "";
      if (code === 11000 || /duplicate/i.test(message)) {
        duplicateRejected = true;
      }
    }
    assert("Duplicate DedupeKey Rejection (Unique Index)", duplicateRejected);

    // DELETE (only our test record)
    await FeedbackModel.findByIdAndDelete(created._id);
    createdFeedbackId = null;
    const postDelete = await FeedbackModel.findById(created._id);
    assert("Record Deletion (DELETE)", postDelete === null);

    // Test 5: Index Verification
    console.log("\n5. Verifying Collection Indexes...");
    const indexes = await FeedbackModel.collection.indexes();
    const indexNames = indexes.map((idx) => idx.name);
    assert("Index: dedupeKey", indexNames.includes("unique_import_dedupe_key"));
    assert("Index: submittedAt & sentiment", indexNames.some((n) => n?.includes("submittedAt")));
    assert("Index: text search", indexNames.includes("feedback_text_search"));

    // Test 6: Settings Model Retrieval
    console.log("\n6. Verifying Workspace Settings Record...");
    const settings = await SettingsModel.findOne({ key: "default" });
    assert("Settings record accessible", settings !== undefined);

    console.log("\n==================================================");
    console.log(`Test Summary: ${passed} Passed, ${failed} Failed`);
    console.log("==================================================");

    process.exitCode = failed > 0 ? 1 : 0;
  } catch (error) {
    console.error(
      "Test Suite Unexpected Exception:",
      error instanceof Error ? error.name : "UnknownError",
    );
    process.exitCode = 1;
  } finally {
    if (createdFeedbackId) {
      await FeedbackModel.deleteOne({ _id: createdFeedbackId });
    }
    await mongoose.disconnect();
  }
}

runDatabaseTests();
