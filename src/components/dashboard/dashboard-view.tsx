"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { MetricsGrid } from "./metrics-grid";
import { SentimentChart } from "./sentiment-chart";
import { TrendChart } from "./trend-chart";
import { TopicsBar } from "./topics-bar";
import { SourcesChart } from "./sources-chart";
import { RecentFeedback } from "./recent-feedback";
import { QuickInsights } from "./quick-insights";
import { PageHeader } from "@/components/shared/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RefreshCw,
  UploadCloud,
  Plus,
  Sparkles,
  FileSpreadsheet,
} from "lucide-react";
import type { DashboardResponse } from "@/types";
import { toast } from "sonner";

interface DashboardViewProps {
  initialData?: DashboardResponse | null;
}

const RANGES = [
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "90d", label: "Last 90 Days" },
  { value: "all", label: "All Time" },
];

function createEmptyDashboard(): DashboardResponse {
  return {
    range: { from: "", to: "", label: "Last 30 Days" },
    stats: {
      total: 0,
      analyzed: 0,
      pending: 0,
      failed: 0,
      analysisCoverage: 0,
      positive: 0,
      negative: 0,
      neutral: 0,
      positiveRate: 0,
      negativeRate: 0,
      neutralRate: 0,
      avgRating: null,
      ratedCount: 0,
      seedCount: 0,
      demoAnalyzedCount: 0,
      aiAnalyzedCount: 0,
    },
    previous: { total: 0, positiveRate: 0, negativeRate: 0 },
    sentimentDistribution: { positive: 0, negative: 0, neutral: 0 },
    trend: [],
    topics: [],
    sources: [],
    recentFeedback: [],
    recentReports: [],
    ai: { configured: false, model: "gpt-4o-mini", mode: "demo" },
  };
}

export function DashboardView({ initialData }: DashboardViewProps) {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState<DashboardResponse | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [refreshing, setRefreshing] = useState(false);

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/analytics?range=${range}`);
      if (!res.ok) {
        throw new Error(`Failed to load analytics: ${res.statusText}`);
      }
      const json: DashboardResponse = await res.json();
      setData(json);
      toast.success("Dashboard metrics refreshed");
    } catch (error) {
      console.warn("Analytics refresh note:", error);
      toast.error("Failed to refresh dashboard metrics");
    } finally {
      setRefreshing(false);
    }
  }, [range]);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/analytics?range=${range}`)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load analytics: ${res.statusText}`);
        }
        return res.json() as Promise<DashboardResponse>;
      })
      .then((json) => {
        if (!cancelled) {
          setData(json);
        }
      })
      .catch((error) => {
        console.warn("Analytics fetch note:", error);
        if (!cancelled) {
          setData((prev) => prev ?? createEmptyDashboard());
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [range]);

  const totalFeedback = data?.stats?.total ?? 0;

  return (
    <div className="space-y-6">
      {/* Top Header & Range Selection */}
      <PageHeader
        title="Customer Intelligence"
        description="Monitor real-time sentiment distributions, recurring issues, and customer satisfaction metrics."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              value={range}
              onValueChange={(val) => {
                if (val && val !== range) {
                  setLoading(true);
                  setRange(val);
                }
              }}
            >
              <SelectTrigger className="w-36 h-8 text-xs bg-white/[0.03] border-white/10 text-foreground">
                <SelectValue placeholder="Select Range" />
              </SelectTrigger>
              <SelectContent className="bg-[#0E152E] border-white/10 text-xs">
                {RANGES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="sm"
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="h-8 border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-xs text-muted-foreground hover:text-foreground"
              aria-label="Refresh metrics"
            >
              <RefreshCw
                className={`size-3.5 mr-1.5 ${refreshing ? "animate-spin text-indigo-400" : ""}`}
              />
              Refresh
            </Button>

            <Link
              href="/import"
              className={cn(
                buttonVariants({ size: "sm" }),
                "h-8 bg-indigo-600 hover:bg-indigo-500 text-white text-xs shadow-md shadow-indigo-600/20"
              )}
            >
              <UploadCloud className="size-3.5 mr-1.5" />
              Import Feedback
            </Link>
          </div>
        }
      />

      {/* Welcome Banner when Workspace is Empty */}
      {totalFeedback === 0 && !loading && (
        <div className="relative overflow-hidden rounded-xl border border-indigo-500/20 bg-gradient-to-r from-indigo-950/40 via-violet-950/20 to-transparent p-5 backdrop-blur-md">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Sparkles className="size-4 text-indigo-400" />
                Ready to Analyze Your Customer Voice
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                No feedback ingested yet in this date range. Upload a CSV of customer feedback or load realistic seed data to explore sentiment trends, topic clustering, and executive reports.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                href="/import"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "bg-indigo-600 hover:bg-indigo-500 text-white text-xs h-8"
                )}
              >
                <FileSpreadsheet className="size-3.5 mr-1.5" />
                Import CSV
              </Link>
              <Link
                href="/feedback"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-xs h-8 text-foreground"
                )}
              >
                <Plus className="size-3.5 mr-1.5" />
                Add Manual Feedback
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Top Metrics Row */}
      <MetricsGrid stats={data?.stats} loading={loading} />

      {/* Charts Row: Trend & Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <TrendChart trend={data?.trend} />
        </div>
        <div>
          <SentimentChart
            distribution={data?.sentimentDistribution}
            total={data?.stats.analyzed}
          />
        </div>
      </div>

      {/* Middle Row: Topics & Source Channel Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TopicsBar topics={data?.topics} />
        <SourcesChart sources={data?.sources} />
      </div>

      {/* Lower Row: Recent Feedback & Insights Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RecentFeedback items={data?.recentFeedback} />
        <QuickInsights reports={data?.recentReports} />
      </div>
    </div>
  );
}
