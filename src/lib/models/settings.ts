import mongoose, { Schema, type Model } from "mongoose";
import { SOURCES } from "@/types";
import type { FeedbackSource } from "@/types";

export interface SettingsDocument {
  key: string;
  workspaceName: string;
  defaultSource: FeedbackSource;
  defaultDateRangeDays: number;
  autoAnalyze: boolean;
  confidenceThreshold: number;
  analysisBatchSize: number;
  notifyOnFailures: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type SettingsLean = SettingsDocument & { _id: mongoose.Types.ObjectId };

export const DEFAULT_SETTINGS = {
  key: "default",
  workspaceName: "Northstar CX",
  defaultSource: "support" as FeedbackSource,
  defaultDateRangeDays: 30,
  autoAnalyze: false,
  confidenceThreshold: 0.6,
  analysisBatchSize: 10,
  notifyOnFailures: true,
};

const settingsSchema = new Schema<SettingsDocument>(
  {
    key: { type: String, unique: true, default: "default", required: true },
    workspaceName: {
      type: String,
      default: DEFAULT_SETTINGS.workspaceName,
      trim: true,
      maxlength: 80,
    },
    defaultSource: { type: String, enum: SOURCES, default: "support" },
    defaultDateRangeDays: { type: Number, min: 7, max: 365, default: 30 },
    autoAnalyze: { type: Boolean, default: false },
    confidenceThreshold: { type: Number, min: 0, max: 1, default: 0.6 },
    analysisBatchSize: { type: Number, min: 1, max: 10, default: 10 },
    notifyOnFailures: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

export const SettingsModel: Model<SettingsDocument> =
  (mongoose.models.Settings as Model<SettingsDocument> | undefined) ??
  mongoose.model<SettingsDocument>("Settings", settingsSchema);
