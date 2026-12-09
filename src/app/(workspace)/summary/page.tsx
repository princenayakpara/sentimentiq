import React from "react";
import { SummaryView } from "@/components/summary/summary-view";

export const metadata = {
  title: "Summarization",
  description: "Generate structured executive summaries of customer feedback over custom date ranges.",
};

export default function SummaryPage() {
  return <SummaryView />;
}
