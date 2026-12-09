import React, { Suspense } from "react";
import { TopicsView } from "@/components/topics/topics-view";

export const metadata = {
  title: "Topic Analysis",
  description: "AI-driven topic clustering, frequency analysis, and recurring issue identification.",
};

export default function TopicsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-10 w-64 rounded-lg bg-white/[0.04] animate-pulse" />
          <div className="h-72 w-full rounded-xl bg-white/[0.03] animate-pulse border border-white/[0.06]" />
        </div>
      }
    >
      <TopicsView />
    </Suspense>
  );
}
