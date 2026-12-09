"use client";

import React, { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { SentimentBadge } from "@/components/shared/sentiment-badge";
import { SourceBadge } from "@/components/shared/source-badge";
import { RatingStars } from "@/components/shared/rating-stars";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatRelativeTime } from "@/lib/format";
import { getErrorMessage } from "@/lib/utils";
import type { FeedbackDTO } from "@/types";
import {
  Sparkles,
  Edit2,
  Trash2,
  Calendar,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

interface FeedbackDetailSheetProps {
  feedback: FeedbackDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (feedback: FeedbackDTO) => void;
  onDelete?: (id: string) => void;
  onAnalyzed?: (updated: FeedbackDTO) => void;
  onRefresh: () => void;
}

export function FeedbackDetailSheet({
  feedback,
  open,
  onOpenChange,
  onEdit,
  onDelete,
  onAnalyzed,
  onRefresh,
}: FeedbackDetailSheetProps) {
  const [analyzing, setAnalyzing] = useState(false);

  if (!feedback) return null;

  const isFailed = feedback.analysisStatus === "failed";

  const handleAnalyzeNow = async () => {
    if (analyzing) return;
    setAnalyzing(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: feedback.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        // Refresh the specific item so failed status and analysisError appear immediately
        const detailRes = await fetch(`/api/feedback/${feedback.id}`);
        if (detailRes.ok) {
          const detailJson = await detailRes.json();
          if (detailJson.data) onAnalyzed?.(detailJson.data);
        }
        onRefresh();
        throw new Error(json.error?.message || "Failed to analyze feedback.");
      }

      if (json.data) {
        onAnalyzed?.(json.data);
      }
      toast.success(isFailed ? "Feedback re-analyzed successfully!" : "Feedback analyzed successfully!");
      onRefresh();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Analysis request failed."));
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-xl p-0 bg-[#0B1020] border-l border-white/10 text-foreground flex flex-col justify-between overflow-y-auto"
      >
        <div className="p-6 space-y-6">
          {/* Header */}
          <SheetHeader className="p-0 space-y-2 border-b border-white/[0.08] pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <SentimentBadge
                  sentiment={feedback.sentiment}
                  confidence={feedback.confidence}
                  showConfidence
                />
                <SourceBadge source={feedback.source} />
                {feedback.needsReview && (
                  <Badge
                    variant="outline"
                    className="border-amber-500/30 bg-amber-500/10 text-amber-300 text-[10px]"
                  >
                    Needs Review
                  </Badge>
                )}
              </div>
              <RatingStars rating={feedback.rating} showText />
            </div>
            <SheetTitle className="text-base font-semibold text-foreground font-heading">
              Feedback Inspection
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground flex items-center gap-2">
              <Calendar className="size-3 text-muted-foreground" />
              <span>Submitted {formatDate(feedback.submittedAt)}</span>
              <span>•</span>
              <span className="font-mono">{formatRelativeTime(feedback.submittedAt)}</span>
            </SheetDescription>
          </SheetHeader>

          {/* Failure Diagnostic Banner */}
          {(isFailed || feedback.analysisError) && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="size-3.5 text-rose-400 shrink-0" />
                  Analysis Failed
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={handleAnalyzeNow}
                  disabled={analyzing}
                  className="h-7 border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 text-[11px]"
                >
                  <RefreshCw className={`size-3 mr-1 ${analyzing ? "animate-spin" : ""}`} />
                  Retry Analysis
                </Button>
              </div>
              <p className="text-xs text-rose-200/90 leading-relaxed">
                {feedback.analysisError ?? "The analysis request could not be completed. Retry to try again."}
              </p>
            </div>
          )}

          {/* Original Text */}
          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80 block">
              Customer Statement
            </span>
            <div className="p-4 rounded-xl border border-white/[0.08] bg-[#0E152E]/80 text-xs sm:text-sm leading-relaxed text-foreground select-text shadow-inner">
              &ldquo;{feedback.text}&rdquo;
            </div>
          </div>

          {/* AI Analysis Breakdown */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80 flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-indigo-400" />
                AI Extraction & Diagnostics
              </span>
              {feedback.confidence !== null && (
                <span className="text-xs font-mono text-muted-foreground">
                  Confidence: {Math.round(feedback.confidence * 100)}%
                </span>
              )}
            </div>

            {/* Extracted Topics */}
            <div className="space-y-1.5">
              <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                <Layers className="size-3" />
                Discovered Topics
              </span>
              {feedback.topics && feedback.topics.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {feedback.topics.map((topic) => (
                    <span
                      key={topic}
                      className="text-xs font-mono px-2.5 py-1 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
                    >
                      #{topic}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground italic">No topics extracted.</p>
              )}
            </div>

            {/* Key Phrases */}
            {feedback.keyPhrases && feedback.keyPhrases.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] text-muted-foreground font-medium">
                  Key Phrases
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {feedback.keyPhrases.map((phrase) => (
                    <span
                      key={phrase}
                      className="text-[11px] px-2 py-0.5 rounded bg-white/[0.03] text-foreground/80 border border-white/[0.06]"
                    >
                      {phrase}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Recurring Complaints */}
            {feedback.complaints && feedback.complaints.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] text-rose-400 font-medium flex items-center gap-1">
                  <AlertTriangle className="size-3" />
                  Identified Friction Points / Complaints
                </span>
                <div className="space-y-1">
                  {feedback.complaints.map((complaint, index) => (
                    <div
                      key={index}
                      className="text-xs p-2.5 rounded-lg border border-rose-500/20 bg-rose-500/10 text-rose-300 leading-relaxed"
                    >
                      {complaint}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Positive Observations */}
            {feedback.positiveObservations && feedback.positiveObservations.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="size-3" />
                  Positive Observations & Praise
                </span>
                <div className="space-y-1">
                  {feedback.positiveObservations.map((obs, index) => (
                    <div
                      key={index}
                      className="text-xs p-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-300 leading-relaxed"
                    >
                      {obs}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Audit Metadata */}
          <div className="p-3.5 rounded-xl border border-white/[0.06] bg-black/30 space-y-2 text-xs">
            <span className="text-[11px] font-semibold text-muted-foreground block uppercase tracking-wider">
              Record Metadata
            </span>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-muted-foreground">Analysis Status:</span>
                <p className="font-mono text-foreground capitalize mt-0.5">
                  {feedback.analysisStatus}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Engine Mode:</span>
                <p className="font-mono text-foreground capitalize mt-0.5 flex items-center gap-1">
                  <Cpu className="size-3 text-indigo-400" />
                  {feedback.analysisMode ?? "unassigned"}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Is Sample Seed:</span>
                <p className="font-mono text-foreground mt-0.5">
                  {feedback.isSeed ? "Yes (Sample Data)" : "No (Real Customer Data)"}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Analyzed At:</span>
                <p className="font-mono text-foreground mt-0.5 truncate">
                  {feedback.analyzedAt ? formatRelativeTime(feedback.analyzedAt) : "Pending"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-white/[0.08] bg-black/40 flex items-center justify-between gap-3">
          {onDelete ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                onDelete(feedback.id);
                onOpenChange(false);
              }}
              className="text-xs"
            >
              <Trash2 className="size-3.5 mr-1.5" />
              Delete Record
            </Button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {feedback.analysisStatus !== "completed" && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleAnalyzeNow}
                disabled={analyzing}
                className="border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/10 text-xs"
              >
                <RefreshCw className={`size-3.5 mr-1.5 ${analyzing ? "animate-spin" : ""}`} />
                {isFailed ? "Retry Analysis" : "Analyze Now"}
              </Button>
            )}

            {onEdit && (
              <Button
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onEdit(feedback);
                }}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs shadow-md shadow-indigo-600/20"
              >
                <Edit2 className="size-3.5 mr-1.5" />
                Edit
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
