import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Sentiment } from "@/types";
import { Smile, Frown, Meh, Clock } from "lucide-react";

interface SentimentBadgeProps {
  sentiment?: Sentiment | null;
  confidence?: number | null;
  showIcon?: boolean;
  showConfidence?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function SentimentBadge({
  sentiment,
  confidence,
  showIcon = true,
  showConfidence = false,
  size = "md",
  className,
}: SentimentBadgeProps) {
  if (!sentiment) {
    return (
      <Badge
        variant="outline"
        className={cn(
          "border-white/10 bg-white/[0.03] text-muted-foreground font-medium inline-flex items-center gap-1.5",
          size === "sm" ? "text-[11px] px-2 py-0.5" : "text-xs px-2.5 py-1",
          className
        )}
      >
        <Clock className="size-3 text-muted-foreground/70" />
        <span>Pending</span>
      </Badge>
    );
  }

  const config = {
    positive: {
      label: "Positive",
      icon: Smile,
      bg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 shadow-xs shadow-emerald-500/5",
      dot: "bg-emerald-400",
    },
    negative: {
      label: "Negative",
      icon: Frown,
      bg: "bg-rose-500/10 text-rose-400 border-rose-500/20 shadow-xs shadow-rose-500/5",
      dot: "bg-rose-400",
    },
    neutral: {
      label: "Neutral",
      icon: Meh,
      bg: "bg-sky-500/10 text-sky-400 border-sky-500/20 shadow-xs shadow-sky-500/5",
      dot: "bg-sky-400",
    },
  }[sentiment];

  const Icon = config.icon;

  return (
    <Badge
      variant="outline"
      className={cn(
        "font-medium border inline-flex items-center gap-1.5 capitalize transition-colors",
        config.bg,
        size === "sm" ? "text-[11px] px-2 py-0.5" : "text-xs px-2.5 py-1",
        className
      )}
    >
      {showIcon && <Icon className="size-3 shrink-0" />}
      <span>{config.label}</span>
      {showConfidence && typeof confidence === "number" && (
        <span className="ml-1 opacity-75 font-mono text-[10px]">
          {Math.round(confidence * 100)}%
        </span>
      )}
    </Badge>
  );
}
