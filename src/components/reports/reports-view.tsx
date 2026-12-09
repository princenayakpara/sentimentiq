"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  BookOpen,
  TrendingUp,
  FileText,
  Download,
  Trash2,
  Calendar,
  Search,
  Eye,
  Loader2,
  AlertTriangle,
  X,
  Printer,
  CheckCircle2,
  Lightbulb,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { ModeBadge } from "@/components/layout/mode-badge";
import { SentimentBadge } from "@/components/shared/sentiment-badge";
import { SourceBadge } from "@/components/shared/source-badge";
import { RatingStars } from "@/components/shared/rating-stars";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReportDTO, FeedbackDTO } from "@/types";
import { toast } from "sonner";

export function ReportsView() {
  const [reports, setReports] = useState<ReportDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<"all" | "summary" | "insight">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedReport, setSelectedReport] = useState<ReportDTO | null>(null);
  const [supportingFeedback, setSupportingFeedback] = useState<FeedbackDTO[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const url = typeFilter === "all" ? "/api/reports" : `/api/reports?type=${typeFilter}`;

    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load reports");
        return res.json();
      })
      .then((json) => {
        if (!cancelled) {
          setReports(json.data?.items ?? []);
        }
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          toast.error("Failed to load saved reports.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [typeFilter]);

  function handleFilterChange(nextFilter: "all" | "summary" | "insight") {
    if (nextFilter !== typeFilter) {
      setLoading(true);
      setTypeFilter(nextFilter);
    }
  }

  async function openReportDetails(report: ReportDTO) {
    setSelectedReport(report);
    setLoadingDetails(true);
    try {
      const res = await fetch(`/api/reports/${report.id}`);
      if (res.ok) {
        const json = await res.json();
        setSupportingFeedback(json.data?.supportingFeedback ?? []);
      }
    } catch (err) {
      console.error("Failed to load details:", err);
    } finally {
      setLoadingDetails(false);
    }
  }

  async function handleDeleteReport(id: string) {
    if (!window.confirm("Are you sure you want to permanently delete this report?")) return;
    try {
      setDeletingId(id);
      const res = await fetch(`/api/reports/${id}`, { method: "DELETE" });
      if (res.ok) {
        setReports((prev) => prev.filter((r) => r.id !== id));
        if (selectedReport?.id === id) {
          setSelectedReport(null);
        }
        toast.success("Report deleted.");
      } else {
        toast.error("Failed to delete report.");
      }
    } catch (err) {
      console.error("Delete failed:", err);
      toast.error("Failed to delete report.");
    } finally {
      setDeletingId(null);
    }
  }

  const filteredReports = reports.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return r.title.toLowerCase().includes(q) || r.summary.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved Reports"
        description="Archive of all generated executive summaries and strategic business intelligence reports. Exportable as CSV and printable PDF."
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/insights"
              className={cn(
                buttonVariants({ size: "sm" }),
                "h-8 bg-indigo-600 hover:bg-indigo-500 text-white text-xs shadow-md shadow-indigo-600/20",
              )}
            >
              <TrendingUp className="size-3.5 mr-1.5" />
              New Business Report
            </Link>
            <Link
              href="/summary"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs",
              )}
            >
              <FileText className="size-3.5 mr-1.5" />
              New Executive Summary
            </Link>
          </div>
        }
      />

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#0B1022]/90 p-4 rounded-xl border border-white/[0.07] shadow-md">
        {/* Type Tabs */}
        <div className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-lg border border-white/[0.07] w-full sm:w-auto">
          <button
            type="button"
            onClick={() => handleFilterChange("all")}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
              typeFilter === "all"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/50",
            )}
          >
            All Reports ({reports.length})
          </button>
          <button
            type="button"
            onClick={() => handleFilterChange("summary")}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
              typeFilter === "summary"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/50",
            )}
          >
            Summaries
          </button>
          <button
            type="button"
            onClick={() => handleFilterChange("insight")}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
              typeFilter === "insight"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/50",
            )}
          >
            Strategic Insights
          </button>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 size-3.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search report titles & summaries..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-white/[0.07] bg-slate-900/80 pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Reports List */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3">
          <Loader2 className="size-8 animate-spin text-indigo-400" />
          <p className="text-xs text-slate-400">Loading saved reports...</p>
        </div>
      ) : filteredReports.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No Reports Found"
          description={
            searchQuery
              ? "No saved reports match your search query."
              : "Generate an executive summary or business insight report to archive strategic feedback analyses here."
          }
          action={{
            label: "Generate Business Insights",
            href: "/insights",
            icon: TrendingUp,
          }}
          secondaryAction={{
            label: "Generate Summary",
            href: "/summary",
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredReports.map((report) => (
            <div
              key={report.id}
              className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-5 shadow-lg backdrop-blur-sm transition-all hover:border-slate-700 space-y-3"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-white tracking-tight">{report.title}</h3>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] font-bold px-2 py-0.5 uppercase",
                        report.type === "insight"
                          ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-300"
                          : "border-sky-500/30 bg-sky-500/10 text-sky-300",
                      )}
                    >
                      {report.type === "insight" ? "Business Insight" : "Executive Summary"}
                    </Badge>
                    <ModeBadge mode={report.analysisMode} />
                    {report.isSeed && (
                      <span className="text-[10px] text-amber-500/90 font-mono">SEEDED</span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="size-3.5 text-slate-500" />
                      {formatDate(report.dateRange.from)} – {formatDate(report.dateRange.to)}
                    </span>
                    <span>•</span>
                    <span>Created {formatDate(report.createdAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openReportDetails(report)}
                    className="h-8 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white text-xs"
                  >
                    <Eye className="size-3.5 mr-1.5" />
                    View Details
                  </Button>
                  <a
                    href={`/api/reports/${report.id}?export=csv`}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs",
                    )}
                  >
                    <Download className="size-3.5 mr-1.5" />
                    CSV
                  </a>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={deletingId === report.id}
                    onClick={() => handleDeleteReport(report.id)}
                    className="h-8 border-rose-500/30 text-rose-400 hover:bg-rose-500/10 text-xs"
                  >
                    {deletingId === report.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5" />
                    )}
                  </Button>
                </div>
              </div>

              <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed bg-slate-900/40 p-3 rounded-lg border border-white/[0.07]/60">
                {report.summary}
              </p>

              <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                <div className="flex items-center gap-4">
                  <span className="text-emerald-400 font-medium">
                    +{report.sentimentBreakdown.positive} positive
                  </span>
                  <span className="text-slate-400 font-medium">
                    ~{report.sentimentBreakdown.neutral} neutral
                  </span>
                  <span className="text-rose-400 font-medium">
                    -{report.sentimentBreakdown.negative} negative
                  </span>
                </div>
                <span>
                  {report.supportingFeedbackIds?.length || 0} supporting citations
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Report Details Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in-0 duration-200">
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/[0.07] bg-[#0B1020] p-6 shadow-2xl space-y-6">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.07]">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-bold text-white tracking-tight">
                    {selectedReport.title}
                  </h2>
                  <Badge
                    variant="outline"
                    className="border-indigo-500/30 bg-indigo-500/10 text-indigo-300 text-[10px] uppercase font-bold"
                  >
                    {selectedReport.type === "insight" ? "Business Insight" : "Executive Summary"}
                  </Badge>
                  <ModeBadge mode={selectedReport.analysisMode} />
                </div>
                <p className="text-xs text-slate-400">
                  {formatDate(selectedReport.dateRange.from)} to {formatDate(selectedReport.dateRange.to)} • Generated {formatDate(selectedReport.createdAt)}
                </p>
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
                  CSV
                </a>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
                >
                  <Printer className="size-3.5 mr-1.5" />
                  Print
                </Button>
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Overview */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                Executive Overview
              </h4>
              <p className="text-xs text-slate-200 leading-relaxed bg-slate-900/70 p-4 rounded-xl border border-white/[0.07]">
                {selectedReport.summary}
              </p>
            </div>

            {/* Key Findings if present */}
            {selectedReport.keyFindings && selectedReport.keyFindings.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Lightbulb className="size-4 text-amber-400" />
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    Key Diagnostic Findings
                  </h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {selectedReport.keyFindings.map((f, i) => (
                    <div key={i} className="p-3.5 rounded-lg border border-white/[0.07] bg-slate-900/60 space-y-1.5">
                      <h5 className="text-xs font-bold text-slate-200">{f.title}</h5>
                      <p className="text-xs text-slate-400 leading-relaxed">{f.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Friction Points & Needs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Complaints / Friction */}
              <div className="p-4 rounded-xl border border-white/[0.07] bg-slate-900/50 space-y-2.5">
                <h4 className="text-xs font-semibold text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="size-3.5" />
                  Reported Complaints & Friction
                </h4>
                <ul className="space-y-2">
                  {selectedReport.complaints.map((c, i) => (
                    <li key={i} className="text-xs text-slate-300 flex items-start gap-2">
                      <span className="size-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Recommendations */}
              <div className="p-4 rounded-xl border border-white/[0.07] bg-slate-900/50 space-y-2.5">
                <h4 className="text-xs font-semibold text-indigo-400 flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5" />
                  Recommended Action Plan
                </h4>
                <ul className="space-y-2">
                  {selectedReport.recommendations.map((r, i) => (
                    <li key={i} className="text-xs text-slate-300 flex items-start gap-2">
                      <span className="size-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Supporting Customer Evidence */}
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Supporting Customer Citations ({supportingFeedback.length})
              </h4>
              {loadingDetails ? (
                <div className="py-6 flex items-center justify-center">
                  <Loader2 className="size-5 animate-spin text-indigo-400" />
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-60 overflow-y-auto">
                  {supportingFeedback.map((f) => (
                    <div
                      key={f.id}
                      className="p-3 rounded-lg border border-white/[0.07] bg-slate-900/70 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <SourceBadge source={f.source} />
                          {f.sentiment && <SentimentBadge sentiment={f.sentiment} />}
                        </div>
                        {f.rating && <RatingStars rating={f.rating} size="sm" />}
                      </div>
                      <p className="text-xs text-slate-300 italic line-clamp-3">
                        &ldquo;{f.text}&rdquo;
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
