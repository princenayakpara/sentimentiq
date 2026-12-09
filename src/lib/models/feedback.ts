import mongoose, { Schema, type Model, type Types } from "mongoose";
import { ANALYSIS_MODES, ANALYSIS_STATUSES, SENTIMENTS, SOURCES } from "@/types";
import type { AnalysisMode, AnalysisStatus, FeedbackSource, Sentiment } from "@/types";

export interface FeedbackDocument {
  text: string;
  source: FeedbackSource;
  rating: number | null;
  submittedAt: Date;
  sentiment: Sentiment | null;
  confidence: number | null;
  topics: string[];
  keyPhrases: string[];
  complaints: string[];
  positiveObservations: string[];
  analysisStatus: AnalysisStatus;
  analysisError: string | null;
  needsReview: boolean;
  analyzedAt: Date | null;
  analysisMode: AnalysisMode | null;
  isSeed: boolean;
  importBatchId: string | null;
  dedupeKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type FeedbackLean = FeedbackDocument & { _id: Types.ObjectId };

const feedbackSchema = new Schema<FeedbackDocument>(
  {
    text: {
      type: String,
      required: [true, "Feedback text is required."],
      trim: true,
      maxlength: [5000, "Feedback text must be 5,000 characters or fewer."],
    },
    source: {
      type: String,
      enum: SOURCES,
      default: "support",
      index: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    sentiment: {
      type: String,
      enum: [...SENTIMENTS, null],
      default: null,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: null,
    },
    topics: { type: [String], default: [] },
    keyPhrases: { type: [String], default: [] },
    complaints: { type: [String], default: [] },
    positiveObservations: { type: [String], default: [] },
    analysisStatus: {
      type: String,
      enum: ANALYSIS_STATUSES,
      default: "pending",
      index: true,
    },
    analysisError: {
      type: String,
      default: null,
      maxlength: 1000,
    },
    needsReview: { type: Boolean, default: false, index: true },
    analyzedAt: { type: Date, default: null },
    analysisMode: {
      type: String,
      enum: [...ANALYSIS_MODES, null],
      default: null,
    },
    isSeed: { type: Boolean, default: false, index: true },
    importBatchId: { type: String, default: null, maxlength: 100 },
    dedupeKey: { type: String, default: undefined },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform: (_document, returned) => {
        delete (returned as { dedupeKey?: string }).dedupeKey;
        return returned;
      },
    },
  },
);

feedbackSchema.index({ submittedAt: -1, sentiment: 1 });
feedbackSchema.index({ source: 1, submittedAt: -1 });
feedbackSchema.index({ analysisStatus: 1, submittedAt: -1 });
feedbackSchema.index({ topics: 1 });
feedbackSchema.index({ isSeed: 1, submittedAt: -1 });
feedbackSchema.index(
  { dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: { dedupeKey: { $type: "string" } },
    name: "unique_import_dedupe_key",
  },
);
feedbackSchema.index({ text: "text", topics: "text" }, { name: "feedback_text_search" });

export const FeedbackModel: Model<FeedbackDocument> =
  (mongoose.models.Feedback as Model<FeedbackDocument> | undefined) ??
  mongoose.model<FeedbackDocument>("Feedback", feedbackSchema);
