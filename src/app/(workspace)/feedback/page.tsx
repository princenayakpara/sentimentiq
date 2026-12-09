import React, { Suspense } from "react";
import { FeedbackView } from "@/components/feedback/feedback-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Feedback Management",
  description: "Browse, filter, analyze and manage customer feedback records.",
};

export default function FeedbackPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full rounded-xl bg-white/[0.04]" />
          <Skeleton className="h-96 w-full rounded-xl bg-white/[0.04]" />
        </div>
      }
    >
      <FeedbackView />
    </Suspense>
  );
}
