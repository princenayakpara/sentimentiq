"use client";

import React, { useState, useEffect } from "react";
import {
  Sliders,
  Sparkles,
  Database,
  Save,
  RefreshCw,
  Loader2,
  Layers,
  AlertTriangle,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { ModeBadge } from "@/components/layout/mode-badge";
import {
  SOURCES,
  type AIProviderErrorSummary,
  type AIProviderStatus,
  type FeedbackSource,
  type SettingsDTO,
} from "@/types";
import { cn, getErrorMessage } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { toast } from "sonner";

interface HealthState {
  ai: {
    configured: boolean;
    model: string;
    mode: "ai" | "demo";
    providerStatus?: AIProviderStatus;
    requiresApiKey?: boolean;
    lastError?: AIProviderErrorSummary | null;
  };
  database: {
    configured: boolean;
    status: "connected" | "not_configured" | "error";
    message?: string;
  };
  counts?: {
    feedback: number;
    seedFeedback: number;
    reports: number;
    pending: number;
    failed: number;
  };
}

export function SettingsView() {
  const [settings, setSettings] = useState<SettingsDTO | null>(null);
  const [health, setHealth] = useState<HealthState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [checking, setChecking] = useState(false);

  // Form states
  const [workspaceName, setWorkspaceName] = useState("");
  const [defaultSource, setDefaultSource] = useState<FeedbackSource>("support");
  const [defaultDateRangeDays, setDefaultDateRangeDays] = useState(30);
  const [autoAnalyze, setAutoAnalyze] = useState(false);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.6);
  const [analysisBatchSize, setAnalysisBatchSize] = useState(10);
  const [notifyOnFailures, setNotifyOnFailures] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetch("/api/settings"), fetch("/api/health")])
      .then(async ([settingsRes, healthRes]) => {
        if (cancelled) return;

        if (settingsRes.ok) {
          const sJson = await settingsRes.json();
          const s: SettingsDTO | undefined = sJson.data?.settings;
          if (s && !cancelled) {
            setSettings(s);
            setWorkspaceName(s.workspaceName);
            setDefaultSource(s.defaultSource);
            setDefaultDateRangeDays(s.defaultDateRangeDays);
            setAutoAnalyze(s.autoAnalyze);
            setConfidenceThreshold(s.confidenceThreshold);
            setAnalysisBatchSize(s.analysisBatchSize);
            setNotifyOnFailures(s.notifyOnFailures);
          }
        }

        if (healthRes.ok) {
          const hData: HealthState = await healthRes.json();
          if (!cancelled) {
            setHealth(hData);
          }
        }
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          toast.error("Failed to load settings.");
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
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceName,
          defaultSource,
          defaultDateRangeDays,
          autoAnalyze,
          confidenceThreshold,
          analysisBatchSize,
          notifyOnFailures,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || "Failed to update settings.");

      if (json.data?.settings) {
        setSettings(json.data.settings);
      }
      toast.success("Preferences updated successfully.");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to save settings."));
    } finally {
      setSaving(false);
    }
  }

  async function handleTriggerSeed() {
    try {
      setSeeding(true);
      const res = await fetch("/api/settings/seed", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || "Failed to seed demo data.");

      toast.success(json.data?.message || "Database seeded successfully.");
      // Refresh health counts
      const hRes = await fetch("/api/health");
      if (hRes.ok) setHealth(await hRes.json());
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to run seed."));
    } finally {
      setSeeding(false);
    }
  }

  async function handleCheckHealth() {
    try {
      setChecking(true);
      const res = await fetch("/api/health");
      if (res.ok) {
        const data: HealthState = await res.json();
        setHealth(data);
        toast.success("Connection diagnostics updated.");
      }
    } catch {
      toast.error("Diagnostic check failed.");
    } finally {
      setChecking(false);
    }
  }

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3">
        <Loader2 className="size-8 animate-spin text-indigo-400" />
        <p className="text-xs text-slate-400">Loading workspace configuration...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Diagnostics"
        description="Configure workspace preferences, tune AI confidence thresholds, and inspect live MongoDB Atlas connectivity."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCheckHealth}
              disabled={checking}
              className="h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
            >
              <RefreshCw className={cn("size-3.5 mr-1.5", checking && "animate-spin text-indigo-400")} />
              Check Connection
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Settings Form */}
        <form onSubmit={handleSave} className="lg:col-span-2 space-y-6">
          {/* Workspace Preferences */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-5 shadow-lg space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/[0.07]">
              <Sliders className="size-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-white">Workspace Configuration</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Workspace / Team Name
                </label>
                <input
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  maxLength={80}
                  className="w-full rounded-lg border border-white/[0.07] bg-slate-900/90 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Default Feedback Channel
                </label>
                <select
                  value={defaultSource}
                  onChange={(e) => setDefaultSource(e.target.value as FeedbackSource)}
                  className="w-full rounded-lg border border-white/[0.07] bg-slate-900/90 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  {SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {s.toUpperCase().replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Default Analytics Horizon
                </label>
                <select
                  value={defaultDateRangeDays}
                  onChange={(e) => setDefaultDateRangeDays(Number(e.target.value))}
                  className="w-full rounded-lg border border-white/[0.07] bg-slate-900/90 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                  <option value={90}>Last 90 days</option>
                  <option value={365}>Last 12 months</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Max Batch Analysis Size
                </label>
                <select
                  value={analysisBatchSize}
                  onChange={(e) => setAnalysisBatchSize(Number(e.target.value))}
                  className="w-full rounded-lg border border-white/[0.07] bg-slate-900/90 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value={5}>5 records per batch</option>
                  <option value={10}>10 records per batch (Recommended)</option>
                </select>
              </div>
            </div>
          </div>

          {/* AI Sentiment Analysis Tuning */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-5 shadow-lg space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.07]">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-white">AI Classification Thresholds</h3>
              </div>
              <ModeBadge mode={health?.ai?.mode || "demo"} />
            </div>

            <div className="space-y-4">
              {/* Confidence Threshold Slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">
                    Minimum Sentiment Confidence Threshold
                  </span>
                  <span className="font-mono text-indigo-400 font-bold">
                    {Math.round(confidenceThreshold * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="0.95"
                  step="0.05"
                  value={confidenceThreshold}
                  onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                  className="w-full accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Analyses yielding confidence below this cutoff are flagged for human review or
                  classified as neutral to prevent hallucinations.
                </p>
              </div>

              {/* Toggles */}
              <div className="space-y-3 pt-2 border-t border-white/[0.07]">
                <label className="flex items-center justify-between cursor-pointer">
                  <div className="space-y-0.5">
                    <span className="text-xs font-medium text-slate-200 block">
                      Auto-Queue Analysis on Ingestion
                    </span>
                    <span className="text-[11px] text-slate-400 block">
                      Automatically schedule AI classification upon CSV upload or manual creation.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoAnalyze}
                    onChange={(e) => setAutoAnalyze(e.target.checked)}
                    className="size-4 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 accent-indigo-600"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer pt-2">
                  <div className="space-y-0.5">
                    <span className="text-xs font-medium text-slate-200 block">
                      Failure Alerts & Retry Logging
                    </span>
                    <span className="text-[11px] text-slate-400 block">
                      Record detailed error diagnostic logs when rate limits or API timeouts occur.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifyOnFailures}
                    onChange={(e) => setNotifyOnFailures(e.target.checked)}
                    className="size-4 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 accent-indigo-600"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-[11px] text-slate-500 font-mono">
              {settings?.updatedAt ? `Last saved: ${formatDateTime(settings.updatedAt)}` : ""}
            </span>
            <Button
              type="submit"
              disabled={saving}
              className="h-9 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs px-5 shadow-md shadow-indigo-600/20"
            >
              {saving ? (
                <>
                  <Loader2 className="size-3.5 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="size-3.5 mr-2" />
                  Save Preferences
                </>
              )}
            </Button>
          </div>
        </form>

        {/* Diagnostics & Data Management Sidebar */}
        <div className="space-y-6">
          {/* Live Diagnostics Card */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-5 shadow-lg space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/[0.07]">
              <Database className="size-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">System Diagnostics</h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/70 border border-white/[0.07]">
                <span className="text-slate-400">Database Status:</span>
                {health?.database?.status === "connected" ? (
                  <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[10px]">
                    CONNECTED
                  </Badge>
                ) : (
                  <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40 text-[10px]">
                    DISCONNECTED
                  </Badge>
                )}
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/70 border border-white/[0.07]">
                <span className="text-slate-400">AI Provider Status:</span>
                {(() => {
                  const status: AIProviderStatus =
                    health?.ai?.providerStatus ??
                    (health?.ai?.mode === "ai" ? "live" : "demo");
                  if (status === "live") {
                    return (
                      <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[10px]">
                        LIVE · {health?.ai?.model ?? "OpenAI"}
                      </Badge>
                    );
                  }
                  if (status === "error") {
                    return (
                      <Badge className="bg-rose-500/20 text-rose-300 border-rose-500/40 text-[10px]">
                        ERROR · {health?.ai?.lastError?.code ?? "PROVIDER"}
                      </Badge>
                    );
                  }
                  if (status === "unconfigured") {
                    return (
                      <Badge className="bg-orange-500/20 text-orange-300 border-orange-500/40 text-[10px]">
                        UNCONFIGURED · DEMO
                      </Badge>
                    );
                  }
                  return (
                    <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40 text-[10px]">
                      DEMO MODE
                    </Badge>
                  );
                })()}
              </div>

              {health?.ai?.providerStatus === "error" && health.ai.lastError && (
                <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-rose-300 font-semibold text-xs">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    Last OpenAI Request Failed ({health.ai.lastError.operation})
                  </div>
                  <p className="text-[11px] text-rose-200/90 leading-relaxed">
                    {health.ai.lastError.message}
                  </p>
                  <p className="text-[10px] text-rose-300/70 font-mono">
                    {formatDateTime(health.ai.lastError.occurredAt)}
                  </p>
                </div>
              )}

              {health?.ai?.mode !== "ai" ? (
                <div className="p-3 rounded-lg border border-amber-500/20 bg-amber-500/5 space-y-2">
                  <div className="flex items-center gap-1.5 text-amber-300 font-semibold text-xs">
                    <KeyRound className="size-3.5 shrink-0" />
                    Server-Side OpenAI Setup Guide
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {health?.ai?.providerStatus === "unconfigured"
                      ? "A placeholder API key was detected. Replace it with a real key to switch from Demo Mode to Live OpenAI."
                      : "Deterministic Demo Mode is active because OPENAI_API_KEY is unset."}
                  </p>
                  <div className="rounded bg-slate-950/90 border border-white/[0.07] p-2 font-mono text-[10px] text-slate-300 space-y-0.5">
                    <div># In .env.local or Vercel Env Vars:</div>
                    <div className="text-indigo-300">OPENAI_API_KEY=sk-...</div>
                    <div className="text-slate-400">OPENAI_MODEL=gpt-4o-mini</div>
                  </div>
                  <p className="text-[10px] text-slate-400 flex items-center gap-1">
                    <ShieldCheck className="size-3 text-emerald-400 shrink-0" />
                    Keys stay server-side only and are never saved in MongoDB or sent to browsers.
                  </p>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-[11px] text-emerald-200/90 flex items-start gap-2">
                  <ShieldCheck className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    OpenAI key verified server-side. Running live structured outputs on{" "}
                    <span className="font-mono text-emerald-300">{health.ai.model}</span>.
                  </span>
                </div>
              )}

              {health?.counts && (
                <div className="p-3 rounded-lg bg-slate-900/70 border border-white/[0.07] space-y-1.5">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Total Feedback Records:</span>
                    <strong className="text-white">{health.counts.feedback}</strong>
                  </div>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Seeded Benchmark Records:</span>
                    <strong className="text-amber-400">{health.counts.seedFeedback}</strong>
                  </div>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Generated Saved Reports:</span>
                    <strong className="text-indigo-400">{health.counts.reports}</strong>
                  </div>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Pending / Failed Queue:</span>
                    <strong className="text-sky-400">
                      {health.counts.pending} / {health.counts.failed}
                    </strong>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Demo Data Management */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-5 shadow-lg space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/[0.07]">
              <Layers className="size-4 text-amber-400" />
              <h3 className="text-sm font-semibold text-white">Data Management</h3>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Populate or restore the verified sample benchmark feedback dataset (15 multi-channel
              records, 1 sample business report). Idempotent and non-destructive.
            </p>

            <Button
              type="button"
              variant="outline"
              disabled={seeding}
              onClick={handleTriggerSeed}
              className="w-full h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
            >
              {seeding ? (
                <>
                  <Loader2 className="size-3.5 mr-2 animate-spin" />
                  Seeding Demo Records...
                </>
              ) : (
                <>
                  <Layers className="size-3.5 mr-2" />
                  Seed Demo Feedback Data
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
