import type { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { FeedbackModel } from "@/lib/models/feedback";
import { ReportModel } from "@/lib/models/report";
import { SettingsModel, DEFAULT_SETTINGS } from "@/lib/models/settings";
import { createSeedKey } from "@/lib/services/dedupe";
import type { FeedbackSource, Sentiment } from "@/types";

const DAY_MS = 24 * 60 * 60 * 1000;

interface SampleFeedbackSeed {
  seedId: string;
  text: string;
  source: FeedbackSource;
  rating: number;
  daysAgo: number;
  sentiment: Sentiment;
  confidence: number;
  topics: string[];
  keyPhrases: string[];
  complaints: string[];
  positiveObservations: string[];
}

export const SAMPLE_FEEDBACK_SEED: SampleFeedbackSeed[] = [
  {
    seedId: "f01",
    text: "The new automated sentiment analysis dashboard is lightning fast! Saved our support leads hours of manual spreadsheet tagging every Monday.",
    source: "email",
    rating: 5,
    daysAgo: 2,
    sentiment: "positive",
    confidence: 0.96,
    topics: ["dashboard", "automation", "support-efficiency"],
    keyPhrases: ["lightning fast", "saved hours", "automated sentiment"],
    complaints: [],
    positiveObservations: ["Fast response time", "High workflow efficiency", "Replaced manual spreadsheets"],
  },
  {
    seedId: "f02",
    text: "CSV import failed silently when uploading a 4MB export from Zendesk. No clear error message was shown in the UI until I refreshed.",
    source: "support",
    rating: 2,
    daysAgo: 3,
    sentiment: "negative",
    confidence: 0.92,
    topics: ["csv-import", "zendesk", "error-handling"],
    keyPhrases: ["failed silently", "no error message", "4MB export"],
    complaints: ["Silent failure during CSV import", "Lack of clear client-side validation error message"],
    positiveObservations: [],
  },
  {
    seedId: "f03",
    text: "Overall good platform. The topic grouping works reasonably well, though some billing queries got grouped under general inquiries.",
    source: "survey",
    rating: 4,
    daysAgo: 4,
    sentiment: "neutral",
    confidence: 0.78,
    topics: ["topic-clustering", "billing"],
    keyPhrases: ["topic grouping", "billing queries", "reasonably well"],
    complaints: ["Minor misclassification between billing and inquiries"],
    positiveObservations: ["Platform functions well overall", "Solid topic clustering"],
  },
  {
    seedId: "f04",
    text: "Extremely frustrated with the billing surprise. We were charged for an enterprise tier add-on that our finance team didn't authorize.",
    source: "email",
    rating: 1,
    daysAgo: 5,
    sentiment: "negative",
    confidence: 0.98,
    topics: ["billing", "pricing", "authorization"],
    keyPhrases: ["billing surprise", "didn't authorize", "enterprise tier add-on"],
    complaints: ["Unauthorized charge for enterprise tier", "Unexpected billing spike"],
    positiveObservations: [],
  },
  {
    seedId: "f05",
    text: "Love the executive summary generator! The AI highlighted three recurring checkout friction points that our product team immediately fixed.",
    source: "chat",
    rating: 5,
    daysAgo: 7,
    sentiment: "positive",
    confidence: 0.95,
    topics: ["summaries", "checkout", "ai-accuracy"],
    keyPhrases: ["executive summary", "checkout friction", "immediately fixed"],
    complaints: [],
    positiveObservations: ["Actionable executive summaries", "Direct impact on fixing product checkout issues"],
  },
  {
    seedId: "f06",
    text: "The iOS app crashes every time I try to open the sentiment trend chart on iPad. Please release a stability patch.",
    source: "app_store",
    rating: 1,
    daysAgo: 8,
    sentiment: "negative",
    confidence: 0.94,
    topics: ["mobile-app", "ios-crash", "stability"],
    keyPhrases: ["crashes every time", "ipad support", "sentiment trend chart"],
    complaints: ["App crashes on iPad when opening trend charts", "Requires stability hotfix"],
    positiveObservations: [],
  },
  {
    seedId: "f07",
    text: "Documentation for the Route Handlers and Webhooks is straightforward. Got our customer feedback pipeline streaming in under 30 minutes.",
    source: "social",
    rating: 5,
    daysAgo: 10,
    sentiment: "positive",
    confidence: 0.91,
    topics: ["api-integration", "developer-experience", "documentation"],
    keyPhrases: ["straightforward documentation", "streaming in under 30 minutes", "route handlers"],
    complaints: [],
    positiveObservations: ["Clear API documentation", "Rapid integration setup"],
  },
  {
    seedId: "f08",
    text: "The search bar on the feedback table doesn't support regex or wildcard syntax. It only does simple substring matching.",
    source: "support",
    rating: 3,
    daysAgo: 12,
    sentiment: "neutral",
    confidence: 0.82,
    topics: ["search", "feedback-management", "feature-request"],
    keyPhrases: ["substring matching", "wildcard syntax", "regex support"],
    complaints: ["Search limited to basic substring matching"],
    positiveObservations: [],
  },
  {
    seedId: "f09",
    text: "Customer support representative Sarah was phenomenal. Resolved our webhook signature verification error in under 15 minutes.",
    source: "chat",
    rating: 5,
    daysAgo: 14,
    sentiment: "positive",
    confidence: 0.97,
    topics: ["customer-support", "webhook", "response-time"],
    keyPhrases: ["phenomenal support", "under 15 minutes", "webhook signature"],
    complaints: [],
    positiveObservations: ["Rapid support resolution", "Courteous and knowledgeable support staff"],
  },
  {
    seedId: "f10",
    text: "Page load latency on the analytics view spikes above 5 seconds when filtering over 90-day time horizons with 10k feedback items.",
    source: "support",
    rating: 2,
    daysAgo: 16,
    sentiment: "negative",
    confidence: 0.89,
    topics: ["performance", "latency", "analytics"],
    keyPhrases: ["page load latency", "spikes above 5 seconds", "90-day filter"],
    complaints: ["Slow query latency on large date ranges (>5s)"],
    positiveObservations: [],
  },
  {
    seedId: "f11",
    text: "The dark navy UI theme is gorgeous. It looks like a hybrid between Linear and Stripe. Very easy on the eyes during late night triaging.",
    source: "social",
    rating: 5,
    daysAgo: 18,
    sentiment: "positive",
    confidence: 0.93,
    topics: ["ui-design", "dark-mode", "visual-identity"],
    keyPhrases: ["dark navy UI", "Linear and Stripe", "easy on eyes"],
    complaints: [],
    positiveObservations: ["Refined dark SaaS aesthetics", "Clean typography and comfortable contrast"],
  },
  {
    seedId: "f12",
    text: "Exporting report to printable PDF works, but table columns get slightly truncated on letter size page printouts.",
    source: "email",
    rating: 3,
    daysAgo: 21,
    sentiment: "neutral",
    confidence: 0.84,
    topics: ["reports", "pdf-export", "printing"],
    keyPhrases: ["table columns truncated", "printable PDF", "letter size"],
    complaints: ["PDF print stylesheet truncates rightmost table column"],
    positiveObservations: ["PDF export functionality is convenient"],
  },
  {
    seedId: "f13",
    text: "Frequent timeout errors when analyzing batches of 50 feedback items. We had to reduce our batch size to 10 to get reliable results.",
    source: "support",
    rating: 2,
    daysAgo: 24,
    sentiment: "negative",
    confidence: 0.91,
    topics: ["ai-engine", "batch-analysis", "timeout"],
    keyPhrases: ["frequent timeout", "batches of 50", "reduce batch size"],
    complaints: ["Batch analysis timeouts on larger requests (>20 items)"],
    positiveObservations: [],
  },
  {
    seedId: "f14",
    text: "We migrated all our customer reviews from Trustpilot and the sentiment accuracy is spot on. Discovered 4 critical bugs in week one.",
    source: "survey",
    rating: 5,
    daysAgo: 26,
    sentiment: "positive",
    confidence: 0.96,
    topics: ["sentiment-accuracy", "migration", "bug-discovery"],
    keyPhrases: ["spot on accuracy", "migrated reviews", "discovered critical bugs"],
    complaints: [],
    positiveObservations: ["High sentiment classification accuracy", "High ROI on bug discovery"],
  },
  {
    seedId: "f15",
    text: "Would appreciate a weekly email digest feature that sends sentiment drift metrics directly to executive leadership.",
    source: "email",
    rating: 4,
    daysAgo: 28,
    sentiment: "neutral",
    confidence: 0.80,
    topics: ["feature-request", "email-digest", "executive-reporting"],
    keyPhrases: ["weekly email digest", "sentiment drift", "executive leadership"],
    complaints: [],
    positiveObservations: ["Values executive insights"],
  },
];

export interface SeedRunResult {
  dbName: string;
  insertedCount: number;
  existingCount: number;
  reportCreated: boolean;
  settingsCreated: boolean;
}

export async function runDatabaseSeed(): Promise<SeedRunResult> {
  const mongoose = await connectToDatabase();
  const dbName = mongoose.connection.db?.databaseName ?? "unknown";

  await FeedbackModel.createIndexes();
  await ReportModel.createIndexes();
  await SettingsModel.createIndexes();

  // 1. Ensure default workspace settings exist without overwriting user changes
  let settingsCreated = false;
  const existingSettings = await SettingsModel.findOne({ key: "default" });
  if (!existingSettings) {
    await SettingsModel.create({
      ...DEFAULT_SETTINGS,
      workspaceName: "Northstar CX Workspace",
    });
    settingsCreated = true;
  }

  // 2. Idempotently insert seed feedback records via unique dedupeKey
  const now = Date.now();
  let insertedCount = 0;
  let existingCount = 0;
  const seededFeedbackIds: Types.ObjectId[] = [];

  for (const item of SAMPLE_FEEDBACK_SEED) {
    const dedupeKey = createSeedKey(item.seedId);
    const existing = await FeedbackModel.findOne({ dedupeKey });

    if (existing) {
      existingCount++;
      seededFeedbackIds.push(existing._id);
      continue;
    }

    const submittedAt = new Date(now - item.daysAgo * DAY_MS);
    const created = await FeedbackModel.create({
      text: item.text,
      source: item.source,
      rating: item.rating,
      submittedAt,
      sentiment: item.sentiment,
      confidence: item.confidence,
      topics: item.topics,
      keyPhrases: item.keyPhrases,
      complaints: item.complaints,
      positiveObservations: item.positiveObservations,
      analysisStatus: "completed",
      analysisError: null,
      analyzedAt: submittedAt,
      analysisMode: "seed",
      isSeed: true,
      importBatchId: "initial_demo_seed",
      dedupeKey,
    });

    insertedCount++;
    seededFeedbackIds.push(created._id);
  }

  // 3. Ensure a sample business insight report exists if no reports exist
  let reportCreated = false;
  const reportCount = await ReportModel.countDocuments();
  if (reportCount === 0) {
    const fromDate = new Date(now - 30 * DAY_MS);
    const toDate = new Date(now);

    await ReportModel.create({
      title: "Q4 Customer Voice & Friction Analysis",
      type: "insight",
      dateRange: { from: fromDate, to: toDate },
      summary:
        "Executive synthesis of recent customer feedback across support, email, and mobile channels. Overall customer sentiment remains predominantly positive with high praise for dashboard speed and sentiment accuracy. However, recurring churn risks are emerging around unexpected enterprise add-on charges and iPad app stability.",
      sentimentBreakdown: {
        positive: 6,
        negative: 5,
        neutral: 4,
      },
      topics: [
        { topic: "billing", count: 2, negativeCount: 1, positiveCount: 0, neutralCount: 1 },
        { topic: "dashboard", count: 1, negativeCount: 0, positiveCount: 1, neutralCount: 0 },
        { topic: "mobile-app", count: 1, negativeCount: 1, positiveCount: 0, neutralCount: 0 },
        { topic: "customer-support", count: 1, negativeCount: 0, positiveCount: 1, neutralCount: 0 },
      ],
      complaints: [
        "Unexpected enterprise tier add-on charges causing invoice disputes",
        "iPad application crashes on rendering trend charts",
        "Silent failure during large CSV imports (>4MB)",
      ],
      positiveExperiences: [
        "Automated sentiment classification eliminates manual weekly triage",
        "Support response turnaround under 15 minutes",
        "Linear/Stripe inspired dark UI theme receives positive customer remarks",
      ],
      customerNeeds: [
        "Regex or wildcard advanced search filtering on feedback table",
        "Automated weekly executive email summary digest",
      ],
      recommendations: [
        "[HIGH] Audit add-on checkout flow to require explicit two-step confirmation before recurring charges",
        "[HIGH] Deploy hotfix patch for iOS chart viewport memory leak on tablet devices",
        "[MEDIUM] Provide real-time progress bar and row-level validation feedback during CSV import",
      ],
      keyFindings: [
        {
          title: "Billing Authorization Risk",
          detail: "Customers reported surprise charges for enterprise add-ons without finance authorization.",
        },
        {
          title: "Mobile Tablet Crash",
          detail: "iPad users encounter fatal app crashes when navigating to time-series trend charts.",
        },
      ],
      supportingFeedbackIds: seededFeedbackIds.slice(0, 5),
      analysisMode: "demo",
      isSeed: true,
    });
    reportCreated = true;
  }

  return {
    dbName,
    insertedCount,
    existingCount,
    reportCreated,
    settingsCreated,
  };
}
