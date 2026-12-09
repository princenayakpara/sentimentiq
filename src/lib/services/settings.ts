import { connectToDatabase } from "@/lib/db/mongoose";
import { LIMITS } from "@/lib/constants";
import { DEFAULT_SETTINGS, SettingsModel, type SettingsLean } from "@/lib/models/settings";
import { serializeSettings } from "@/lib/serializers";
import { clamp } from "@/lib/utils";
import type { FeedbackSource, SettingsDTO } from "@/types";

export interface EffectiveSettings {
  workspaceName: string;
  defaultSource: FeedbackSource;
  defaultDateRangeDays: number;
  autoAnalyze: boolean;
  confidenceThreshold: number;
  analysisBatchSize: number;
  notifyOnFailures: boolean;
}

export async function getSettings(): Promise<SettingsLean> {
  await connectToDatabase();
  const settings = await SettingsModel.findOneAndUpdate(
    { key: "default" },
    {
      $setOnInsert: DEFAULT_SETTINGS,
    },
    {
      returnDocument: "after",
      upsert: true,
      lean: true,
      setDefaultsOnInsert: true,
    },
  );

  if (!settings) {
    throw new Error("Unable to load workspace settings.");
  }

  return settings as SettingsLean;
}

/**
 * Returns sanitized workspace settings safely falling back to defaults
 * if any stored fields are missing or out of valid bounds.
 */
export async function getEffectiveSettings(): Promise<EffectiveSettings> {
  try {
    const raw = await getSettings();
    return {
      workspaceName:
        typeof raw.workspaceName === "string" && raw.workspaceName.trim()
          ? raw.workspaceName.trim()
          : DEFAULT_SETTINGS.workspaceName,
      defaultSource: raw.defaultSource ?? DEFAULT_SETTINGS.defaultSource,
      defaultDateRangeDays:
        typeof raw.defaultDateRangeDays === "number" &&
        Number.isFinite(raw.defaultDateRangeDays)
          ? clamp(Math.round(raw.defaultDateRangeDays), 7, 365)
          : DEFAULT_SETTINGS.defaultDateRangeDays,
      autoAnalyze:
        typeof raw.autoAnalyze === "boolean"
          ? raw.autoAnalyze
          : DEFAULT_SETTINGS.autoAnalyze,
      confidenceThreshold:
        typeof raw.confidenceThreshold === "number" &&
        Number.isFinite(raw.confidenceThreshold)
          ? Number(clamp(raw.confidenceThreshold, 0, 1).toFixed(2))
          : DEFAULT_SETTINGS.confidenceThreshold,
      analysisBatchSize:
        typeof raw.analysisBatchSize === "number" &&
        Number.isFinite(raw.analysisBatchSize)
          ? clamp(Math.round(raw.analysisBatchSize), 1, LIMITS.bulkAnalyzeMax)
          : DEFAULT_SETTINGS.analysisBatchSize,
      notifyOnFailures:
        typeof raw.notifyOnFailures === "boolean"
          ? raw.notifyOnFailures
          : DEFAULT_SETTINGS.notifyOnFailures,
    };
  } catch {
    return {
      workspaceName: DEFAULT_SETTINGS.workspaceName,
      defaultSource: DEFAULT_SETTINGS.defaultSource,
      defaultDateRangeDays: DEFAULT_SETTINGS.defaultDateRangeDays,
      autoAnalyze: DEFAULT_SETTINGS.autoAnalyze,
      confidenceThreshold: DEFAULT_SETTINGS.confidenceThreshold,
      analysisBatchSize: DEFAULT_SETTINGS.analysisBatchSize,
      notifyOnFailures: DEFAULT_SETTINGS.notifyOnFailures,
    };
  }
}

export async function getSettingsDto(): Promise<SettingsDTO> {
  return serializeSettings(await getSettings());
}
