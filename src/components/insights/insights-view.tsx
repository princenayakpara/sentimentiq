"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Sparkles,
  Loader2,
  Calendar,
  AlertTriangle,
  Lightbulb,
  CheckCircle2,
  ArrowUpRight,
  Download,
  Printer,
  BookOpen,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { ModeBadge } from "@/components/layout/mode-badge";
import { RatingStars } from "@/components/shared/rating-stars";
import { SentimentBadge } from "@/components/shared/sentiment-badge";
import { SourceBadge } from "@/components/shared/source-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate } from "@/lib/format";
import { cn, getErrorMessage } from "@/lib/utils";
import type { ReportDTO, FeedbackDTO } from "@/types";

export function InsightsView() {
  const [reports, setReports] = useState<ReportDTO[]>([]);
  const [selectedReport, setSelectedReport] = useState<ReportDTO | null>(null);
  const [supportingFeedback, setSupportingFeedback] = useState<FeedbackDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [range, setRange] = useState<"7d" | "30d" | "90d" | "all">("30d");
  const [focus, setFocus] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadReportDetails = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/reports/${id}`);
      if (!res.ok) return;
      const json = await res.json();
      const payload = json.data;
      if (payload?.report) {
        setSelectedReport(payload.report);
        setSupportingFeedback(payload.supportingFeedback ?? []);
      }
    } catch (err) {
      console.error("Failed to load report details:", err);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/reports?type=insight")
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load insight reports.");
        return res.json();
      })
      .then(async (json) => {
        if (cancelled) return;
        const items: ReportDTO[] = json.data?.items ?? [];
        setReports(items);
        if (items.length > 0) {
          await loadReportDetails(items[0].id);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Failed to load reports."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadReportDetails]);

  async function handleGenerate() {
    try {
      setGenerating(true);
      setError(null);
      const res = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          range,
          focus: focus.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to generate business insights.");
      }

      const newReport: ReportDTO | undefined = json.data?.report;
      if (!newReport) {
        throw new Error("Unexpected response format from insights endpoint.");
      }
      setReports((prev) => [newReport, ...prev.filter((r) => r.id !== newReport.id)]);
      await loadReportDetails(newReport.id);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "An unexpected error occurred."));
    } finally {
      setGenerating(false);
    }
  }

  const sentimentTotal =
    selectedReport
      ? selectedReport.sentimentBreakdown.positive +
        selectedReport.sentimentBreakdown.negative +
        selectedReport.sentimentBreakdown.neutral
      : 0;

  const posPct =
    sentimentTotal > 0 && selectedReport
      ? Math.round((selectedReport.sentimentBreakdown.positive / sentimentTotal) * 100)
      : 0;
  const negPct =
    sentimentTotal > 0 && selectedReport
      ? Math.round((selectedReport.sentimentBreakdown.negative / sentimentTotal) * 100)
      : 0;
  const neuPct = sentimentTotal > 0 ? 100 - posPct - negPct : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Insights"
        description="Transform customer feedback into strategic intelligence: identify recurring churn risks, unmet customer needs, and prioritized product recommendations."
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/reports"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs",
              )}
            >
              <BookOpen className="size-3.5 mr-1.5" />
              All Saved Reports
            </Link>
          </div>
        }
      />

      {/* Generator Control Card */}
      <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-5 shadow-lg backdrop-blur-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3 flex-1">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-white">Generate Strategic Briefing</h2>
              <span className="text-xs text-slate-400">Grounded in verified stored feedback</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Time Horizon</label>
                <div className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-lg border border-white/[0.07]">
                  {(["7d", "30d", "90d", "all"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRange(r)}
                      className={cn(
                        "flex-1 py-1 text-xs font-medium rounded-md transition-all uppercase",
                        range === r
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50",
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Strategic Inquiry Focus <span className="text-slate-500">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                  placeholder="e.g. Onboarding friction, billing surprises, enterprise reporting needs"
                  className="w-full rounded-lg border border-white/[0.07] bg-slate-900/80 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 lg:pt-0">
            <Button
              onClick={handleGenerate}
              disabled={generating}
              className="w-full lg:w-auto h-9 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-md shadow-indigo-600/20"
            >
              {generating ? (
                <>
                  <Loader2 className="size-3.5 mr-2 animate-spin" />
                  Synthesizing Insights...
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5 mr-2" />
                  Run AI Insight Synthesis
                </>
              )}
            </Button>
          </div>
        </div>

        {error && (
          <div className="mt-3 p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 text-xs flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Saved Briefings Switcher */}
      {reports.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs text-slate-400 shrink-0">Saved Briefings:</span>
          {reports.slice(0, 6).map((rep) => (
            <button
              key={rep.id}
              type="button"
              onClick={() => loadReportDetails(rep.id)}
              className={cn(
                "px-3 py-1.5 rounded-lg border text-xs truncate max-w-[220px] transition-colors shrink-0",
                selectedReport?.id === rep.id
                  ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
                  : "border-white/[0.07] bg-slate-900/60 text-slate-400 hover:text-slate-200",
              )}
            >
              {rep.title}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <Loader2 className="size-8 animate-spin text-indigo-400" />
          <p className="text-xs text-slate-400">Loading business intelligence reports...</p>
        </div>
      ) : !selectedReport ? (
        <EmptyState
          icon={TrendingUp}
          title="No Strategic Reports Created Yet"
          description="Click 'Run AI Insight Synthesis' above to analyze your stored feedback and generate prioritized recommendations."
        />
      ) : (
        /* Report Details Section */
        <div className="space-y-6">
          {/* Header Card */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-6 shadow-xl backdrop-blur-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/[0.07]">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg font-bold text-white tracking-tight">{selectedReport.title}</h1>
                  <ModeBadge mode={selectedReport.analysisMode} />
                  <Badge variant="outline" className="border-indigo-500/30 bg-indigo-500/10 text-indigo-300 text-[10px]">
                    STRATEGIC BRIEFING
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="size-3.5 text-slate-500" />
                    Range: {formatDate(selectedReport.dateRange.from)} – {formatDate(selectedReport.dateRange.to)}
                  </span>
                  <span>•</span>
                  <span>Generated: {formatDate(selectedReport.createdAt)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`/api/reports/${selectedReport.id}?export=csv`}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs",
                  )}
                >
                  <Download className="size-3.5 mr-1.5" />
                  CSV Export
                </a>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
                >
                  <Printer className="size-3.5 mr-1.5" />
                  Print / PDF
                </Button>
              </div>
            </div>

            {/* Executive Overview */}
            <div className="pt-5 space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-400 mb-2">
                  Executive Overview
                </h3>
                <p className="text-sm text-slate-200 leading-relaxed bg-slate-900/60 p-4 rounded-lg border border-white/[0.07]">
                  {selectedReport.summary}
                </p>
              </div>

              {/* Sentiment Ratio Bar */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Sentiment Distribution Across Supporting Feedback</span>
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-400 font-medium">{posPct}% Positive ({selectedReport.sentimentBreakdown.positive})</span>
                    <span className="text-slate-400 font-medium">{neuPct}% Neutral ({selectedReport.sentimentBreakdown.neutral})</span>
                    <span className="text-rose-400 font-medium">{negPct}% Negative ({selectedReport.sentimentBreakdown.negative})</span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800 flex">
                  <div style={{ width: `${posPct}%` }} className="bg-emerald-500" />
                  <div style={{ width: `${neuPct}%` }} className="bg-slate-400" />
                  <div style={{ width: `${negPct}%` }} className="bg-rose-500" />
                </div>
              </div>
            </div>
          </div>

          {/* Key Strategic Findings */}
          {selectedReport.keyFindings && selectedReport.keyFindings.length > 0 && (
            <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-6 shadow-xl backdrop-blur-sm space-y-4">
              <div className="flex items-center gap-2">
                <Lightbulb className="size-4 text-amber-400" />
                <h3 className="text-sm font-semibold text-white">Key Diagnostic Findings</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {selectedReport.keyFindings.map((finding, idx) => (
                  <div key={idx} className="rounded-lg border border-white/[0.07] bg-slate-900/60 p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="flex size-5 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-400 text-[10px] font-bold">
                        {idx + 1}
                      </span>
                      <h4 className="text-xs font-semibold text-slate-200">{finding.title}</h4>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{finding.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Friction & Needs Two-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recurring Friction / Churn Risks */}
            <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-5 shadow-lg backdrop-blur-sm space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-white/[0.07]">
                <AlertTriangle className="size-4 text-rose-400" />
                <h3 className="text-sm font-semibold text-white">Recurring Friction Points</h3>
              </div>
              <ul className="space-y-2.5">
                {selectedReport.complaints.map((item, idx) => (
                  <li key={idx} className="text-xs text-slate-300 bg-slate-900/50 p-3 rounded-lg border border-white/[0.07] flex items-start gap-2.5">
                    <span className="size-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Customer Needs & Desires */}
            <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-5 shadow-lg backdrop-blur-sm space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-white/[0.07]">
                <CheckCircle2 className="size-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-white">Expressed Customer Needs</h3>
              </div>
              <ul className="space-y-2.5">
                {selectedReport.customerNeeds.map((item, idx) => (
                  <li key={idx} className="text-xs text-slate-300 bg-slate-900/50 p-3 rounded-lg border border-white/[0.07] flex items-start gap-2.5">
                    <span className="size-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Prioritized Actionable Recommendations */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-6 shadow-xl backdrop-blur-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/[0.07]">
              <ArrowUpRight className="size-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-white">Prioritized Product & Operational Recommendations</h3>
            </div>
            <div className="space-y-3">
              {selectedReport.recommendations.map((rec, idx) => {
                const isHigh = rec.startsWith("[HIGH]");
                const isMed = rec.startsWith("[MEDIUM]");
                return (
                  <div
                    key={idx}
                    className="flex items-start gap-3 p-3.5 rounded-lg border border-white/[0.07] bg-slate-900/70"
                  >
                    <Badge
                      className={cn(
                        "text-[10px] font-bold px-2 py-0.5 mt-0.5",
                        isHigh
                          ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                          : isMed
                          ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                          : "bg-sky-500/20 text-sky-300 border-sky-500/40",
                      )}
                    >
                      {isHigh ? "HIGH PRIORITY" : isMed ? "MEDIUM" : "LOW"}
                    </Badge>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {rec.replace(/^\[(HIGH|MEDIUM|LOW)\]\s*/i, "")}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Supporting Feedback Evidence */}
          {supportingFeedback.length > 0 && (
            <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-6 shadow-xl backdrop-blur-sm space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.07]">
                <div className="flex items-center gap-2">
                  <BookOpen className="size-4 text-indigo-400" />
                  <h3 className="text-sm font-semibold text-white">Supporting Feedback Citations</h3>
                </div>
                <span className="text-xs text-slate-500">
                  {supportingFeedback.length} verified customer records cited
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {supportingFeedback.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-white/[0.07]/90 bg-slate-900/60 p-3.5 space-y-2 hover:border-slate-700 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <SourceBadge source={item.source} />
                        {item.sentiment && <SentimentBadge sentiment={item.sentiment} />}
                      </div>
                      {item.rating && <RatingStars rating={item.rating} size="sm" />}
                    </div>
                    <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed italic">
                      &ldquo;{item.text}&rdquo;
                    </p>
                    <div className="text-[10px] text-slate-500 flex items-center justify-between pt-1 border-t border-white/[0.07]/60">
                      <span>{formatDate(item.submittedAt)}</span>
                      {item.isSeed && <span className="text-amber-500/80 font-mono">SEEDED DEMO</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
