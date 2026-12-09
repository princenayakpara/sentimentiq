import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });

import { connectToDatabase } from "../src/lib/db/mongoose";
import { FeedbackModel } from "../src/lib/models/feedback";
import { createDedupeKey } from "../src/lib/services/dedupe";
import { serializeFeedback } from "../src/lib/serializers";

async function testFeedbackLogic() {
  console.log("==================================================");
  console.log("🧪 Phase 5 Feedback API & CRUD Logic Verification");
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

  await connectToDatabase();

  // Test 1: Query Feedback with filters & pagination
  console.log("\n1. Testing Querying with Pagination & Summary...");
  const page = 1;
  const limit = 10;
  const total = await FeedbackModel.countDocuments();
  const items = await FeedbackModel.find()
    .sort({ submittedAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  assert("Total count returned", total > 0, `Total items: ${total}`);
  assert("Items returned per page limit", items.length <= limit);

  // Test 2: Create new feedback with dedupeKey
  console.log("\n2. Testing Manual Feedback Creation...");
  const testSubmittedAt = new Date();
  const testText = "Phase 5 manual creation verification test feedback comment.";
  const dedupeKey = createDedupeKey({
    text: testText,
    source: "chat",
    submittedAt: testSubmittedAt,
  });

  const created = await FeedbackModel.create({
    text: testText,
    source: "chat",
    rating: 5,
    submittedAt: testSubmittedAt,
    analysisStatus: "pending",
    isSeed: false,
    dedupeKey,
  });
  assert("Feedback record created", Boolean(created._id));

  // Test 3: Serialization
  console.log("\n3. Testing Feedback Serialization DTO...");
  const serialized = serializeFeedback(created);
  assert("Serialized id string format", typeof serialized.id === "string");
  assert("Serialized text matches", serialized.text === testText);
  assert("Analysis status is pending", serialized.analysisStatus === "pending");

  // Test 4: Update
  console.log("\n4. Testing Update Lifecycle...");
  const updated = await FeedbackModel.findByIdAndUpdate(
    created._id,
    { $set: { rating: 4, source: "email" } },
    { returnDocument: "after" }
  );
  assert("Rating and source updated", updated?.rating === 4 && updated?.source === "email");

  // Test 5: Clean up test record
  console.log("\n5. Testing Deletion Cleanup...");
  await FeedbackModel.findByIdAndDelete(created._id);
  const found = await FeedbackModel.findById(created._id);
  assert("Test record cleanly deleted", found === null);

  console.log("\n==================================================");
  console.log(`Phase 5 Summary: ${passed} Passed, ${failed} Failed`);
  console.log("==================================================");

  process.exit(failed > 0 ? 1 : 0);
}

testFeedbackLogic();
