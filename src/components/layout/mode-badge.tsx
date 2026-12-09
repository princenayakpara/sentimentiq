"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Cpu, AlertTriangle, KeyRound } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AIProviderErrorSummary, AIProviderStatus } from "@/types";

interface HealthInfo {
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
  };
}

interface ModeBadgeProps {
  mode?: "ai" | "demo" | "seed";
}

export function ModeBadge({ mode }: ModeBadgeProps = {}) {
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [loading, setLoading] = useState(!mode);

  useEffect(() => {
    if (mode) return;
    let mounted = true;
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (mounted && data) setHealth(data);
      })
      .catch(() => {
        // Silently keep default fallback
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [mode]);

  if (mode) {
    if (mode === "ai") {
      return (
        <Badge
          variant="outline"
          className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px] px-2 py-0.5 gap-1 shadow-[0_0_12px_rgba(16,185,129,0.15)]"
        >
          <Sparkles className="size-3 text-emerald-400 shrink-0" />
          <span className="font-medium">Live AI</span>
        </Badge>
      );
    }
    return (
      <Badge
        variant="outline"
        className="border-amber-500/30 bg-amber-500/10 text-amber-400 text-[10px] px-2 py-0.5 gap-1 shadow-[0_0_12px_rgba(245,158,11,0.15)]"
      >
        <Cpu className="size-3 text-amber-400 shrink-0" />
        <span className="font-medium">Demo Mode</span>
      </Badge>
    );
  }

  const providerStatus: AIProviderStatus =
    health?.ai?.providerStatus ??
    (health?.ai?.mode === "ai" ? "live" : "demo");
  const isDbConnected = health?.database?.status === "connected";
  const lastError = health?.ai?.lastError;

  return (
    <div className="flex items-center gap-2">
      <Tooltip>
        <TooltipTrigger className="cursor-help inline-flex items-center">
          {loading ? (
            <Badge
              variant="outline"
              className="border-white/10 bg-white/[0.03] text-muted-foreground text-[11px] px-2.5 py-0.5 gap-1.5"
            >
              <div className="size-1.5 rounded-full bg-muted-foreground animate-pulse" />
              <span>Checking Engine...</span>
            </Badge>
          ) : providerStatus === "error" ? (
            <Badge
              variant="outline"
              className="border-rose-500/35 bg-rose-500/10 text-rose-300 text-[11px] px-2.5 py-0.5 gap-1.5 shadow-[0_0_12px_rgba(244,63,94,0.18)]"
            >
              <AlertTriangle className="size-3 text-rose-400 shrink-0" />
              <span className="font-medium">AI Error</span>
            </Badge>
          ) : providerStatus === "live" ? (
            <Badge
              variant="outline"
              className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[11px] px-2.5 py-0.5 gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.15)]"
            >
              <Sparkles className="size-3 text-emerald-400 shrink-0" />
              <span className="font-medium">
                Live AI ({health?.ai?.model ?? "Active"})
              </span>
            </Badge>
          ) : providerStatus === "unconfigured" ? (
            <Badge
              variant="outline"
              className="border-orange-500/30 bg-orange-500/10 text-orange-300 text-[11px] px-2.5 py-0.5 gap-1.5 shadow-[0_0_12px_rgba(249,115,22,0.15)]"
            >
              <KeyRound className="size-3 text-orange-400 shrink-0" />
              <span className="font-medium">AI Unconfigured · Demo</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="border-amber-500/30 bg-amber-500/10 text-amber-400 text-[11px] px-2.5 py-0.5 gap-1.5 shadow-[0_0_12px_rgba(245,158,11,0.15)]"
            >
              <Cpu className="size-3 text-amber-400 shrink-0" />
              <span className="font-medium">Demo Mode</span>
            </Badge>
          )}
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs text-xs space-y-2 p-3">
          <p className="font-semibold text-foreground">
            {providerStatus === "live"
              ? "Live AI Engine (OpenAI)"
              : providerStatus === "error"
                ? "OpenAI Provider Error"
                : providerStatus === "unconfigured"
                  ? "OpenAI Key Placeholder Detected"
                  : "Deterministic Demo Engine"}
          </p>
          <p className="text-muted-foreground leading-relaxed">
            {providerStatus === "live"
              ? `Connected to OpenAI model ${health?.ai?.model}. Sentiment classification, summaries, and insights run against the live API.`
              : providerStatus === "error"
                ? lastError?.message ||
                  "The most recent OpenAI request failed. SentimentIQ will never disguise a failed Live AI call as Demo Mode."
                : providerStatus === "unconfigured"
                  ? "OPENAI_API_KEY still uses a placeholder value. SentimentIQ runs deterministic Demo Mode until a valid server key is set."
                  : "No OpenAI API key is configured. SentimentIQ operates in deterministic Demo Mode; add OPENAI_API_KEY in .env.local for Live AI."}
          </p>
          <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>Database:</span>
            <span
              className={
                isDbConnected
                  ? "text-emerald-400 font-medium"
                  : "text-amber-400 font-medium"
              }
            >
              {isDbConnected ? "MongoDB Atlas Connected" : "Local / Offline State"}
            </span>
          </div>
          {providerStatus !== "live" && (
            <Link
              href="/settings"
              className="block text-[11px] text-indigo-400 hover:text-indigo-300 font-medium pt-0.5"
            >
              Open AI Configuration & Diagnostics →
            </Link>
          )}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
