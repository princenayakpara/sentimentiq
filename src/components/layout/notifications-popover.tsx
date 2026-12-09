"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Bell,
  Check,
  Sparkles,
  Database,
  AlertTriangle,
  Clock,
  FileText,
  RefreshCw,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type {
  AIProviderErrorSummary,
  AIProviderStatus,
  ReportDTO,
} from "@/types";
import { getErrorMessage } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";

interface LiveHealthPayload {
  status?: string;
  database:
    | "connected"
    | "not_configured"
    | "error"
    | {
        configured?: boolean;
        status: "connected" | "not_configured" | "error";
        message?: string;
      };
  ai: {
    configured: boolean;
    mode: "ai" | "demo";
    model: string;
    providerStatus?: AIProviderStatus;
    requiresApiKey?: boolean;
    lastError?: AIProviderErrorSummary | null;
  };
  counts?: {
    feedback: number;
    seedFeedback: number;
    reports: number;
    pending: number;
    failed: number;
  };
}

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  meta: string;
  href: string;
  type: "failed" | "pending" | "report" | "db" | "ai";
}

export function NotificationsPopover() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [health, setHealth] = useState<LiveHealthPayload | null>(null);
  const [reports, setReports] = useState<ReportDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});

  const fetchNotificationsData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    setError(null);
    try {
      const [healthRes, reportsRes] = await Promise.all([
        fetch("/api/health"),
        fetch("/api/reports"),
      ]);

      if (!healthRes.ok) {
        throw new Error("Failed to check system health status.");
      }

      const healthJson = (await healthRes.json()) as LiveHealthPayload;
      setHealth(healthJson);

      if (reportsRes.ok) {
        const reportsJson = await reportsRes.json();
        setReports(((reportsJson.data?.items ?? []) as ReportDTO[]).slice(0, 3));
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to load system notifications."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Load initial summary once on mount for the unread badge
  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/api/health"), fetch("/api/reports")])
      .then(async ([healthRes, reportsRes]) => {
        if (!healthRes.ok) {
          throw new Error("Failed to check system health status.");
        }
        const healthJson = (await healthRes.json()) as LiveHealthPayload;
        const reportsJson = reportsRes.ok ? await reportsRes.json() : null;
        if (!cancelled) {
          setHealth(healthJson);
          if (reportsJson?.data?.items) {
            setReports((reportsJson.data.items as ReportDTO[]).slice(0, 3));
          }
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Unable to load notifications."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      void fetchNotificationsData(true);
    }
  };

  const notifications = useMemo<NotificationItem[]>(() => {
    if (!health) return [];
    const items: NotificationItem[] = [];

    const failedCount = health.counts?.failed ?? 0;
    const pendingCount = health.counts?.pending ?? 0;
    const dbStatus =
      typeof health.database === "string"
        ? health.database
        : health.database.status;

    if (failedCount > 0) {
      items.push({
        id: `failed-${failedCount}`,
        title: `${failedCount} Failed Feedback ${failedCount === 1 ? "Analysis" : "Analyses"}`,
        description:
          "Open Feedback Management to inspect error diagnostics and retry failed items.",
        meta: "Action required",
        href: "/feedback?status=failed",
        type: "failed",
      });
    }

    if (pendingCount > 0) {
      items.push({
        id: `pending-${pendingCount}`,
        title: `${pendingCount} Pending Feedback ${pendingCount === 1 ? "Item" : "Items"}`,
        description:
          "Feedback records queued for AI sentiment classification and topic extraction.",
        meta: "Queue",
        href: "/feedback?status=pending",
        type: "pending",
      });
    }

    for (const report of reports) {
      items.push({
        id: `report-${report.id}`,
        title: report.title,
        description: `${report.type === "insight" ? "Business Insights" : "Executive Summary"} saved report`,
        meta: formatDateTime(report.createdAt),
        href: "/reports",
        type: "report",
      });
    }

    const dbConnected = dbStatus === "connected";
    items.push({
      id: `db-${dbStatus}`,
      title: dbConnected
        ? "MongoDB Atlas Connected"
        : `Database Status: ${dbStatus}`,
      description: dbConnected
        ? `${health.counts?.feedback ?? 0} feedback records & ${health.counts?.reports ?? 0} reports stored.`
        : "Check database configuration in Settings.",
      meta: dbStatus,
      href: "/settings",
      type: "db",
    });

    const aiProviderStatus: AIProviderStatus =
      health.ai.providerStatus ?? (health.ai.mode === "ai" ? "live" : "demo");

    if (aiProviderStatus === "error" && health.ai.lastError) {
      items.push({
        id: `ai-error-${health.ai.lastError.occurredAt}`,
        title: `OpenAI Provider Error (${health.ai.lastError.code})`,
        description: `${health.ai.lastError.message} Open Settings to verify server API configuration.`,
        meta: "Live AI error",
        href: "/settings",
        type: "failed",
      });
    } else if (aiProviderStatus === "unconfigured") {
      items.push({
        id: "ai-unconfigured",
        title: "OpenAI API Key Needs Configuration",
        description:
          "Placeholder key detected in environment. Running deterministic Demo Mode until a server OPENAI_API_KEY is configured.",
        meta: "Unconfigured",
        href: "/settings",
        type: "pending",
      });
    } else {
      items.push({
        id: `ai-${aiProviderStatus}`,
        title:
          aiProviderStatus === "live"
            ? `Live AI Active (${health.ai.model})`
            : "Demo AI Engine Active",
        description:
          aiProviderStatus === "live"
            ? "OpenAI structured sentiment, summary, and insight generation enabled."
            : "Using deterministic Demo Mode because OPENAI_API_KEY is unset. Configure in Settings instructions.",
        meta: aiProviderStatus === "live" ? "Live AI" : "Demo mode",
        href: "/settings",
        type: "ai",
      });
    }

    return items;
  }, [health, reports]);

  const unreadCount = notifications.filter((item) => !readIds[item.id]).length;

  const markAllAsRead = () => {
    const next: Record<string, boolean> = {};
    for (const item of notifications) {
      next[item.id] = true;
    }
    setReadIds(next);
  };

  const handleSelectNotification = (item: NotificationItem) => {
    setReadIds((prev) => ({ ...prev, [item.id]: true }));
    setOpen(false);
    router.push(item.href);
  };

  const getIcon = (type: NotificationItem["type"]) => {
    switch (type) {
      case "failed":
        return <AlertTriangle className="size-3.5 text-rose-400" />;
      case "pending":
        return <Clock className="size-3.5 text-amber-400" />;
      case "report":
        return <FileText className="size-3.5 text-emerald-400" />;
      case "db":
        return <Database className="size-3.5 text-sky-400" />;
      case "ai":
        return <Sparkles className="size-3.5 text-indigo-400" />;
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        className="relative inline-flex items-center justify-center size-7 text-muted-foreground hover:text-foreground rounded-lg hover:bg-white/[0.05] transition-colors"
        aria-label="View notifications"
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 sm:w-96 p-0 bg-[#0E152E]/95 border-white/10 backdrop-blur-xl shadow-2xl"
      >
        <div className="flex items-center justify-between p-3.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <span className="font-heading text-sm font-semibold text-foreground">
              Notifications
            </span>
            {unreadCount > 0 && (
              <Badge
                variant="outline"
                className="text-[10px] px-1.5 py-0 border-indigo-500/30 bg-indigo-500/10 text-indigo-400 font-mono"
              >
                {unreadCount} new
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => void fetchNotificationsData(true)}
              disabled={refreshing}
              aria-label="Refresh notifications"
              className="text-muted-foreground hover:text-foreground h-6 w-6"
            >
              <RefreshCw
                className={`size-3 ${refreshing ? "animate-spin" : ""}`}
              />
            </Button>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="xs"
                onClick={markAllAsRead}
                className="text-xs text-muted-foreground hover:text-foreground h-6 px-2"
              >
                <Check className="size-3 mr-1" />
                Mark read
              </Button>
            )}
          </div>
        </div>

        <div className="divide-y divide-white/[0.04] max-h-80 overflow-y-auto">
          {loading ? (
            <div className="p-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-indigo-400" />
              Checking live system status...
            </div>
          ) : error ? (
            <div className="p-5 text-center space-y-2">
              <div className="flex items-center justify-center gap-1.5 text-xs text-rose-300">
                <AlertCircle className="size-4 text-rose-400" />
                {error}
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => void fetchNotificationsData(true)}
                className="border-white/10"
              >
                Retry
              </Button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              No active notifications
            </div>
          ) : (
            notifications.map((item) => {
              const isRead = Boolean(readIds[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNotification(item)}
                  className={`w-full text-left p-3.5 flex items-start gap-3 transition-colors hover:bg-white/[0.05] ${
                    isRead ? "opacity-75 hover:opacity-100" : "bg-white/[0.02]"
                  }`}
                >
                  <div className="size-7 rounded-lg border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 mt-0.5">
                    {getIcon(item.type)}
                  </div>
                  <div className="space-y-0.5 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-foreground truncate">
                        {item.title}
                      </p>
                      <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                        {item.meta}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-2.5 border-t border-white/[0.08] text-center bg-black/20">
          <p className="text-[11px] text-muted-foreground">
            Live SentimentIQ queue, reports & health events
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
