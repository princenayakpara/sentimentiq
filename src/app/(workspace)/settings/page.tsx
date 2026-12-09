import React from "react";
import { SettingsView } from "@/components/settings/settings-view";

export const metadata = {
  title: "Settings & Diagnostics | SentimentIQ",
  description: "Configure workspace preferences, tune AI confidence thresholds, and inspect live MongoDB Atlas connectivity.",
};

export default function SettingsPage() {
  return <SettingsView />;
}
