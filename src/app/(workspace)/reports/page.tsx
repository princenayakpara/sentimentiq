import React from "react";
import { ReportsView } from "@/components/reports/reports-view";

export const metadata = {
  title: "Saved Reports | SentimentIQ",
  description: "View, filter, and export executive feedback summaries and business insight reports.",
};

export default function ReportsPage() {
  return <ReportsView />;
}
