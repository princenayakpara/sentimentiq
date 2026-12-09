"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TopicEvidenceDialog } from "./topic-evidence-dialog";
import {
  Hash,
  AlertTriangle,
  Smile,
  RefreshCw,
  Search,
  Layers,
  ArrowRight,
} from "lucide-react";
import type { TopicAnalyticsResponse, SupportingFeedback } from "@/types";
import { getErrorMessage } from "@/lib/utils";
import { toast } from "sonner";

const RANGES = [
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "90d", label: "Last 90 Days" },
  { value: "all", label: "All Time" },
];

export function TopicsView() {
  const searchParams = useSearchParams();
  const initialTopic = searchParams.get("topic") ?? "";

  const [data, setData] = useState<TopicAnalyticsResponse | null>(null);
  const [range, setRange] = useState(initialTopic ? "all" : "30d");
  const [search, setSearch] = useState(initialTopic);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const topicParam = searchParams.get("topic");
    if (topicParam) {
      const id = requestAnimationFrame(() => {
        setSearch(topicParam);
        setRange("all");
      });
      return () => cancelAnimationFrame(id);
    }
  }, [searchParams]);

  // Evidence Dialog State
  const [evidenceDialog, setEvidenceDialog] = useState<{
    open: boolean;
    title: string;
    type: "topic" | "complaint" | "theme";
    items: SupportingFeedback[];
  }>({
    open: false,
    title: "",
    type: "topic",
    items: [],
  });

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/topics?range=${range}`);
      if (!res.ok) throw new Error("Failed to load topic analytics.");
      const json = await res.json();
      setData(json.data);
      toast.success("Topic analytics refreshed");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to fetch topics."));
    } finally {
      setRefreshing(false);
    }
  }, [range]);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/topics?range=${range}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load topic analytics.");
        return res.json();
      })
      .then((json) => {
        if (!cancelled) {
          setData(json.data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          toast.error(getErrorMessage(err, "Failed to fetch topics."));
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

  const filteredTopics = (data?.topics ?? []).filter((t) =>
    t.topic.toLowerCase().includes(search.toLowerCase())
  );

  const maxTopicCount = Math.max(...(data?.topics ?? []).map((t) => t.count), 1);

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Topic Analysis"
        description="Discover emerging customer themes, quantify topic frequency, and trace recurring complaints to supporting feedback."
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
              className="h-8 border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-xs text-foreground"
            >
              <RefreshCw
                className={`size-3.5 mr-1.5 ${refreshing ? "animate-spin text-indigo-400" : ""}`}
              />
              Refresh
            </Button>
          </div>
        }
      />

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs text-muted-foreground font-medium">
                Topics Discovered
              </span>
              <p className="text-2xl font-bold text-foreground font-heading">
                {loading ? "..." : data?.totals.topicCount ?? 0}
              </p>
            </div>
            <div className="size-8 rounded-lg border border-indigo-500/20 bg-indigo-500/10 flex items-center justify-center text-indigo-400">
              <Hash className="size-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs text-muted-foreground font-medium">
                Analyzed Dataset
              </span>
              <p className="text-2xl font-bold text-foreground font-heading">
                {loading ? "..." : data?.totals.analyzedCount ?? 0}
              </p>
            </div>
            <div className="size-8 rounded-lg border border-sky-500/20 bg-sky-500/10 flex items-center justify-center text-sky-400">
              <Layers className="size-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs text-muted-foreground font-medium">
                Recurring Complaints
              </span>
              <p className="text-2xl font-bold text-rose-400 font-heading">
                {loading ? "..." : data?.totals.complaintCount ?? 0}
              </p>
            </div>
            <div className="size-8 rounded-lg border border-rose-500/20 bg-rose-500/10 flex items-center justify-center text-rose-400">
              <AlertTriangle className="size-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs text-muted-foreground font-medium">
                Positive Themes
              </span>
              <p className="text-2xl font-bold text-emerald-400 font-heading">
                {loading ? "..." : data?.positiveThemes.length ?? 0}
              </p>
            </div>
            <div className="size-8 rounded-lg border border-emerald-500/20 bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <Smile className="size-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid: Topics List & Recurring Friction Points */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Topics Frequency & Breakdown */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md">
            <CardHeader className="p-4 pb-3 border-b border-white/[0.04] flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Hash className="size-4 text-indigo-400" />
                Discovered Topics Breakdown
              </CardTitle>
              <div className="relative w-48">
                <Search className="size-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter topics..."
                  className="h-7 pl-7 text-xs bg-white/[0.03] border-white/10 text-foreground"
                />
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {filteredTopics.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  No topics discovered matching your search criteria.
                </div>
              ) : (
                filteredTopics.map((item) => {
                  const widthPct = Math.min(
                    100,
                    Math.round((item.count / maxTopicCount) * 100)
                  );

                  return (
                    <div
                      key={item.topic}
                      className="p-3 rounded-lg border border-white/[0.04] bg-white/[0.01] hover:bg-white/[0.03] transition-colors space-y-2 group"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground capitalize">
                            #{item.topic}
                          </span>
                          <span className="text-[11px] font-mono text-muted-foreground">
                            {item.count} mentions
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          {item.positiveCount > 0 && (
                            <span className="text-[11px] font-mono text-emerald-400">
                              +{item.positiveCount} pos
                            </span>
                          )}
                          {item.negativeCount > 0 && (
                            <span className="text-[11px] font-mono text-rose-400">
                              -{item.negativeCount} neg
                            </span>
                          )}
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                              setEvidenceDialog({
                                open: true,
                                title: item.topic,
                                type: "topic",
                                items: item.supportingFeedback,
                              })
                            }
                            className="h-6 text-[11px] text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10 px-2"
                          >
                            Evidence ({item.supportingFeedback.length})
                            <ArrowRight className="size-3 ml-1" />
                          </Button>
                        </div>
                      </div>

                      {/* Visual Frequency Bar */}
                      <div className="h-2 w-full rounded-full bg-white/[0.04] overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-indigo-500 via-indigo-600 to-violet-600 rounded-full transition-all duration-500"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Recurring Complaints & Positive Themes */}
        <div className="space-y-6">
          {/* Recurring Complaints */}
          <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md">
            <CardHeader className="p-4 pb-2 border-b border-white/[0.04]">
              <CardTitle className="text-sm font-semibold text-rose-400 flex items-center gap-2">
                <AlertTriangle className="size-4" />
                Recurring Customer Complaints
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-2.5">
              {(data?.recurringComplaints ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground italic py-4 text-center">
                  No recurring complaints extracted.
                </p>
              ) : (
                data?.recurringComplaints.slice(0, 5).map((comp) => (
                  <div
                    key={comp.complaint}
                    onClick={() =>
                      setEvidenceDialog({
                        open: true,
                        title: comp.complaint,
                        type: "complaint",
                        items: comp.supportingFeedback,
                      })
                    }
                    className="p-2.5 rounded-lg border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/15 cursor-pointer transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-rose-300 line-clamp-2">
                        {comp.complaint}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 shrink-0 ml-2">
                        {comp.count}x
                      </span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Positive Praise Themes */}
          <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md">
            <CardHeader className="p-4 pb-2 border-b border-white/[0.04]">
              <CardTitle className="text-sm font-semibold text-emerald-400 flex items-center gap-2">
                <Smile className="size-4" />
                Key Customer Praise Themes
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-2.5">
              {(data?.positiveThemes ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground italic py-4 text-center">
                  No positive praise themes extracted yet.
                </p>
              ) : (
                data?.positiveThemes.slice(0, 5).map((theme) => (
                  <div
                    key={theme.theme}
                    onClick={() =>
                      setEvidenceDialog({
                        open: true,
                        title: theme.theme,
                        type: "theme",
                        items: theme.supportingFeedback,
                      })
                    }
                    className="p-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 hover:bg-emerald-500/15 cursor-pointer transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-emerald-300 line-clamp-2">
                        {theme.theme}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0 ml-2">
                        {theme.count}x
                      </span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Supporting Feedback Evidence Dialog */}
      <TopicEvidenceDialog
        title={evidenceDialog.title}
        type={evidenceDialog.type}
        feedbackItems={evidenceDialog.items}
        open={evidenceDialog.open}
        onOpenChange={(open) => setEvidenceDialog((prev) => ({ ...prev, open }))}
      />
    </div>
  );
}
