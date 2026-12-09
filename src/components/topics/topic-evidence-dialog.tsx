"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { SentimentBadge } from "@/components/shared/sentiment-badge";
import { SourceBadge } from "@/components/shared/source-badge";
import { RatingStars } from "@/components/shared/rating-stars";
import { formatDate } from "@/lib/format";
import type { SupportingFeedback } from "@/types";
import { MessageSquareQuote, Layers } from "lucide-react";

interface TopicEvidenceDialogProps {
  title: string;
  type: "topic" | "complaint" | "theme";
  feedbackItems: SupportingFeedback[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TopicEvidenceDialog({
  title,
  type,
  feedbackItems,
  open,
  onOpenChange,
}: TopicEvidenceDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl bg-[#0E152E] border-white/10 text-foreground max-h-[85vh] flex flex-col">
        <DialogHeader className="border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider">
            <Layers className="size-3.5" />
            <span>Supporting Evidence</span>
          </div>
          <DialogTitle className="font-heading text-base font-bold text-foreground">
            {type === "topic" ? `#${title}` : title}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {feedbackItems.length} supporting customer feedback record(s) linked to this {type}.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.04] pr-1 space-y-3 py-2">
          {feedbackItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No direct customer quotes linked to this item.
            </div>
          ) : (
            feedbackItems.map((item) => (
              <div key={item.id} className="pt-3 first:pt-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SentimentBadge sentiment={item.sentiment} size="sm" />
                    <SourceBadge source={item.source} size="sm" />
                  </div>
                  <div className="flex items-center gap-2">
                    <RatingStars rating={item.rating} size="sm" />
                    <span className="text-[11px] text-muted-foreground font-mono">
                      {formatDate(item.submittedAt)}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-white/[0.06] bg-white/[0.02] text-xs text-foreground/90 leading-relaxed flex items-start gap-2.5">
                  <MessageSquareQuote className="size-4 text-indigo-400/60 shrink-0 mt-0.5" />
                  <p>&ldquo;{item.text}&rdquo;</p>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
