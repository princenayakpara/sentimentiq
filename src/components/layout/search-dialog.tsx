"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Search,
  LayoutDashboard,
  MessageSquareText,
  Hash,
  Sparkles,
  TrendingUp,
  UploadCloud,
  BookOpen,
  Sliders,
  ArrowRight,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { SENTIMENT_META, SOURCE_META } from "@/lib/constants";
import type { FeedbackDTO, TopicSummary } from "@/types";
import { getErrorMessage } from "@/lib/utils";

interface SearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const MODULES = [
  {
    title: "Dashboard",
    description: "Overview metrics, sentiment trends & distribution",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Feedback Management",
    description: "Browse, filter, analyze, and manage customer feedback",
    href: "/feedback",
    icon: MessageSquareText,
  },
  {
    title: "Topic Analysis",
    description: "Explore frequent topics, recurring complaints & trends",
    href: "/topics",
    icon: Hash,
  },
  {
    title: "Summarization",
    description: "Generate executive AI feedback summaries across date ranges",
    href: "/summary",
    icon: Sparkles,
  },
  {
    title: "Business Insights",
    description: "Evidence-based strategic reports & recommendations",
    href: "/insights",
    icon: TrendingUp,
  },
  {
    title: "CSV Import",
    description: "Upload and batch-analyze customer feedback files",
    href: "/import",
    icon: UploadCloud,
  },
  {
    title: "Saved Reports",
    description: "View, filter and export executive reports (CSV & PDF)",
    href: "/reports",
    icon: BookOpen,
  },
  {
    title: "Settings",
    description: "Configure workspace, confidence threshold & engine preferences",
    href: "/settings",
    icon: Sliders,
  },
];

