import React from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { SentimentBadge } from "@/components/shared/sentiment-badge";
import { SourceBadge } from "@/components/shared/source-badge";
import { RatingStars } from "@/components/shared/rating-stars";
import { formatRelativeTime } from "@/lib/format";
import { MessageSquareText, ArrowRight } from "lucide-react";
import type { FeedbackDTO } from "@/types";

interface RecentFeedbackProps {
  items?: FeedbackDTO[];
}

export function RecentFeedback({ items = [] }: RecentFeedbackProps) {
  return (
    <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md shadow-lg shadow-black/10 flex flex-col">
      <CardHeader className="p-4 pb-3 border-b border-white/[0.04]">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <MessageSquareText className="size-4 text-indigo-400" />
            Recent Feedback Stream
          </CardTitle>
          <Link
            href="/feedback"
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium inline-flex items-center gap-1 group"
          >
            <span>View all</span>
            <ArrowRight className="size-3 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-0 flex-1">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center p-8 text-muted-foreground space-y-2">
            <div className="size-10 rounded-full border border-white/10 bg-white/[0.02] flex items-center justify-center text-muted-foreground/50">
              <MessageSquareText className="size-5" />
            </div>
            <p className="text-xs font-medium text-foreground">No Feedback Received Yet</p>
            <p className="text-[11px] max-w-[240px]">
              New customer feedback from support, email, surveys, and app stores will stream here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {items.slice(0, 5).map((feedback) => (
              <div
                key={feedback.id}
                className="p-4 hover:bg-white/[0.02] transition-colors space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SentimentBadge
                      sentiment={feedback.sentiment}
                      confidence={feedback.confidence}
                      size="sm"
                    />
                    <SourceBadge source={feedback.source} size="sm" />
                  </div>
                  <div className="flex items-center gap-2">
                    <RatingStars rating={feedback.rating} size="sm" />
                    <span className="text-[11px] text-muted-foreground font-mono">
                      {formatRelativeTime(feedback.submittedAt)}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-foreground/90 line-clamp-2 leading-relaxed">
                  &ldquo;{feedback.text}&rdquo;
                </p>

                {feedback.topics && feedback.topics.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {feedback.topics.slice(0, 3).map((topic) => (
                      <span
                        key={topic}
                        className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/[0.04] text-muted-foreground border border-white/[0.06]"
                      >
                        #{topic}
                      </span>
                    ))}
                    {feedback.isSeed && (
                      <span className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground/50 px-1.5 py-0.5 rounded border border-white/5">
                        Sample Record
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
