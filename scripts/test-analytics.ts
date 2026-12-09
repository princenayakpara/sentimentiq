import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });

import { connectToDatabase } from "../src/lib/db/mongoose";
import { FeedbackModel, type FeedbackLean } from "../src/lib/models/feedback";
import { sentimentBreakdown, topicSummaries } from "../src/lib/analytics/facts";

async function verifyAnalytics() {
  console.log("--------------------------------------------------");
  console.log("📊 Verifying Analytics Calculations on Real MongoDB Data");
  console.log("--------------------------------------------------");

  await connectToDatabase();
  const feedbackList = await FeedbackModel.find().lean<FeedbackLean[]>();

  console.log(`Total Feedback in MongoDB Atlas: ${feedbackList.length}`);

  const breakdown = sentimentBreakdown(feedbackList);
  console.log("Sentiment Breakdown:", breakdown);

  const topics = topicSummaries(feedbackList, 5);
  console.log("Top Topics Extracted:");
  topics.forEach((t) => {
    console.log(`  - #${t.topic}: ${t.count} mentions (pos: ${t.positiveCount}, neg: ${t.negativeCount}, neutral: ${t.neutralCount})`);
  });

  if (feedbackList.length > 0 && (breakdown.positive > 0 || breakdown.negative > 0)) {
    console.log("✅ Analytics correctly processes actual MongoDB records!");
    process.exit(0);
  } else {
    console.error("❌ Analytics failed to find records or calculate sentiments.");
    process.exit(1);
  }
}

verifyAnalytics();
