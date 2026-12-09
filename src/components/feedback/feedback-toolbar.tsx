"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  Plus,
  RefreshCw,
  X,
  Download,
  Calendar,
  AlertTriangle,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { SOURCES } from "@/types";
import { cn } from "@/lib/utils";

interface FeedbackToolbarProps {
  search: string;
  onSearchChange: (search: string) => void;
  sentiment: string;
  onSentimentChange: (sentiment: string) => void;
  source: string;
  onSourceChange: (source: string) => void;
  rating: string;
  onRatingChange: (rating: string) => void;
  status: string;
  onStatusChange: (status: string) => void;
  fromDate: string;
  onFromDateChange: (from: string) => void;
  toDate: string;
  onToDateChange: (to: string) => void;
  invalidDateRange: boolean;
  sort: string;
  onSortChange: (sort: string) => void;
  onRefresh: () => void;
  onAddOpen: () => void;
  onRetryFailed: () => void;
  failedCount: number;
  retryingFailed: boolean;
  refreshing: boolean;
}

export function FeedbackToolbar({
  search,
  onSearchChange,
  sentiment,
  onSentimentChange,
  source,
  onSourceChange,
  rating,
  onRatingChange,
  status,
  onStatusChange,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  invalidDateRange,
  sort,
  onSortChange,
  onRefresh,
  onAddOpen,
  onRetryFailed,
  failedCount,
  retryingFailed,
  refreshing,
}: FeedbackToolbarProps) {
  const hasActiveFilters =
    Boolean(search) ||
    sentiment !== "all" ||
    source !== "all" ||
    rating !== "all" ||
    status !== "all" ||
    Boolean(fromDate) ||
    Boolean(toDate);

  const clearAllFilters = () => {
    onSearchChange("");
    onSentimentChange("all");
    onSourceChange("all");
    onRatingChange("all");
    onStatusChange("all");
    onFromDateChange("");
    onToDateChange("");
  };

  const exportParams = new URLSearchParams({
    ...(sentiment !== "all" ? { sentiment } : {}),
    ...(source !== "all" ? { source } : {}),
    ...(status !== "all" ? { status } : {}),
    ...(search ? { search } : {}),
    ...(!invalidDateRange && fromDate ? { from: fromDate } : {}),
    ...(!invalidDateRange && toDate ? { to: toDate } : {}),
  });

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col gap-3 p-3.5 rounded-xl border border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md shadow-lg shadow-black/10">
        {/* Top Row: Search + Action Buttons */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search feedback text, topics or complaints..."
              aria-label="Search feedback"
              className="h-8 pl-9 pr-8 text-xs bg-white/[0.03] border-white/10 text-foreground placeholder:text-muted-foreground/60 focus-visible:ring-indigo-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="size-3" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Retry Failed Analyses */}
            {failedCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRetryFailed}
                disabled={retryingFailed}
                className="h-8 border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs"
              >
                {retryingFailed ? (
                  <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                ) : (
                  <RotateCcw className="size-3.5 mr-1.5" />
                )}
                Retry Failed ({failedCount})
              </Button>
            )}

            {/* Refresh Action */}
            <Button
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={refreshing}
              className="h-8 border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-xs text-foreground"
              aria-label="Refresh feedback list"
            >
              <RefreshCw
                className={`size-3.5 ${refreshing ? "animate-spin text-indigo-400" : ""}`}
              />
            </Button>

            {/* Export CSV Action */}
            <a
              href={`/api/feedback/export?${exportParams.toString()}`}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-8 border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-xs text-foreground",
              )}
              title="Export filtered records to CSV"
            >
              <Download className="size-3.5 mr-1.5" />
              Export CSV
            </a>

            {/* Add Feedback Action */}
            <Button
              size="sm"
              onClick={onAddOpen}
              className="h-8 bg-indigo-600 hover:bg-indigo-500 text-white text-xs shadow-md shadow-indigo-600/20"
            >
              <Plus className="size-3.5 mr-1" />
              Add Feedback
            </Button>
          </div>
        </div>

        {/* Bottom Row: Multi-factor Filters & Date Range */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
          {/* Sentiment Filter */}
          <Select
            value={sentiment}
            onValueChange={(val) => {
              if (val) onSentimentChange(val);
            }}
          >
            <SelectTrigger className="w-[125px] h-8 text-xs bg-white/[0.03] border-white/10 text-foreground">
              <SelectValue placeholder="Sentiment" />
            </SelectTrigger>
            <SelectContent className="bg-[#0B1020] border-white/10 text-xs">
              <SelectItem value="all">All Sentiments</SelectItem>
              <SelectItem value="positive">Positive</SelectItem>
              <SelectItem value="negative">Negative</SelectItem>
              <SelectItem value="neutral">Neutral</SelectItem>
            </SelectContent>
          </Select>

          {/* Source Filter */}
          <Select
            value={source}
            onValueChange={(val) => {
              if (val) onSourceChange(val);
            }}
          >
            <SelectTrigger className="w-[120px] h-8 text-xs bg-white/[0.03] border-white/10 text-foreground">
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

          {/* Rating Filter */}
          <Select
            value={rating}
            onValueChange={(val) => {
              if (val) onRatingChange(val);
            }}
          >
            <SelectTrigger className="w-[110px] h-8 text-xs bg-white/[0.03] border-white/10 text-foreground">
              <SelectValue placeholder="Rating" />
            </SelectTrigger>
            <SelectContent className="bg-[#0B1020] border-white/10 text-xs">
              <SelectItem value="all">All Ratings</SelectItem>
              <SelectItem value="5">5 Stars</SelectItem>
              <SelectItem value="4">4 Stars</SelectItem>
              <SelectItem value="3">3 Stars</SelectItem>
              <SelectItem value="2">2 Stars</SelectItem>
              <SelectItem value="1">1 Star</SelectItem>
            </SelectContent>
          </Select>

          {/* Status Filter */}
          <Select
            value={status}
            onValueChange={(val) => {
              if (val) onStatusChange(val);
            }}
          >
            <SelectTrigger className="w-[120px] h-8 text-xs bg-white/[0.03] border-white/10 text-foreground">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-[#0B1020] border-white/10 text-xs">
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="completed">Analyzed</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>

          {/* Date Range Filter: From & To */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1.5">
              <Calendar className="size-3.5 text-muted-foreground hidden sm:block" />
              <label htmlFor="fb-filter-from" className="text-[11px] text-muted-foreground">
                From
              </label>
              <Input
                id="fb-filter-from"
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => onFromDateChange(e.target.value)}
                aria-label="Filter feedback from date"
                className={cn(
                  "h-8 w-[132px] text-xs bg-white/[0.03] border-white/10 text-foreground",
                  invalidDateRange && "border-rose-500/60",
                )}
              />
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="fb-filter-to" className="text-[11px] text-muted-foreground">
                To
              </label>
              <Input
                id="fb-filter-to"
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => onToDateChange(e.target.value)}
                aria-label="Filter feedback to date"
                className={cn(
                  "h-8 w-[132px] text-xs bg-white/[0.03] border-white/10 text-foreground",
                  invalidDateRange && "border-rose-500/60",
                )}
              />
            </div>
          </div>

          {/* Sort Option */}
          <Select
            value={sort}
            onValueChange={(val) => {
              if (val) onSortChange(val);
            }}
          >
            <SelectTrigger className="w-[140px] h-8 text-xs bg-white/[0.03] border-white/10 text-foreground">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent className="bg-[#0B1020] border-white/10 text-xs">
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
              <SelectItem value="rating_desc">Highest rating</SelectItem>
              <SelectItem value="rating_asc">Lowest rating</SelectItem>
              <SelectItem value="confidence_desc">Highest confidence</SelectItem>
            </SelectContent>
          </Select>

          {/* Clear Filters Button */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              className="h-8 text-xs text-muted-foreground hover:text-foreground hover:bg-white/[0.05]"
            >
              <X className="size-3 mr-1" />
              Reset Filters
            </Button>
          )}
        </div>

        {/* Inline Invalid Date Range Alert */}
        {invalidDateRange && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            <AlertTriangle className="size-3.5 shrink-0 text-rose-400" />
            <span>
              Invalid date range: the &ldquo;From&rdquo; date must be earlier than or equal to the &ldquo;To&rdquo; date.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
