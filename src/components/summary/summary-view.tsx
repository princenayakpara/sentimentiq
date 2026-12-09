"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SentimentBadge } from "@/components/shared/sentiment-badge";
import { SourceBadge } from "@/components/shared/source-badge";
import { RatingStars } from "@/components/shared/rating-stars";
import { FeedbackDetailSheet } from "@/components/feedback/feedback-detail-sheet";
import { formatDate } from "@/lib/format";
import { LIMITS } from "@/lib/constants";
import { SOURCES, type FeedbackDTO, type FeedbackSource, type ReportDTO } from "@/types";
import {
  Sparkles,
  Calendar,
  AlertTriangle,
  Smile,
  CheckCircle2,
  Cpu,
  BookOpen,
  Download,
  Printer,
  Loader2,
  FileText,
  Eye,
  ExternalLink,
  Search,
  ListChecks,
} from "lucide-react";
import { toast } from "sonner";
import { cn, getErrorMessage } from "@/lib/utils";

const RANGES = [
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "90d", label: "Last 90 Days" },
  { value: "365d", label: "Last 12 Months" },
  { value: "custom", label: "Custom Range" },
];

export function SummaryView() {
  const [summaryMode, setSummaryMode] = useState<"range" | "ids">("range");
  const [range, setRange] = useState("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [source, setSource] = useState<string>("all");

  // Selected feedback mode state
  const [selectableItems, setSelectableItems] = useState<FeedbackDTO[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [generating, setGenerating] = useState(false);
  const [currentReport, setCurrentReport] = useState<ReportDTO | null>(null);
  const [supportingFeedback, setSupportingFeedback] = useState<FeedbackDTO[]>([]);
  const [loadingSupporting, setLoadingSupporting] = useState(false);
  const [pastReports, setPastReports] = useState<ReportDTO[]>([]);
  const [inspectItem, setInspectItem] = useState<FeedbackDTO | null>(null);

  // Initialize custom date defaults safely on client mount
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const now = new Date();
      const thirtyAgo = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
      setCustomTo((prev) => prev || now.toISOString().slice(0, 10));
      setCustomFrom((prev) => prev || thirtyAgo.toISOString().slice(0, 10));
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const fetchSupportingForReport = useCallback(async (reportId: string) => {
    setLoadingSupporting(true);
    try {
      const res = await fetch(`/api/reports/${reportId}`);
      if (res.ok) {
        const json = await res.json();
        setSupportingFeedback(json.data?.supportingFeedback ?? []);
      }
    } catch {
      setSupportingFeedback([]);
    } finally {
      setLoadingSupporting(false);
    }
  }, []);

  // Fetch past reports on load
  useEffect(() => {
    let cancelled = false;
    fetch("/api/reports?type=summary")
      .then((res) => (res.ok ? res.json() : null))
      .then(async (json) => {
        if (!cancelled && json?.data?.items) {
          const items: ReportDTO[] = json.data.items;
          setPastReports(items);
          if (items.length > 0) {
            setCurrentReport((prev) => prev ?? items[0]);
            const detailRes = await fetch(`/api/reports/${items[0].id}`);
            if (!cancelled && detailRes.ok) {
              const detailJson = await detailRes.json();
              setSupportingFeedback(detailJson.data?.supportingFeedback ?? []);
            }
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Load feedback candidates when Selected Feedback mode is active
  useEffect(() => {
    if (summaryMode !== "ids") return;
    let cancelled = false;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({
        limit: String(LIMITS.summaryFeedbackMax),
        sort: "newest",
      });
      if (candidateSearch.trim()) {
        params.set("search", candidateSearch.trim());
      }
      if (source !== "all") {
        params.set("source", source);
      }

      fetch(`/api/feedback?${params.toString()}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!cancelled && json?.data?.items) {
            setSelectableItems(json.data.items);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoadingCandidates(false);
        });
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [summaryMode, candidateSearch, source]);

  // Custom date validation
  const customRangeError = (() => {
    if (summaryMode !== "range" || range !== "custom") return null;
    if (!customFrom || !customTo) return "Select both From and To dates.";
    if (customFrom > customTo) return "From date must be earlier than or equal to To date.";
    const diffDays =
      (new Date(`${customTo}T00:00:00Z`).getTime() -
        new Date(`${customFrom}T00:00:00Z`).getTime()) /
      (24 * 60 * 60 * 1000);
    if (diffDays > 366) return "Custom summary range cannot exceed 366 days.";
    return null;
  })();

  const handleToggleCandidate = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) {
        if (prev.includes(id)) return prev;
        if (prev.length >= LIMITS.summaryFeedbackMax) {
          toast.warning(`You can select at most ${LIMITS.summaryFeedbackMax} records.`);
          return prev;
        }
        return [...prev, id];
      }
      return prev.filter((item) => item !== id);
    });
  };

  const handleSelectReport = async (rep: ReportDTO) => {
    setCurrentReport(rep);
    await fetchSupportingForReport(rep.id);
  };

  const handleGenerateSummary = async () => {
    if (summaryMode === "range" && range === "custom" && customRangeError) {
      toast.error(customRangeError);
      return;
    }
    if (summaryMode === "ids" && selectedIds.length === 0) {
      toast.error("Select at least one feedback record to summarize.");
      return;
    }

    setGenerating(true);
    try {
      let payload:
        | { mode: "ids"; ids: string[] }
        | { mode: "range"; from: string; to: string; source?: FeedbackSource };

      if (summaryMode === "ids") {
        payload = {
          mode: "ids",
          ids: selectedIds.slice(0, LIMITS.summaryFeedbackMax),
        };
      } else if (range === "custom") {
        payload = {
          mode: "range",
          from: customFrom,
          to: customTo,
          source: source !== "all" ? (source as FeedbackSource) : undefined,
        };
      } else {
        const now = new Date();
        const days = range === "7d" ? 7 : range === "90d" ? 90 : range === "365d" ? 365 : 30;
        const fromDate = new Date(now.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
        payload = {
          mode: "range",
          from: fromDate.toISOString().slice(0, 10),
          to: now.toISOString().slice(0, 10),
          source: source !== "all" ? (source as FeedbackSource) : undefined,
        };
      }

      const res = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to generate executive summary.");
      }

      const report = json.data as ReportDTO;
      toast.success("Executive summary generated and saved to reports!");
      setCurrentReport(report);
      setPastReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)]);
      await fetchSupportingForReport(report.id);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to synthesize summary."));
    } finally {
      setGenerating(false);
    }
  };

  const totalAnalyzed =
    (currentReport?.sentimentBreakdown.positive ?? 0) +
    (currentReport?.sentimentBreakdown.negative ?? 0) +
    (currentReport?.sentimentBreakdown.neutral ?? 0);

  return (
    <div className="space-y-6 pb-12">
      <div className="no-print">
        <PageHeader
          title="Executive Summarization"
          description="Synthesize customer comments across preset or custom date ranges—or hand-picked feedback—into a structured brief with citations and exports."
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/reports"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "h-8 border-white/10 bg-white/[0.03] text-xs text-foreground"
                )}
              >
                <BookOpen className="size-3.5 mr-1.5" />
                Saved Reports
              </Link>
            </div>
          }
        />
      </div>

      {/* Generator Configuration Bar */}
      <div className="no-print p-4 rounded-xl border border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md shadow-lg shadow-black/10 space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-1">
              <button
                type="button"
                onClick={() => setSummaryMode("range")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5",
                  summaryMode === "range"
                    ? "bg-indigo-600 text-white"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Calendar className="size-3" />
                Date Range
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoadingCandidates(true);
                  setSummaryMode("ids");
                }}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5",
                  summaryMode === "ids"
                    ? "bg-indigo-600 text-white"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <ListChecks className="size-3" />
                Selected Feedback
                {selectedIds.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-mono">
                    {selectedIds.length}
                  </span>
                )}
              </button>
            </div>

            {summaryMode === "range" && (
              <>
                <Select
                  value={range}
                  onValueChange={(val) => {
                    if (val) setRange(val);
                  }}
                >
                  <SelectTrigger className="w-40 h-8 text-xs bg-white/[0.03] border-white/10 text-foreground">
                    <SelectValue placeholder="Date Range" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0B1020] border-white/10 text-xs">
                    {RANGES.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {range === "custom" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <label htmlFor="sum-from" className="text-[11px] text-muted-foreground">
                        From
                      </label>
                      <Input
                        id="sum-from"
                        type="date"
                        value={customFrom}
                        max={customTo || undefined}
                        onChange={(e) => setCustomFrom(e.target.value)}
                        className="h-8 w-[132px] text-xs bg-white/[0.03] border-white/10 text-foreground"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <label htmlFor="sum-to" className="text-[11px] text-muted-foreground">
                        To
                      </label>
                      <Input
                        id="sum-to"
                        type="date"
                        value={customTo}
                        min={customFrom || undefined}
                        onChange={(e) => setCustomTo(e.target.value)}
                        className="h-8 w-[132px] text-xs bg-white/[0.03] border-white/10 text-foreground"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <Select
              value={source}
              onValueChange={(val) => {
                if (val) {
                  if (summaryMode === "ids") setLoadingCandidates(true);
                  setSource(val);
                }
              }}
            >
              <SelectTrigger className="w-36 h-8 text-xs bg-white/[0.03] border-white/10 text-foreground">
                <SelectValue placeholder="Channel" />
              </SelectTrigger>
              <SelectContent className="bg-[#0B1020] border-white/10 text-xs">
                <SelectItem value="all">All Channels</SelectItem>
                {SOURCES.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s.replace("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            size="sm"
            onClick={handleGenerateSummary}
            disabled={generating || Boolean(customRangeError)}
            className="h-8 bg-indigo-600 hover:bg-indigo-500 text-white text-xs shadow-md shadow-indigo-600/20"
          >
            {generating ? (
              <>
                <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                Synthesizing Brief...
              </>
            ) : (
              <>
                <Sparkles className="size-3.5 mr-1.5" />
                {summaryMode === "ids"
                  ? `Summarize Selected (${selectedIds.length})`
                  : "Generate Summary"}
              </>
            )}
          </Button>
        </div>

        {/* Custom Range Validation Alert */}
        {customRangeError && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            <AlertTriangle className="size-3.5 text-rose-400 shrink-0" />
            <span>{customRangeError}</span>
          </div>
        )}

        {/* Selected Feedback Picker Drawer */}
        {summaryMode === "ids" && (
          <div className="rounded-xl border border-white/[0.08] bg-black/25 p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-foreground">
                  Select Feedback Records
                </span>
                <span className="font-mono text-[11px] text-indigo-300 bg-indigo-500/15 px-2 py-0.5 rounded">
                  {selectedIds.length} / {LIMITS.summaryFeedbackMax} selected
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="size-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={candidateSearch}
                    onChange={(e) => {
                      setLoadingCandidates(true);
                      setCandidateSearch(e.target.value);
                    }}
                    placeholder="Search feedback to select..."
                    className="h-7 pl-7 text-xs bg-white/[0.03] border-white/10"
                  />
                </div>
                {selectedIds.length > 0 && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => setSelectedIds([])}
                    className="h-7 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>

            {selectedIds.length === 0 && (
              <p className="text-[11px] text-amber-300/90">
                Choose at least 1 feedback item below to generate a targeted summary.
              </p>
            )}

            <div className="max-h-56 overflow-y-auto divide-y divide-white/[0.05] rounded-lg border border-white/[0.06] bg-black/20">
              {loadingCandidates ? (
                <div className="p-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-indigo-400" />
                  Loading feedback records...
                </div>
              ) : selectableItems.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  No matching feedback records found.
                </div>
              ) : (
                selectableItems.map((item) => {
                  const isChecked = selectedIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={cn(
                        "flex items-start gap-3 p-2.5 cursor-pointer hover:bg-white/[0.03] transition-colors",
                        isChecked && "bg-indigo-500/[0.08]",
                      )}
                    >
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={(val) =>
                          handleToggleCandidate(item.id, Boolean(val))
                        }
                        className="mt-0.5"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="text-xs text-foreground/90 line-clamp-1">
                          {item.text}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                          <SourceBadge source={item.source} size="sm" />
                          <SentimentBadge sentiment={item.sentiment} size="sm" />
                          <span className="font-mono">{formatDate(item.submittedAt)}</span>
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Grid: Rendered Report & Past Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left 3 Columns: Active Report Display */}
        <div className="lg:col-span-3 space-y-6">
          {!currentReport ? (
            <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md">
              <CardContent className="p-12 text-center space-y-3">
                <div className="size-12 rounded-2xl border border-white/10 bg-white/[0.02] flex items-center justify-center text-indigo-400 mx-auto">
                  <FileText className="size-6" />
                </div>
                <h3 className="font-heading text-base font-bold text-foreground">
                  No Summary Generated Yet
                </h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                  Choose a preset or custom date range—or switch to Selected Feedback—and click &ldquo;Generate Summary&rdquo; to produce an AI-synthesized executive brief backed by customer quotes.
                </p>
                <div className="pt-2">
                  <Button
                    size="sm"
                    onClick={handleGenerateSummary}
                    disabled={generating}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs"
                  >
                    <Sparkles className="size-3.5 mr-1.5" />
                    Generate First Summary
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="print-document space-y-6">
              {/* Report Header Card */}
              <Card className="border-white/[0.08] bg-[#0E152E]/80 backdrop-blur-md shadow-xl">
                <CardHeader className="p-6 pb-4 border-b border-white/[0.06] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono uppercase tracking-wider text-indigo-400 font-semibold flex items-center gap-1.5">
                      <Sparkles className="size-3.5" />
                      Executive Feedback Brief
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white/[0.04] text-muted-foreground border border-white/[0.06] flex items-center gap-1">
                        <Cpu className="size-3 text-indigo-400" />
                        Mode: {currentReport.analysisMode.toUpperCase()}
                      </span>

                      <a
                        href={`/api/reports/${currentReport.id}?export=csv`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "xs" }),
                          "no-print h-7 border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-xs text-foreground",
                        )}
                      >
                        <Download className="size-3 mr-1" />
                        Export CSV
                      </a>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => window.print()}
                        className="no-print h-7 border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-xs text-foreground"
                      >
                        <Printer className="size-3 mr-1" />
                        Print / PDF
                      </Button>
                    </div>
                  </div>

                  <CardTitle className="font-heading text-xl font-bold text-foreground">
                    {currentReport.title}
                  </CardTitle>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3" />
                      {formatDate(currentReport.dateRange.from)} – {formatDate(currentReport.dateRange.to)}
                    </span>
                    <span>•</span>
                    <span className="font-mono">{totalAnalyzed} feedback records included</span>
                  </div>
                </CardHeader>

                <CardContent className="p-6 space-y-6">
                  {/* Executive Narrative */}
                  <div className="space-y-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80 block">
                      Executive Narrative
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed bg-white/[0.02] p-4 rounded-xl border border-white/[0.06]">
                      {currentReport.summary}
                    </p>
                  </div>

                  {/* Sentiment Distribution Snapshot */}
                  <div className="space-y-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80 block">
                      Sentiment Snapshot
                    </span>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-center space-y-0.5">
                        <span className="text-[11px] text-emerald-400 font-medium">Positive</span>
                        <p className="text-lg font-bold text-emerald-300 font-mono">
                          {currentReport.sentimentBreakdown.positive}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg border border-rose-500/20 bg-rose-500/10 text-center space-y-0.5">
                        <span className="text-[11px] text-rose-400 font-medium">Negative</span>
                        <p className="text-lg font-bold text-rose-300 font-mono">
                          {currentReport.sentimentBreakdown.negative}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg border border-sky-500/20 bg-sky-500/10 text-center space-y-0.5">
                        <span className="text-[11px] text-sky-400 font-medium">Neutral</span>
                        <p className="text-lg font-bold text-sky-300 font-mono">
                          {currentReport.sentimentBreakdown.neutral}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 2-Column Findings */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 print-break-avoid">
                    {/* Positive Highlights */}
                    <div className="space-y-2.5">
                      <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider">
                        <Smile className="size-3.5" />
                        Positive Highlights
                      </span>
                      <div className="space-y-2">
                        {currentReport.positiveExperiences.map((item, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-xs text-foreground/90 leading-relaxed"
                          >
                            {item}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Critical Friction Points */}
                    <div className="space-y-2.5">
                      <span className="text-xs font-semibold text-rose-400 flex items-center gap-1.5 uppercase tracking-wider">
                        <AlertTriangle className="size-3.5" />
                        Reported Friction & Complaints
                      </span>
                      <div className="space-y-2">
                        {currentReport.complaints.map((item, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-lg border border-rose-500/20 bg-rose-500/5 text-xs text-foreground/90 leading-relaxed"
                          >
                            {item}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Recommendations */}
                  {currentReport.recommendations && currentReport.recommendations.length > 0 && (
                    <div className="space-y-2.5 pt-4 border-t border-white/[0.06] print-break-avoid">
                      <span className="text-xs font-semibold text-indigo-400 flex items-center gap-1.5 uppercase tracking-wider">
                        <CheckCircle2 className="size-3.5" />
                        Strategic Takeaways & Action Items
                      </span>
                      <div className="space-y-2">
                        {currentReport.recommendations.map((rec, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-lg border border-indigo-500/20 bg-indigo-500/10 text-xs text-foreground/90 leading-relaxed flex items-start gap-2.5"
                          >
                            <span className="font-mono text-indigo-400 font-bold shrink-0">
                              {idx + 1}.
                            </span>
                            <p>{rec}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Supporting Feedback Citations */}
                  <div className="space-y-3 pt-4 border-t border-white/[0.06]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                        Supporting Feedback Citations
                      </span>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {supportingFeedback.length} linked record(s)
                      </span>
                    </div>

                    {loadingSupporting ? (
                      <div className="py-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                        <Loader2 className="size-4 animate-spin text-indigo-400" />
                        Loading supporting customer quotes...
                      </div>
                    ) : supportingFeedback.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">
                        No linked feedback records available for this summary.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {supportingFeedback.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2 hover:border-white/20 transition-colors"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <SourceBadge source={item.source} size="sm" />
                                <SentimentBadge sentiment={item.sentiment} size="sm" />
                              </div>
                              <RatingStars rating={item.rating} size="sm" />
                            </div>
                            <p className="text-xs text-foreground/90 line-clamp-3 leading-relaxed italic">
                              &ldquo;{item.text}&rdquo;
                            </p>
                            <div className="no-print flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.05] text-[11px]">
                              <span className="font-mono text-muted-foreground">
                                {formatDate(item.submittedAt)}
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setInspectItem(item)}
                                  className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-medium"
                                >
                                  <Eye className="size-3" />
                                  Inspect
                                </button>
                                <Link
                                  href={`/feedback?id=${item.id}`}
                                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                                >
                                  <span>Open</span>
                                  <ExternalLink className="size-3" />
                                </Link>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>

        {/* Right 1 Column: Past Generated Summaries */}
        <div className="no-print space-y-4">
          <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md">
            <CardHeader className="p-4 pb-2 border-b border-white/[0.04] flex flex-row items-center justify-between">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <BookOpen className="size-3.5 text-indigo-400" />
                Recent Summaries
              </CardTitle>
            </CardHeader>
            <CardContent className="p-2 space-y-1">
              {pastReports.length === 0 ? (
                <p className="text-xs text-muted-foreground italic p-4 text-center">
                  No previous summaries recorded.
                </p>
              ) : (
                pastReports.slice(0, 8).map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => handleSelectReport(rep)}
                    className={cn(
                      "w-full text-left p-2.5 rounded-lg text-xs transition-colors space-y-1",
                      currentReport?.id === rep.id
                        ? "bg-indigo-600/15 border border-indigo-500/30 text-white"
                        : "hover:bg-white/[0.04] text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <p className="font-medium truncate text-foreground">
                      {rep.title}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                      <span>{formatDate(rep.createdAt)}</span>
                      <span className="capitalize">{rep.analysisMode}</span>
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Inline Feedback Detail Sheet */}
      <FeedbackDetailSheet
        feedback={inspectItem}
        open={Boolean(inspectItem)}
        onOpenChange={(open) => {
          if (!open) setInspectItem(null);
        }}
        onAnalyzed={(updated) => {
          setInspectItem(updated);
          setSupportingFeedback((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item)),
          );
        }}
        onRefresh={() => {
          if (currentReport) fetchSupportingForReport(currentReport.id);
        }}
      />
    </div>
  );
}
