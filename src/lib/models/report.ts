import mongoose, { Schema, type Model, type Types } from "mongoose";
import { REPORT_TYPES } from "@/types";
import type { ReportType } from "@/types";

export interface ReportTopicDocument {
  topic: string;
  count: number;
  negativeCount: number;
  positiveCount: number;
  neutralCount: number;
}

export interface ReportFindingDocument {
  title: string;
  detail: string;
}

export interface ReportDocument {
  title: string;
  type: ReportType;
  dateRange: { from: Date; to: Date };
  summary: string;
  sentimentBreakdown: {
    positive: number;
    negative: number;
    neutral: number;
  };
  topics: ReportTopicDocument[];
  complaints: string[];
  positiveExperiences: string[];
  customerNeeds: string[];
  recommendations: string[];
  keyFindings: ReportFindingDocument[];
  supportingFeedbackIds: Types.ObjectId[];
  analysisMode: "ai" | "demo";
  isSeed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type ReportLean = ReportDocument & { _id: Types.ObjectId };

const reportTopicSchema = new Schema<ReportTopicDocument>(
  {
    topic: { type: String, required: true, maxlength: 120 },
    count: { type: Number, default: 0, min: 0 },
    negativeCount: { type: Number, default: 0, min: 0 },
    positiveCount: { type: Number, default: 0, min: 0 },
    neutralCount: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const reportFindingSchema = new Schema<ReportFindingDocument>(
  {
    title: { type: String, required: true, maxlength: 300 },
    detail: { type: String, required: true, maxlength: 2000 },
  },
  { _id: false },
);

const reportSchema = new Schema<ReportDocument>(
  {
    title: {
      type: String,
      required: [true, "Report title is required."],
      trim: true,
      maxlength: [180, "Report title must be 180 characters or fewer."],
    },
    type: {
      type: String,
      enum: REPORT_TYPES,
      required: true,
      index: true,
    },
    dateRange: {
      from: { type: Date, required: true },
      to: { type: Date, required: true },
    },
    summary: {
      type: String,
      required: true,
      maxlength: 6000,
    },
    sentimentBreakdown: {
      positive: { type: Number, default: 0, min: 0 },
      negative: { type: Number, default: 0, min: 0 },
      neutral: { type: Number, default: 0, min: 0 },
    },
    topics: { type: [reportTopicSchema], default: [] },
    complaints: { type: [String], default: [] },
    positiveExperiences: { type: [String], default: [] },
    customerNeeds: { type: [String], default: [] },
    recommendations: { type: [String], default: [] },
    keyFindings: { type: [reportFindingSchema], default: [] },
    supportingFeedbackIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "Feedback" }],
      default: [],
      index: true,
    },
    analysisMode: {
      type: String,
      enum: ["ai", "demo"],
      default: "demo",
    },
    isSeed: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, versionKey: false },
);

reportSchema.index({ createdAt: -1 });
reportSchema.index({ type: 1, createdAt: -1 });

export const ReportModel: Model<ReportDocument> =
  (mongoose.models.Report as Model<ReportDocument> | undefined) ??
  mongoose.model<ReportDocument>("Report", reportSchema);
