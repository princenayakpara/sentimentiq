import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });

import { NextRequest } from "next/server";
import mongoose from "mongoose";
import Papa from "papaparse";
import { connectToDatabase } from "../src/lib/db/mongoose";
import { FeedbackModel } from "../src/lib/models/feedback";
import { ReportModel } from "../src/lib/models/report";
import { SettingsModel } from "../src/lib/models/settings";
import { LIMITS } from "../src/lib/constants";
import { sanitizeCsvCell, toSafeCsv } from "../src/lib/csv";
import { createDedupeKey } from "../src/lib/services/dedupe";
import { computePeriodRates } from "../src/lib/analytics/facts";
import { assertCsvByteSize, assertCsvRowCount } from "../src/lib/services/import";
import { GET as getAnalytics } from "../src/app/api/analytics/route";
import { POST as createFeedback } from "../src/app/api/feedback/route";
import { PATCH as patchFeedback } from "../src/app/api/feedback/[id]/route";
import { GET as exportFeedbackCsv } from "../src/app/api/feedback/export/route";
import { GET as getOrExportReport } from "../src/app/api/reports/[id]/route";
import { POST as validateImport } from "../src/app/api/import/validate/route";
import { POST as commitImport } from "../src/app/api/import/commit/route";
import { POST as analyzeFeedbackRoute } from "../src/app/api/analyze/route";

