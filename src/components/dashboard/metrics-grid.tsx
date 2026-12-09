import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  MessageSquare,
  CheckCircle2,
  Smile,
  Frown,
  Meh,
  Sparkles,
} from "lucide-react";
import type { DashboardStats } from "@/types";

interface MetricsGridProps {
  stats?: DashboardStats;
  loading?: boolean;
}

export function MetricsGrid({ stats, loading }: MetricsGridProps) {
  const total = stats?.total ?? 0;
  const analyzed = stats?.analyzed ?? 0;
  const coverage = total > 0 ? Math.round((analyzed / total) * 100) : 0;
  const positive = stats?.positive ?? 0;
  const negative = stats?.negative ?? 0;
  const neutral = stats?.neutral ?? 0;
  const positiveRate = stats?.positiveRate ? Math.round(stats.positiveRate * 100) : 0;
  const negativeRate = stats?.negativeRate ? Math.round(stats.negativeRate * 100) : 0;
  const neutralRate = stats?.neutralRate ? Math.round(stats.neutralRate * 100) : 0;

  const cards = [
    {
      title: "Total Feedback",
      value: total.toLocaleString(),
      subtext: stats?.pending ? `${stats.pending} pending analysis` : "All feedback ingested",
      icon: MessageSquare,
      accent: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
    },
    {
      title: "Analyzed Volume",
      value: `${coverage}%`,
      subtext: `${analyzed.toLocaleString()} of ${total.toLocaleString()} processed`,
      icon: CheckCircle2,
      accent: "text-sky-400 bg-sky-500/10 border-sky-500/20",
    },
    {
      title: "Positive Sentiment",
      value: `${positiveRate}%`,
      subtext: `${positive.toLocaleString()} positive responses`,
      icon: Smile,
      accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      title: "Negative Sentiment",
      value: `${negativeRate}%`,
      subtext: `${negative.toLocaleString()} issues & complaints`,
      icon: Frown,
      accent: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    },
    {
      title: "Neutral Sentiment",
      value: `${neutralRate}%`,
      subtext: `${neutral.toLocaleString()} neutral statements`,
      icon: Meh,
      accent: "text-slate-400 bg-slate-500/10 border-slate-500/20",
    },
    {
      title: "Avg. Customer Rating",
      value: stats?.avgRating ? `${stats.avgRating.toFixed(1)} / 5.0` : "N/A",
      subtext: stats?.ratedCount ? `Based on ${stats.ratedCount} ratings` : "No ratings submitted yet",
      icon: Sparkles,
      accent: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card
            key={card.title}
            className="relative overflow-hidden border-white/[0.07] bg-[#0B1022]/85 hover:border-white/[0.15] transition-all duration-200 group"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
            <CardContent className="p-4 flex flex-col justify-between h-full space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  {card.title}
                </span>
                <div
                  className={`size-7 rounded-lg border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${card.accent}`}
                >
                  <Icon className="size-3.5" />
                </div>
              </div>

              <div>
                <div className="text-2xl font-bold tracking-tight text-white font-heading tabular">
                  {loading ? (
                    <div className="h-7 w-16 bg-white/10 rounded animate-pulse" />
                  ) : (
                    card.value
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 truncate">
                  {loading ? (
                    <span className="inline-block h-3 w-24 bg-white/5 rounded animate-pulse" />
                  ) : (
                    card.subtext
                  )}
                </p>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
