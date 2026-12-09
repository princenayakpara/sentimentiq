import { config } from "dotenv";
config({ path: ".env.local" });

import mongoose from "mongoose";
import { validateCsvData, commitImportRows } from "../src/lib/services/import";
import { FeedbackModel } from "../src/lib/models/feedback";
import { connectToDatabase } from "../src/lib/db/mongoose";

async function run() {
  console.log("==================================================");
  console.log("🧪 Phase 8 CSV Import & Export Verification Test");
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

  await connectToDatabase();

  const runTag = `phase8-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {

  console.log("\n1. Testing CSV Parsing & Schema Validation...");
  const testCsv = `text,source,rating,date
"The reporting speed is blazing fast and reliable. ${runTag}",survey,5,2026-11-20
"App crashed when loading large datasets on mobile. ${runTag}",support,1,2026-11-19
"no",support,2,2026-11-19
"The reporting speed is blazing fast and reliable. ${runTag}",survey,5,2026-11-20`;

  const validation = await validateCsvData(testCsv);

  assert(validation.totalRows === 4, `Total rows parsed: ${validation.totalRows} (expected 4)`);
  assert(validation.validCount === 2, `Valid rows: ${validation.validCount} (expected 2)`);
  assert(validation.duplicateCount === 1, `Intra-file duplicate detected: ${validation.duplicateCount} (expected 1)`);
  assert(validation.invalidCount === 1, `Invalid row detected: ${validation.invalidCount} (expected 1)`);

  console.log("\n2. Testing Batch Commit...");
  const validRows = validation.rows.filter((r) => r.status === "valid");
  const commitRes = await commitImportRows(validRows, runTag);

  assert(commitRes.importedCount === 2, `Imported ${commitRes.importedCount} valid records`);

  console.log("\n3. Testing Duplicate Rejection on Re-import...");
  const reValidation = await validateCsvData(testCsv);
  assert(reValidation.duplicateCount >= 2, `Existing database records recognized as duplicates (${reValidation.duplicateCount})`);

  console.log("\n==================================================");
  console.log(`Phase 8 Summary: ${passed} Passed, ${failed} Failed`);
  console.log("==================================================");

  if (failed > 0) process.exitCode = 1;
  } finally {
    const deleted = await FeedbackModel.deleteMany({ importBatchId: runTag });
    console.log(`Cleaned up ${deleted.deletedCount} Phase 8 test record(s).`);
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("Phase 8 suite failed:", err instanceof Error ? err.name : "UnknownError");
  process.exitCode = 1;
});
