import React from "react";
import { ImportView } from "@/components/import/import-view";

export const metadata = {
  title: "Import CSV | SentimentIQ",
  description: "Upload and batch-process customer feedback CSV files.",
};

export default function ImportPage() {
  return <ImportView />;
}
