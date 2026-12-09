import { config } from "dotenv";
import { resolve } from "node:path";
import mongoose from "mongoose";
import { connectToDatabase, isDatabaseConfigured } from "../src/lib/db/mongoose";
import { FeedbackModel } from "../src/lib/models/feedback";
import { ReportModel } from "../src/lib/models/report";

config({ path: resolve(process.cwd(), ".env.local") });

async function main() {
  if (!isDatabaseConfigured()) {
    console.error("Database safety snapshot unavailable: MONGODB_URI is not configured.");
    process.exitCode = 2;
    return;
  }

  try {
    const connection = await connectToDatabase();
    const [feedback, seedFeedback, reports, temporaryFeedback, temporaryReports, collections] = await Promise.all([
      FeedbackModel.countDocuments(),
      FeedbackModel.countDocuments({ isSeed: true }),
      ReportModel.countDocuments(),
      FeedbackModel.countDocuments({ $or: [{ text: /phase8/i }, { dedupeKey: /^p8_/i }] }),
      ReportModel.countDocuments({ title: /phase8/i }),
      connection.connection.db!.listCollections({ name: { $in: ["sessions", "users", "adminsessions"] } }).toArray(),
    ]);
    const [feedbackIndexes, reportIndexes] = await Promise.all([
      FeedbackModel.collection.listIndexes().toArray(),
      ReportModel.collection.listIndexes().toArray(),
    ]);
    console.log(JSON.stringify({
      feedback,
      seedFeedback,
      reports,
      temporaryFeedback,
      temporaryReports,
      authCollections: collections.map((collection) => collection.name),
      indexes: {
        feedback: feedbackIndexes.map((index) => ({ name: index.name, key: index.key })),
        reports: reportIndexes.map((index) => ({ name: index.name, key: index.key })),
      },
    }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

void main().catch((error: unknown) => {
  const safe = error && typeof error === "object"
    ? {
        name: error instanceof Error ? error.name : "UnknownError",
        code: "code" in error && (typeof error.code === "number" || typeof error.code === "string") ? error.code : undefined,
        codeName: "codeName" in error && typeof error.codeName === "string" ? error.codeName : undefined,
      }
    : { name: "UnknownError" };
  console.error("Database safety snapshot failed:", JSON.stringify(safe));
  process.exitCode = 2;
});