function makeJsonRequest(
  url: string,
  method: string,
  body: unknown,
  ip = "127.0.0.42",
): NextRequest {
  return new NextRequest(url, {
    method,
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

async function runPhase4Tests() {
  console.log("==================================================");
  console.log("🧪 SentimentIQ Phase 4 Backend & Database Test Suite");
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

  const createdFeedbackIds: string[] = [];
  const createdReportIds: string[] = [];
  const originalSettings = await SettingsModel.findOne({ key: "default" }).lean();

  try {
    // ---------------------------------------------------------
    // 1. Previous-period analytics (real values + empty period)
    // ---------------------------------------------------------
    console.log("\n[1/6] Testing Previous-Period Analytics...");
    const now = Date.now();
    const DAY_MS = 24 * 60 * 60 * 1000;
    const prevDate1 = new Date(now - 9 * DAY_MS);
    const prevDate2 = new Date(now - 10 * DAY_MS);

    const prevDocs = await FeedbackModel.insertMany([
      {
        text: "Phase4 prev period positive #1",
        source: "survey",
        submittedAt: prevDate1,
        sentiment: "positive",
        analysisStatus: "completed",
        isSeed: false,
        dedupeKey: `p4_prev_1_${now}`,
      },
      {
        text: "Phase4 prev period negative #2",
        source: "support",
        submittedAt: prevDate2,
        sentiment: "negative",
        analysisStatus: "completed",
        isSeed: false,
        dedupeKey: `p4_prev_2_${now}`,
      },
    ]);
    prevDocs.forEach((d) => createdFeedbackIds.push(d._id.toString()));

    const analyticsRes = await getAnalytics(
      new NextRequest("http://localhost:3000/api/analytics?range=7d"),
    );
    const analyticsJson = await analyticsRes.json();
    assert(
      "Previous period computes non-zero total from MongoDB",
      analyticsJson.previous.total >= 2,
      `previous.total=${analyticsJson.previous.total}`,
    );
    assert(
      "Previous period computes real positiveRate & negativeRate",
      analyticsJson.previous.positiveRate > 0 && analyticsJson.previous.negativeRate > 0,
      JSON.stringify(analyticsJson.previous),
    );

    const emptyRes = await getAnalytics(
      new NextRequest(
        "http://localhost:3000/api/analytics?range=custom&from=2095-01-10&to=2095-01-16",
      ),
    );
    const emptyJson = await emptyRes.json();
    const emptyUnit = computePeriodRates([]);
    assert(
      "Empty previous period returns safe zeroes without NaN",
      emptyJson.previous.total === 0 &&
        emptyJson.previous.positiveRate === 0 &&
        emptyJson.previous.negativeRate === 0 &&
        emptyUnit.positiveRate === 0 &&
        !Number.isNaN(emptyUnit.negativeRate),
    );

    // ---------------------------------------------------------
    // 2. DedupeKey recalculation & duplicate conflict safety
    // ---------------------------------------------------------
    console.log("\n[2/6] Testing DedupeKey Recalculation & Conflicts...");
    await SettingsModel.findOneAndUpdate(
      { key: "default" },
      { $set: { autoAnalyze: false } },
      { upsert: true },
    );

    const d1Res = await createFeedback(
      makeJsonRequest("http://localhost:3000/api/feedback", "POST", {
        text: `Phase4 dedupe alpha ${now}`,
        source: "support",
        rating: 4,
        submittedAt: "2026-12-01",
      }),
    );
    const d1Json = await d1Res.json();
    const d1Id = d1Json.data.id as string;
    createdFeedbackIds.push(d1Id);

    const d2Res = await createFeedback(
      makeJsonRequest("http://localhost:3000/api/feedback", "POST", {
        text: `Phase4 dedupe beta ${now}`,
        source: "email",
        rating: 5,
        submittedAt: "2026-12-02",
      }),
    );
    const d2Json = await d2Res.json();
    const d2Id = d2Json.data.id as string;
    createdFeedbackIds.push(d2Id);

    // 3. Feedback text change recalculates dedupeKey
    const newAlphaText = `Phase4 dedupe alpha edited ${now}`;
    const patchTextRes = await patchFeedback(
      makeJsonRequest(`http://localhost:3000/api/feedback/${d1Id}`, "PATCH", {
        text: newAlphaText,
      }),
      { params: Promise.resolve({ id: d1Id }) },
    );
    const d1AfterText = await FeedbackModel.findById(d1Id).lean();
    const keyAfterText = createDedupeKey({
      text: newAlphaText,
      source: "support",
      submittedAt: new Date("2026-12-01"),
    });
    assert(
      "PATCH text recalculates dedupeKey",
      patchTextRes.status === 200 && d1AfterText?.dedupeKey === keyAfterText,
    );

    // 4. Source change recalculates dedupeKey
    const patchSourceRes = await patchFeedback(
      makeJsonRequest(`http://localhost:3000/api/feedback/${d1Id}`, "PATCH", {
        source: "chat",
      }),
      { params: Promise.resolve({ id: d1Id }) },
    );
    const d1AfterSource = await FeedbackModel.findById(d1Id).lean();
    const keyAfterSource = createDedupeKey({
      text: newAlphaText,
      source: "chat",
      submittedAt: new Date("2026-12-01"),
    });
    assert(
      "PATCH source recalculates dedupeKey",
      patchSourceRes.status === 200 && d1AfterSource?.dedupeKey === keyAfterSource,
    );

    // 5. submittedAt change recalculates dedupeKey
    const patchDateRes = await patchFeedback(
      makeJsonRequest(`http://localhost:3000/api/feedback/${d1Id}`, "PATCH", {
        submittedAt: "2026-12-03",
      }),
      { params: Promise.resolve({ id: d1Id }) },
    );
    const d1DocAfter = await FeedbackModel.findById(d1Id).lean();
    const expectedKey = createDedupeKey({
      text: newAlphaText,
      source: "chat",
      submittedAt: new Date("2026-12-03"),
    });
    assert(
      "PATCH submittedAt recalculates dedupeKey",
      patchDateRes.status === 200 && d1DocAfter?.dedupeKey === expectedKey,
    );

    // Rating-only update should keep dedupeKey intact
    const patchRatingOnlyRes = await patchFeedback(
      makeJsonRequest(`http://localhost:3000/api/feedback/${d1Id}`, "PATCH", {
        rating: 2,
      }),
      { params: Promise.resolve({ id: d1Id }) },
    );
    const d1AfterRating = await FeedbackModel.findById(d1Id).lean();
    assert(
      "Rating-only update preserves dedupeKey",
      patchRatingOnlyRes.status === 200 && d1AfterRating?.dedupeKey === expectedKey,
    );

    // Conflict check: attempt to update d2 to collide with d1 (and change rating to 1)
    const conflictRes = await patchFeedback(
      makeJsonRequest(`http://localhost:3000/api/feedback/${d2Id}`, "PATCH", {
        text: newAlphaText,
        source: "chat",
        submittedAt: "2026-12-03",
        rating: 1,
      }),
      { params: Promise.resolve({ id: d2Id }) },
    );
    const d2DocAfterConflict = await FeedbackModel.findById(d2Id).lean();
    assert(
      "Conflicting PATCH returns 409 DUPLICATE_FEEDBACK",
      conflictRes.status === 409,
      `status=${conflictRes.status}`,
    );
    assert(
      "Failed conflicting update leaves no partial modifications",
      d2DocAfterConflict?.text === `Phase4 dedupe beta ${now}` &&
        d2DocAfterConflict?.source === "email" &&
        d2DocAfterConflict?.rating === 5,
    );

    // ---------------------------------------------------------
    // 3. CSV Formula Injection Protection
    // ---------------------------------------------------------
    console.log("\n[3/6] Testing CSV Formula Injection Protection...");
    assert(
      "Sanitizes '=', '+', '-', '@' and leading whitespace/control chars",
      sanitizeCsvCell("=SUM(A1:A2)") === "'=SUM(A1:A2)" &&
        sanitizeCsvCell("+cmd|'/C calc'!A0") === "'+cmd|'/C calc'!A0" &&
        sanitizeCsvCell("-2+3") === "'-2+3" &&
        sanitizeCsvCell("@SUM(1+1)") === "'@SUM(1+1)" &&
        sanitizeCsvCell("  \t\u0000=HYPERLINK()") === "'  \t\u0000=HYPERLINK()",
    );
    assert(
      "Preserves ordinary text, dates, numbers, and quoting",
      sanitizeCsvCell("Great speed - saved hours!") === "Great speed - saved hours!" &&
        sanitizeCsvCell("2026-12-08") === "2026-12-08" &&
        sanitizeCsvCell(5) === 5 &&
        toSafeCsv([{ Note: 'Quote "test", comma', Formula: "=1+1" }]).includes("'=1+1"),
    );

    const maliciousFb = await FeedbackModel.create({
      text: `=CMD|' /C calc'!A0 phase4_${now}`,
      source: "support",
      rating: 1,
      submittedAt: new Date("2026-12-04"),
      topics: ["+risk", "normal-topic"],
      complaints: ["  \t@alert(1)"],
      positiveObservations: ["-badprefix"],
      analysisStatus: "completed",
      isSeed: false,
      dedupeKey: `p4_malicious_fb_${now}`,
    });
    createdFeedbackIds.push(maliciousFb._id.toString());

    const fbExportRes = await exportFeedbackCsv(
      new NextRequest(
        `http://localhost:3000/api/feedback/export?search=${encodeURIComponent(`phase4_${now}`)}`,
        { headers: { "x-forwarded-for": "127.0.0.43" } },
      ),
    );
    const fbExportCsv = await fbExportRes.text();
    const fbParsed = Papa.parse<Record<string, string>>(fbExportCsv, { header: true });
    assert(
      "Feedback export endpoint neutralizes dangerous formulas",
      fbExportRes.status === 200 &&
        fbParsed.data.length === 1 &&
        fbParsed.data[0]["Feedback Text"]?.startsWith("'=CMD") &&
        fbParsed.data[0].Topics?.startsWith("'+risk") &&
        fbParsed.data[0].Complaints?.startsWith("'  \t@alert") &&
        fbParsed.data[0]["Positive Observations"]?.startsWith("'-badprefix"),
    );

    const maliciousReport = await ReportModel.create({
      title: `=REPORT_TITLE_${now}`,
      type: "insight",
      dateRange: { from: new Date("2026-12-01"), to: new Date("2026-12-05") },
      summary: "+Summary injection payload",
      sentimentBreakdown: { positive: 1, negative: 1, neutral: 0 },
      complaints: ["-Complaint injection"],
      customerNeeds: ["@Need injection"],
      recommendations: ["  =REC(1)"],
      keyFindings: [{ title: "=FindingTitle", detail: "+FindingDetail" }],
      supportingFeedbackIds: [maliciousFb._id],
      analysisMode: "demo",
      isSeed: false,
    });
    createdReportIds.push(maliciousReport._id.toString());

    const repExportRes = await getOrExportReport(
      new NextRequest(
        `http://localhost:3000/api/reports/${maliciousReport._id.toString()}?export=csv`,
        { headers: { "x-forwarded-for": "127.0.0.44" } },
      ),
      { params: Promise.resolve({ id: maliciousReport._id.toString() }) },
    );
    const repExportCsv = await repExportRes.text();
    assert(
      "Report export endpoint neutralizes formulas in all sections",
      repExportRes.status === 200 &&
        repExportCsv.includes("'=REPORT_TITLE_") &&
        repExportCsv.includes("'+Summary injection payload") &&
        repExportCsv.includes("'-Complaint injection") &&
        repExportCsv.includes("'@Need injection") &&
        repExportCsv.includes("'  =REC(1)") &&
        repExportCsv.includes("'=CMD"),
    );

    // ---------------------------------------------------------
    // 4. Consistent CSV Import Limits
    // ---------------------------------------------------------
    console.log("\n[4/6] Testing Consistent CSV Import Limits...");
    const emptyCsvRes = await validateImport(
      makeJsonRequest("http://localhost:3000/api/import/validate", "POST", { csv: "   " }),
    );
    assert("Empty CSV rejected by validate (400)", emptyCsvRes.status === 400);

    const headerOnlyRes = await validateImport(
      makeJsonRequest("http://localhost:3000/api/import/validate", "POST", {
        csv: "text,source,rating,date\n",
      }),
    );
    assert("Header-only CSV rejected by validate (400)", headerOnlyRes.status === 400);

    const emptyCommitRes = await commitImport(
      makeJsonRequest("http://localhost:3000/api/import/commit", "POST", {
        records: [],
      }),
    );
    assert("Empty records rejected by commit (400)", emptyCommitRes.status === 400);

    // Exact max rows (1000) vs 1001 rows
    const header = "text,source,rating,date\n";
    const exactMaxCsv =
      header +
      Array.from({ length: LIMITS.csvRowsMax }, (_, idx) => `"Row feedback number ${idx} limit check",survey,5,2026-12-01`).join("\n");
    const overMaxCsv = exactMaxCsv + `\n"Row feedback number 1000 over",survey,5,2026-12-01`;

    const exactValRes = await validateImport(
      makeJsonRequest("http://localhost:3000/api/import/validate", "POST", {
        csv: exactMaxCsv,
      }),
    );
    const overValRes = await validateImport(
      makeJsonRequest("http://localhost:3000/api/import/validate", "POST", {
        csv: overMaxCsv,
      }),
    );
    assert(
      `Validate allows exact max rows (${LIMITS.csvRowsMax}) and rejects ${LIMITS.csvRowsMax + 1} rows`,
      exactValRes.status === 200 && overValRes.status === 400,
      `exact=${exactValRes.status}, over=${overValRes.status}`,
    );

    const overCommitRecords = Array.from({ length: LIMITS.csvRowsMax + 1 }, (_, idx) => ({
      text: `Commit limit check row ${idx}`,
      source: "survey",
      rating: 4,
      submittedAt: "2026-12-01",
    }));
    const overCommitRes = await commitImport(
      makeJsonRequest("http://localhost:3000/api/import/commit", "POST", {
        records: overCommitRecords,
      }),
    );
    assert(
      `Commit rejects ${LIMITS.csvRowsMax + 1} rows (400)`,
      overCommitRes.status === 400,
    );

    // Exact byte limit vs 1 byte over
    let exactBytesOk = true;
    let overBytesRejected = false;
    try {
      assertCsvByteSize(LIMITS.csvBytesMax);
    } catch {
      exactBytesOk = false;
    }
    try {
      assertCsvByteSize(LIMITS.csvBytesMax + 1);
    } catch {
      overBytesRejected = true;
    }

    const paddedLine = `"${"x".repeat(4900)}",support,5,2026-12-01\n`;
    const repeatCount = Math.ceil((LIMITS.csvBytesMax + 1) / Buffer.byteLength(paddedLine, "utf8"));
    const overByteCsv = header + paddedLine.repeat(repeatCount);
    const overByteValRes = await validateImport(
      makeJsonRequest("http://localhost:3000/api/import/validate", "POST", {
        csv: overByteCsv,
      }),
    );
    // Exact byte size payload on validate (header + exact remaining bytes)
    const exactPrefix = 'text,source,rating,date\n"';
    const exactSuffix = '",support,5,2026-12-01';
    const remainingBytes =
      LIMITS.csvBytesMax - Buffer.byteLength(exactPrefix + exactSuffix, "utf8");
    const exactByteLine = exactPrefix + "a".repeat(remainingBytes) + exactSuffix;
    // Wait: raw single line > 5000 chars marks row invalid in preview, NOT rejected at file-size level!
    const exactByteValRes = await validateImport(
      makeJsonRequest("http://localhost:3000/api/import/validate", "POST", {
        csv: exactByteLine,
      }),
    );
    assert(
      `Byte limit allows exact ${LIMITS.csvBytesMax} bytes and rejects ${LIMITS.csvBytesMax + 1} bytes`,
      exactBytesOk &&
        overBytesRejected &&
        exactByteValRes.status === 200 &&
        overByteValRes.status === 400,
      `exactVal=${exactByteValRes.status}, overVal=${overByteValRes.status}`,
    );

    const overByteCommitRecords = Array.from({ length: 460 }, (_, idx) => ({
      text: `${idx}_` + "y".repeat(4700),
      source: "support",
      rating: 4,
      submittedAt: "2026-12-01",
    }));
    const overByteCommitRes = await commitImport(
      makeJsonRequest("http://localhost:3000/api/import/commit", "POST", {
        records: overByteCommitRecords,
      }),
    );
    assert(
      "Commit rejects CSV records payload exceeding LIMITS.csvBytesMax (400)",
      overByteCommitRes.status === 400,
      `status=${overByteCommitRes.status}`,
    );
    assertCsvRowCount(1);

    // ---------------------------------------------------------
    // 5. Enforce SettingsModel: autoAnalyze & analysisBatchSize
    // ---------------------------------------------------------
    console.log("\n[5/6] Testing SettingsModel (autoAnalyze & analysisBatchSize)...");
    await SettingsModel.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          autoAnalyze: false,
          analysisBatchSize: 2,
          confidenceThreshold: 0.5,
        },
      },
      { upsert: true },
    );

    const manualCreateOffRes = await createFeedback(
      makeJsonRequest("http://localhost:3000/api/feedback", "POST", {
        text: `Phase4 autoAnalyze false test ${now}`,
        source: "survey",
        rating: 5,
      }),
    );
    const manualOffJson = await manualCreateOffRes.json();
    createdFeedbackIds.push(manualOffJson.data.id);
    assert(
      "autoAnalyze=false keeps newly created feedback pending",
      manualOffJson.data.analysisStatus === "pending" && manualOffJson.data.sentiment === null,
    );

    // Manual Analyze Now still works when autoAnalyze=false
    const manualAnalyzeRes = await analyzeFeedbackRoute(
      makeJsonRequest("http://localhost:3000/api/analyze", "POST", {
        id: manualOffJson.data.id,
      }),
    );
    const manualAnalyzeJson = await manualAnalyzeRes.json();
    assert(
      "Manual Analyze Now still works when autoAnalyze=false",
      manualAnalyzeRes.status === 200 && manualAnalyzeJson.data.analysisStatus === "completed",
    );

    // Enable autoAnalyze=true + analysisBatchSize=2
    await SettingsModel.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          autoAnalyze: true,
          analysisBatchSize: 2,
          confidenceThreshold: 0.5,
        },
      },
      { upsert: true },
    );

    const autoCreateRes = await createFeedback(
      makeJsonRequest("http://localhost:3000/api/feedback", "POST", {
        text: `Love the fast reliable dashboard! Phase4 autoAnalyze true ${now}`,
        source: "survey",
        rating: 5,
      }),
    );
    const autoCreateJson = await autoCreateRes.json();
    createdFeedbackIds.push(autoCreateJson.data.id);
    assert(
      "autoAnalyze=true automatically analyzes newly created feedback",
      autoCreateJson.data.analysisStatus === "completed" &&
        autoCreateJson.data.sentiment === "positive",
    );

    const importBatchTag = `p4_batch_${now}`;
    const importAutoRes = await commitImport(
      makeJsonRequest("http://localhost:3000/api/import/commit", "POST", {
        batchId: importBatchTag,
        records: [
          {
            text: `Love great fast service #1 ${now}`,
            source: "survey",
            rating: 5,
            submittedAt: "2026-12-05",
          },
          {
            text: `Amazing clear UI #2 ${now}`,
            source: "email",
            rating: 5,
            submittedAt: "2026-12-05",
          },
          {
            text: `Excellent smooth speed #3 ${now}`,
            source: "chat",
            rating: 5,
            submittedAt: "2026-12-05",
          },
        ],
      }),
    );
    const importAutoJson = await importAutoRes.json();
    const importedDocs = await FeedbackModel.find({ importBatchId: importBatchTag }).lean();
    importedDocs.forEach((d) => createdFeedbackIds.push(d._id.toString()));
    const completedImported = importedDocs.filter((d) => d.analysisStatus === "completed").length;
    const pendingImported = importedDocs.filter((d) => d.analysisStatus === "pending").length;
    assert(
      "autoAnalyze=true + analysisBatchSize=2 analyzes 2 of 3 imported rows",
      importAutoRes.status === 201 &&
        importAutoJson.data.importedCount === 3 &&
        importAutoJson.data.autoAnalyzedCount === 2 &&
        completedImported === 2 &&
        pendingImported === 1,
      `analyzed=${importAutoJson.data.autoAnalyzedCount}, completed=${completedImported}, pending=${pendingImported}`,
    );

    // Direct batch analyze route respects analysisBatchSize=2 even if caller requests limit=10
    const pendingDocs = await FeedbackModel.insertMany([
      {
        text: `Batch size check great A ${now}`,
        source: "support",
        analysisStatus: "pending",
        isSeed: false,
        dedupeKey: `p4_bs_a_${now}`,
      },
      {
        text: `Batch size check great B ${now}`,
        source: "support",
        analysisStatus: "pending",
        isSeed: false,
        dedupeKey: `p4_bs_b_${now}`,
      },
      {
        text: `Batch size check great C ${now}`,
        source: "support",
        analysisStatus: "pending",
        isSeed: false,
        dedupeKey: `p4_bs_c_${now}`,
      },
    ]);
    const batchIds = pendingDocs.map((d) => d._id.toString());
    batchIds.forEach((id) => createdFeedbackIds.push(id));

    const batchAnalyzeRes = await analyzeFeedbackRoute(
      makeJsonRequest("http://localhost:3000/api/analyze", "POST", {
        ids: [batchIds[0], batchIds[0], batchIds[1], batchIds[2]],
        limit: 10,
      }),
    );
    const batchAnalyzeJson = await batchAnalyzeRes.json();
    assert(
      "POST /api/analyze deduplicates IDs and enforces analysisBatchSize=2 cap",
      batchAnalyzeRes.status === 200 &&
        batchAnalyzeJson.data.analyzed === 2 &&
        batchAnalyzeJson.data.results.length === 2 &&
        new Set(batchAnalyzeJson.data.results.map((r: { id: string }) => r.id)).size === 2,
      JSON.stringify(batchAnalyzeJson.data),
    );

    // ---------------------------------------------------------
    // 6. Enforce confidenceThreshold consistently
    // ---------------------------------------------------------
    console.log("\n[6/6] Testing confidenceThreshold Enforcement...");
    await SettingsModel.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          autoAnalyze: false,
          confidenceThreshold: 0.92,
        },
      },
      { upsert: true },
    );

    const confDoc = await FeedbackModel.create({
      text: `Love this amazing fast dashboard! Phase4 confidence ${now}`,
      source: "survey",
      rating: 5,
      analysisStatus: "pending",
      isSeed: false,
      dedupeKey: `p4_conf_${now}`,
    });
    createdFeedbackIds.push(confDoc._id.toString());

    const highCutRes = await analyzeFeedbackRoute(
      makeJsonRequest("http://localhost:3000/api/analyze", "POST", {
        id: confDoc._id.toString(),
      }),
    );
    const highCutJson = await highCutRes.json();
    assert(
      "Below confidenceThreshold (0.92) sets needsReview=true and neutral fallback",
      highCutRes.status === 200 &&
        highCutJson.data.confidence < 0.92 &&
        highCutJson.data.sentiment === "neutral" &&
        highCutJson.data.needsReview === true,
      JSON.stringify({
        sentiment: highCutJson.data.sentiment,
        confidence: highCutJson.data.confidence,
        needsReview: highCutJson.data.needsReview,
      }),
    );

    await SettingsModel.findOneAndUpdate(
      { key: "default" },
      { $set: { confidenceThreshold: 0.5 } },
      { upsert: true },
    );
    const lowCutRes = await analyzeFeedbackRoute(
      makeJsonRequest("http://localhost:3000/api/analyze", "POST", {
        id: confDoc._id.toString(),
      }),
    );
    const lowCutJson = await lowCutRes.json();
    assert(
      "At/above confidenceThreshold (0.50) accepts positive classification & needsReview=false",
      lowCutRes.status === 200 &&
        lowCutJson.data.sentiment === "positive" &&
        lowCutJson.data.needsReview === false,
    );
  } finally {
    try {
      // Cleanup temporary test records and restore original workspace settings
      if (createdFeedbackIds.length > 0) {
        await FeedbackModel.deleteMany({ _id: { $in: createdFeedbackIds } });
      }
      if (createdReportIds.length > 0) {
        await ReportModel.deleteMany({ _id: { $in: createdReportIds } });
      }
      if (originalSettings) {
        await SettingsModel.findOneAndUpdate(
          { key: "default" },
          {
            $set: {
              workspaceName: originalSettings.workspaceName,
              defaultSource: originalSettings.defaultSource,
              defaultDateRangeDays: originalSettings.defaultDateRangeDays,
              autoAnalyze: originalSettings.autoAnalyze,
              confidenceThreshold: originalSettings.confidenceThreshold,
              analysisBatchSize: originalSettings.analysisBatchSize,
              notifyOnFailures: originalSettings.notifyOnFailures,
            },
          },
        );
      } else {
        await SettingsModel.deleteOne({ key: "default" });
      }
      console.log("\n🧹 Cleaned up temporary test data and restored settings.");
    } finally {
      await mongoose.disconnect();
    }
  }

  console.log("\n==================================================");
  console.log(`Phase 4 Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log("==================================================");
  if (failed > 0) {
    process.exitCode = 1;
  }
}

runPhase4Tests().catch((err) => {
  console.error("Phase 4 Test Suite Error:", err);
  process.exitCode = 1;
});