export function SearchDialog({ open, onOpenChange }: SearchDialogProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [feedbackResults, setFeedbackResults] = useState<FeedbackDTO[]>([]);
  const [topicsCache, setTopicsCache] = useState<TopicSummary[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  // Global keyboard shortcut Cmd/Ctrl + K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  // Preload topics list once when dialog opens so topic matches are instant
  useEffect(() => {
    if (!open || topicsCache !== null) return;
    let cancelled = false;
    fetch("/api/topics?range=all")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.data?.topics) {
          setTopicsCache(json.data.topics as TopicSummary[]);
        }
      })
      .catch(() => {
        // Non-fatal: topic search silently omits server topics if offline
      });
    return () => {
      cancelled = true;
    };
  }, [open, topicsCache]);

  const trimmedQuery = query.trim();

  // Debounced live feedback search when query has >= 2 characters
  useEffect(() => {
    if (!open || trimmedQuery.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearchLoading(true);
      setSearchError(null);

      fetch(
        `/api/feedback?search=${encodeURIComponent(trimmedQuery)}&limit=6`,
        { signal: controller.signal }
      )
        .then(async (res) => {
          const json = await res.json();
          if (!res.ok) {
            throw new Error(
              typeof json.error === "string"
                ? json.error
                : json.error?.message || "Failed to search feedback."
            );
          }
          setFeedbackResults((json.data?.items ?? []) as FeedbackDTO[]);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          setFeedbackResults([]);
          setSearchError(getErrorMessage(err, "Search failed."));
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setSearchLoading(false);
          }
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, trimmedQuery, retryToken]);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (val.trim().length < 2) {
      setFeedbackResults([]);
      setSearchError(null);
      setSearchLoading(false);
    }
  };

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      onOpenChange(nextOpen);
      if (!nextOpen) {
        setQuery("");
        setFeedbackResults([]);
        setSearchError(null);
        setSearchLoading(false);
      }
    },
    [onOpenChange]
  );

  const handleSelect = (href: string) => {
    handleOpenChange(false);
    router.push(href);
  };

  const lowerQuery = trimmedQuery.toLowerCase();

  const filteredModules = useMemo(
    () =>
      MODULES.filter(
        (item) =>
          !lowerQuery ||
          item.title.toLowerCase().includes(lowerQuery) ||
          item.description.toLowerCase().includes(lowerQuery)
      ),
    [lowerQuery]
  );

  const matchingTopics = useMemo(() => {
    if (!topicsCache) return [];
    if (!lowerQuery) return topicsCache.slice(0, 4);
    return topicsCache
      .filter((item) => item.topic.toLowerCase().includes(lowerQuery))
      .slice(0, 5);
  }, [topicsCache, lowerQuery]);

  const showLiveFeedbackSection = trimmedQuery.length >= 2;
  const hasAnyResults =
    filteredModules.length > 0 ||
    matchingTopics.length > 0 ||
    (showLiveFeedbackSection && feedbackResults.length > 0);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden bg-[#0B1020]/95 border-white/10 backdrop-blur-2xl shadow-2xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Quick Search & Navigation</DialogTitle>
        </DialogHeader>

        <div className="flex items-center px-4 border-b border-white/[0.07] bg-white/[0.02]">
          <Search className="size-4 text-muted-foreground shrink-0 mr-3" />
          <Input
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Search feedback, topics, or jump to module..."
            aria-label="Global search"
            className="h-14 border-0 bg-transparent focus-visible:ring-0 text-base shadow-none px-0"
            autoFocus
          />
          {searchLoading && (
            <Loader2 className="size-4 animate-spin text-indigo-400 mr-2 shrink-0" />
          )}
          <kbd className="hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border border-white/10 bg-white/[0.05] px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-2 space-y-3">
          {/* Live Feedback Matches */}
          {showLiveFeedbackSection && (
            <div className="space-y-1">
              <div className="px-3 py-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                <span>Feedback Matches</span>
                {feedbackResults.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSelect(
                        `/feedback?search=${encodeURIComponent(trimmedQuery)}`
                      )
                    }
                    className="text-indigo-400 hover:text-indigo-300 font-medium normal-case"
                  >
                    View all in Feedback →
                  </button>
                )}
              </div>

              {searchError ? (
                <div className="mx-2 p-3 rounded-lg border border-rose-500/20 bg-rose-500/10 flex items-center justify-between gap-2 text-xs text-rose-200">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="size-3.5 text-rose-400 shrink-0" />
                    {searchError}
                  </span>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => setRetryToken((prev) => prev + 1)}
                    className="h-6 text-rose-200 hover:text-white"
                  >
                    <RefreshCw className="size-3 mr-1" />
                    Retry
                  </Button>
                </div>
              ) : searchLoading && feedbackResults.length === 0 ? (
                <div className="px-3 py-4 text-xs text-muted-foreground flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin text-indigo-400" />
                  Searching customer feedback...
                </div>
              ) : feedbackResults.length === 0 ? (
                <div className="px-3 py-2 text-xs text-muted-foreground">
                  No feedback items matched &ldquo;{trimmedQuery}&rdquo;.
                </div>
              ) : (
                feedbackResults.map((item) => {
                  const sentimentMeta = item.sentiment
                    ? SENTIMENT_META[item.sentiment]
                    : null;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(`/feedback?id=${item.id}`)}
                      className="w-full flex items-center justify-between p-2.5 rounded-lg text-left hover:bg-white/[0.06] transition-colors group"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="size-8 rounded-lg border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 mt-0.5 text-muted-foreground group-hover:text-indigo-400 group-hover:border-indigo-500/40">
                          <MessageSquareText className="size-4" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-xs font-medium text-foreground line-clamp-1 group-hover:text-white">
                            {item.text}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span>
                              {SOURCE_META[item.source]?.label ?? item.source}
                            </span>
                            {sentimentMeta && (
                              <Badge
                                variant="outline"
                                className={`text-[10px] px-1.5 py-0 ${sentimentMeta.badge}`}
                              >
                                {sentimentMeta.label}
                              </Badge>
                            )}
                            {item.topics.slice(0, 2).map((t) => (
                              <span
                                key={t}
                                className="px-1.5 py-0 rounded bg-white/[0.04] text-[10px] text-slate-300"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="size-4 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                    </button>
                  );
                })
              )}
            </div>
          )}

          {/* Matching Topics */}
          {matchingTopics.length > 0 && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                {lowerQuery ? "Matching Topics" : "Top Topics"}
              </div>
              {matchingTopics.map((topic) => (
                <button
                  key={topic.topic}
                  type="button"
                  onClick={() =>
                    handleSelect(
                      `/topics?topic=${encodeURIComponent(topic.topic)}`
                    )
                  }
                  className="w-full flex items-center justify-between p-2.5 rounded-lg text-left hover:bg-white/[0.06] transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-8 rounded-lg border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 group-hover:border-indigo-500/40 group-hover:bg-indigo-500/10 text-muted-foreground group-hover:text-indigo-400 transition-colors">
                      <Hash className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground group-hover:text-white truncate">
                        {topic.topic}
                      </p>
                      <p className="text-[11px] text-muted-foreground font-mono">
                        {topic.count} mentions · {topic.positiveCount} pos ·{" "}
                        {topic.negativeCount} neg
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                </button>
              ))}
            </div>
          )}

          {/* Navigation & Modules */}
          {filteredModules.length > 0 && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                Navigation & Modules
              </div>
              {filteredModules.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => handleSelect(item.href)}
                    className="w-full flex items-center justify-between p-2.5 rounded-lg text-left hover:bg-white/[0.06] transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-8 rounded-lg border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 group-hover:border-indigo-500/40 group-hover:bg-indigo-500/10 text-muted-foreground group-hover:text-indigo-400 transition-colors">
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground group-hover:text-white transition-colors">
                          {item.title}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="size-4 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                  </button>
                );
              })}
            </div>
          )}

          {!hasAnyResults && !searchLoading && !searchError && (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No feedback, topics, or pages found for &ldquo;{trimmedQuery}&rdquo;
            </div>
          )}
        </div>

        <div className="p-3 border-t border-white/[0.07] bg-black/20 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {trimmedQuery.length < 2
              ? "Type at least 2 characters to search feedback"
              : "Live MongoDB feedback & topic search"}
          </span>
          <span className="font-mono text-[11px]">Click item to open</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
