"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { FeedbackToolbar } from "./feedback-toolbar";
import { FeedbackTable } from "./feedback-table";
import { AddFeedbackDialog } from "./add-feedback-dialog";
import { EditFeedbackDialog } from "./edit-feedback-dialog";
import { FeedbackDetailSheet } from "./feedback-detail-sheet";
import { BulkActionBar } from "./bulk-action-bar";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { BulkAnalysisResult } from "@/lib/ai/analyze";
import type { FeedbackDTO, FeedbackListResponse } from "@/types";
import { getErrorMessage } from "@/lib/utils";
import { toast } from "sonner";

export function FeedbackView() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";
  const initialStatus = searchParams.get("status") ?? "all";
  const requestedDetailId = searchParams.get("id");

  const [items, setItems] = useState<FeedbackDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [retryingFailed, setRetryingFailed] = useState(false);
  const [batchLimit, setBatchLimit] = useState(10);

  // Filters & Pagination State
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState(initialSearch);
  const [sentiment, setSentiment] = useState("all");
  const [source, setSource] = useState("all");
  const [rating, setRating] = useState("all");
  const [status, setStatus] = useState(initialStatus);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sort, setSort] = useState("newest");

  // Pagination & Counts
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 1,
    hasNext: false,
    hasPrev: false,
  });
  const [summary, setSummary] = useState({ total: 0, pending: 0, failed: 0 });

  // Interactive Selection & Dialog States
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailItem, setDetailItem] = useState<FeedbackDTO | null>(null);
  const [editItem, setEditItem] = useState<FeedbackDTO | null>(null);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    params.set("sort", sort);
    if (search) params.set("search", search);
    if (sentiment !== "all") params.set("sentiment", sentiment);
    if (source !== "all") params.set("source", source);
    if (rating !== "all") params.set("rating", rating);
    if (status !== "all") params.set("status", status);
    if (!invalidDateRange) {
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
    }
    return params.toString();
  }, [page, limit, search, sentiment, source, rating, status, fromDate, toDate, invalidDateRange, sort]);

  const fetchFeedback = useCallback(
    async (isManual = false) => {
      if (invalidDateRange) return;
      if (isManual) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await fetch(`/api/feedback?${buildQueryString()}`);
        if (!res.ok) {
          throw new Error(`Failed to fetch feedback: ${res.statusText}`);
        }
        const json = await res.json();
        const data: FeedbackListResponse = json.data;

        setItems(data.items);
        setPagination(data.pagination);
        setSummary(data.summary);

        if (isManual) {
          toast.success("Feedback records refreshed");
        }
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, "Failed to load feedback records."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [buildQueryString, invalidDateRange]
  );

  useEffect(() => {
    let cancelled = false;

    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const configuredSize = json?.data?.settings?.analysisBatchSize;
        if (!cancelled && typeof configuredSize === "number" && configuredSize >= 1) {
          setBatchLimit(configuredSize);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!requestedDetailId) return;
    let cancelled = false;

    fetch(`/api/feedback/${requestedDetailId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.data) {
          setDetailItem(json.data as FeedbackDTO);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [requestedDetailId]);

  useEffect(() => {
    if (invalidDateRange) return;
    let cancelled = false;

    fetch(`/api/feedback?${buildQueryString()}`)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to fetch feedback: ${res.statusText}`);
        }
        return res.json();
      })
      .then((json) => {
        if (cancelled) return;
        const data: FeedbackListResponse = json.data;
        setItems(data.items);
        setPagination(data.pagination);
        setSummary(data.summary);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          toast.error(getErrorMessage(err, "Failed to load feedback records."));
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
  }, [buildQueryString, invalidDateRange]);

  // Reset page to 1 when filters change
  const handleSearchChange = (newSearch: string) => {
    setLoading(true);
    setSearch(newSearch);
    setPage(1);
  };
  const handleSentimentChange = (newVal: string) => {
    setLoading(true);
    setSentiment(newVal);
    setPage(1);
  };
  const handleSourceChange = (newVal: string) => {
    setLoading(true);
    setSource(newVal);
    setPage(1);
  };
  const handleRatingChange = (newVal: string) => {
    setLoading(true);
    setRating(newVal);
    setPage(1);
  };
  const handleStatusChange = (newVal: string) => {
    setLoading(true);
    setStatus(newVal);
    setPage(1);
  };
  const handleFromDateChange = (newVal: string) => {
    const nextInvalid = Boolean(newVal && toDate && newVal > toDate);
    if (!nextInvalid) setLoading(true);
    setFromDate(newVal);
    setPage(1);
  };
  const handleToDateChange = (newVal: string) => {
    const nextInvalid = Boolean(fromDate && newVal && fromDate > newVal);
    if (!nextInvalid) setLoading(true);
    setToDate(newVal);
    setPage(1);
  };
  const handleSortChange = (newVal: string) => {
    setLoading(true);
    setSort(newVal);
    setPage(1);
  };

  // Row Selection Handlers
  const handleSelectRow = (id: string, selected: boolean) => {
    setSelectedIds((prev) =>
      selected
        ? prev.includes(id)
          ? prev
          : [...prev, id]
        : prev.filter((item) => item !== id)
    );
  };

  const handleSelectAll = (selected: boolean) => {
    setSelectedIds(selected ? items.map((i) => i.id) : []);
  };

  // Delete Action
  const handleDeleteConfirm = async () => {
    if (!deleteConfirmId) return;

    try {
      const res = await fetch(`/api/feedback/${deleteConfirmId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("Failed to delete record.");
      }
      toast.success("Feedback record deleted.");
      setDeleteConfirmId(null);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteConfirmId));
      fetchFeedback();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Could not delete feedback."));
    }
  };

  // Bulk Analyze Selected
  const handleBulkAnalyze = async () => {
    const uniqueIds = [...new Set(selectedIds)];
    if (uniqueIds.length === 0) return;

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: uniqueIds }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Batch analysis failed.");
      }

      const result = json.data as BulkAnalysisResult;
      const skippedNotice =
        uniqueIds.length > batchLimit
          ? ` (batch limit ${batchLimit} applied)`
          : "";

      if (result.analyzed > 0 && result.failed === 0) {
        toast.success(`Analyzed ${result.analyzed} feedback record(s)${skippedNotice}.`);
      } else if (result.analyzed > 0 && result.failed > 0) {
        toast.warning(
          `Analyzed ${result.analyzed} record(s); ${result.failed} failed${skippedNotice}.`,
        );
      } else if (result.failed > 0) {
        toast.error(`Analysis failed for ${result.failed} record(s).`);
      } else {
        toast.info("No records were processed in this batch.");
      }

      const failedIds = new Set(
        result.results.filter((r) => r.status === "failed").map((r) => r.id),
      );
      setSelectedIds((prev) => prev.filter((id) => failedIds.has(id)));
      await fetchFeedback();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Batch analysis failed."));
    }
  };

  // Retry Failed Analyses
  const handleRetryFailed = async () => {
    if (retryingFailed) return;
    setRetryingFailed(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "failed" }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Retry failed analyses request failed.");
      }

      const result = json.data as BulkAnalysisResult;
      if (result.analyzed > 0 && result.failed === 0) {
        toast.success(`Recovered ${result.analyzed} previously failed analysis record(s).`);
      } else if (result.analyzed > 0 && result.failed > 0) {
        toast.warning(
          `Recovered ${result.analyzed} record(s); ${result.failed} still failed.`,
        );
      } else if (result.failed > 0) {
        toast.error(`Retry failed for ${result.failed} record(s).`);
      } else {
        toast.info("No failed analyses pending retry.");
      }
      await fetchFeedback();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to retry analyses."));
    } finally {
      setRetryingFailed(false);
    }
  };

  // Bulk Delete & Reset Actions
  const handleBulkDelete = async () => {
    try {
      const res = await fetch("/api/feedback/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", ids: selectedIds }),
      });
      if (!res.ok) throw new Error("Bulk delete failed.");
      toast.success(`Deleted ${selectedIds.length} feedback record(s).`);
      setSelectedIds([]);
      fetchFeedback();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Bulk operation failed."));
    }
  };

  const handleBulkReset = async () => {
    try {
      const res = await fetch("/api/feedback/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_status", ids: selectedIds }),
      });
      if (!res.ok) throw new Error("Bulk reset failed.");
      toast.success(`Reset status for ${selectedIds.length} item(s).`);
      setSelectedIds([]);
      fetchFeedback();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Bulk operation failed."));
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <PageHeader
        title="Feedback Management"
        description="Search, filter, inspect original feedback transcripts, and manage sentiment classifications."
        badge={
          <div className="flex items-center gap-2">
            {summary.pending > 0 && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                {summary.pending} pending
              </span>
            )}
            {summary.failed > 0 && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
                {summary.failed} failed
              </span>
            )}
          </div>
        }
      />

      {/* Toolbar & Filters */}
      <FeedbackToolbar
        search={search}
        onSearchChange={handleSearchChange}
        sentiment={sentiment}
        onSentimentChange={handleSentimentChange}
        source={source}
        onSourceChange={handleSourceChange}
        rating={rating}
        onRatingChange={handleRatingChange}
        status={status}
        onStatusChange={handleStatusChange}
        fromDate={fromDate}
        onFromDateChange={handleFromDateChange}
        toDate={toDate}
        onToDateChange={handleToDateChange}
        invalidDateRange={invalidDateRange}
        sort={sort}
        onSortChange={handleSortChange}
        onRefresh={() => fetchFeedback(true)}
        onAddOpen={() => setAddDialogOpen(true)}
        onRetryFailed={handleRetryFailed}
        failedCount={summary.failed}
        retryingFailed={retryingFailed}
        refreshing={refreshing}
      />

      {/* Main Table */}
      <FeedbackTable
        items={items}
        loading={loading}
        selectedIds={selectedIds}
        onSelectRow={handleSelectRow}
        onSelectAll={handleSelectAll}
        onViewDetail={setDetailItem}
        onEdit={setEditItem}
        onDelete={(id) => setDeleteConfirmId(id)}
      />

      {/* Pagination Footer */}
      {pagination.total > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground pt-2">
          <div>
            Showing{" "}
            <span className="font-medium text-foreground">
              {Math.min((pagination.page - 1) * pagination.limit + 1, pagination.total)}
            </span>{" "}
            to{" "}
            <span className="font-medium text-foreground">
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{" "}
            of{" "}
            <span className="font-medium text-foreground font-mono">
              {pagination.total.toLocaleString()}
            </span>{" "}
            feedback items
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.max(1, p - 1));
              }}
              disabled={!pagination.hasPrev || loading}
              className="h-8 border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-xs text-foreground"
            >
              <ChevronLeft className="size-3.5 mr-1" />
              Previous
            </Button>
            <span className="px-3 py-1 font-mono text-xs">
              Page {pagination.page} of {pagination.pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.min(pagination.pages, p + 1));
              }}
              disabled={!pagination.hasNext || loading}
              className="h-8 border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-xs text-foreground"
            >
              Next
              <ChevronRight className="size-3.5 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        selectedCount={selectedIds.length}
        batchLimit={batchLimit}
        onClearSelection={() => setSelectedIds([])}
        onAnalyzeSelected={handleBulkAnalyze}
        onDeleteSelected={handleBulkDelete}
        onResetSelected={handleBulkReset}
      />

      {/* Detail Slide-Over Sheet */}
      <FeedbackDetailSheet
        feedback={detailItem}
        open={Boolean(detailItem)}
        onOpenChange={(open) => {
          if (!open) setDetailItem(null);
        }}
        onEdit={(item) => {
          setDetailItem(null);
          setEditItem(item);
        }}
        onDelete={(id) => setDeleteConfirmId(id)}
        onAnalyzed={(updated) => {
          setDetailItem(updated);
          setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
        }}
        onRefresh={() => fetchFeedback()}
      />

      {/* Add Feedback Dialog */}
      <AddFeedbackDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        onSuccess={() => fetchFeedback()}
      />

      {/* Edit Feedback Dialog */}
      <EditFeedbackDialog
        key={editItem?.id ?? "closed"}
        feedback={editItem}
        open={Boolean(editItem)}
        onOpenChange={(open) => {
          if (!open) setEditItem(null);
        }}
        onSuccess={(updated) => {
          setDetailItem((prev) => (prev?.id === updated.id ? updated : prev));
          fetchFeedback();
        }}
      />

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog
        open={Boolean(deleteConfirmId)}
        onOpenChange={(open) => {
          if (!open) setDeleteConfirmId(null);
        }}
      >
        <AlertDialogContent className="bg-[#0B1022] border-white/10 text-foreground max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-heading text-base font-bold">
              Confirm Deletion
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Are you sure you want to permanently delete this feedback record? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-white/10 bg-white/[0.03] text-xs text-foreground">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-rose-600 hover:bg-rose-500 text-white text-xs shadow-md shadow-rose-600/20"
            >
              Delete Record
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
