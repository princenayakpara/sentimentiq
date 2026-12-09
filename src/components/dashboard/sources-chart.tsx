"use client";

import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Layers } from "lucide-react";
import { SOURCE_META } from "@/lib/constants";
import type { SourceSummary } from "@/types";

interface SourcesChartProps {
  sources?: SourceSummary[];
}

interface SourceChartRow {
  source: string;
  label: string;
  count: number;
  positive: number;
  neutral: number;
  negative: number;
  unanalyzed: number;
}

export function SourcesChart({ sources }: SourcesChartProps) {
  const chartData: SourceChartRow[] = (sources ?? [])
    .filter((item) => item.count > 0)
    .map((item) => {
      const analyzedTotal = item.positive + item.negative + item.neutral;
      return {
        source: item.source,
        label: SOURCE_META[item.source]?.label ?? item.source,
        count: item.count,
        positive: item.positive,
        neutral: item.neutral,
        negative: item.negative,
        unanalyzed: Math.max(0, item.count - analyzedTotal),
      };
    });

  const hasData = chartData.length > 0;
  const totalFeedback = chartData.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card className="border-white/[0.07] bg-[#0B1022]/80 backdrop-blur-md shadow-lg shadow-black/10 flex flex-col">
      <CardHeader className="p-4 pb-2 border-b border-white/[0.04]">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Layers className="size-4 text-indigo-400" />
            Source / Channel Breakdown
          </CardTitle>
          <span className="text-xs text-muted-foreground font-mono">
            {hasData
              ? `${chartData.length} channels · ${totalFeedback} items`
              : "Channels"}
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-1 flex flex-col justify-between min-h-[260px]">
        {!hasData ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center p-6 text-muted-foreground space-y-2">
            <div className="size-10 rounded-full border border-white/10 bg-white/[0.02] flex items-center justify-center text-muted-foreground/50">
              <Layers className="size-5" />
            </div>
            <p className="text-xs font-medium text-foreground">
              No Channel Data Recorded
            </p>
            <p className="text-[11px] max-w-[260px]">
              Feedback volume by channel (Support, Email, Survey, App Store, Social) will appear here for the selected date range.
            </p>
          </div>
        ) : (
          <div className="space-y-3 w-full">
            <div className="w-full h-[190px]">
              <ResponsiveContainer width="100%" height={190}>
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="rgba(255,255,255,0.05)"
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    stroke="rgba(255,255,255,0.1)"
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={96}
                    tick={{ fill: "#cbd5e1", fontSize: 11 }}
                    stroke="rgba(255,255,255,0.1)"
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.03)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0]?.payload as SourceChartRow | undefined;
                      if (!row) return null;
                      return (
                        <div className="rounded-lg border border-white/10 bg-[#090D1C] p-3 text-xs shadow-xl backdrop-blur-md space-y-1.5 min-w-[165px]">
                          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-1">
                            <span className="font-semibold text-foreground">{row.label}</span>
                            <span className="font-mono text-indigo-300">{row.count} total</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 font-mono text-[11px]">
                            <span className="text-emerald-400">Positive</span>
                            <span className="text-foreground">{row.positive}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 font-mono text-[11px]">
                            <span className="text-sky-400">Neutral</span>
                            <span className="text-foreground">{row.neutral}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 font-mono text-[11px]">
                            <span className="text-rose-400">Negative</span>
                            <span className="text-foreground">{row.negative}</span>
                          </div>
                          {row.unanalyzed > 0 && (
                            <div className="flex items-center justify-between gap-4 font-mono text-[11px]">
                              <span className="text-slate-400">Pending/Other</span>
                              <span className="text-foreground">{row.unanalyzed}</span>
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="positive"
                    stackId="sentiment"
                    fill="#10b981"
                    name="Positive"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="neutral"
                    stackId="sentiment"
                    fill="#38bdf8"
                    name="Neutral"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="negative"
                    stackId="sentiment"
                    fill="#f43f5e"
                    name="Negative"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="unanalyzed"
                    stackId="sentiment"
                    fill="#475569"
                    name="Unanalyzed"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-[11px] text-muted-foreground">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  Positive
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-sky-400" />
                  Neutral
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-rose-500" />
                  Negative
                </span>
              </div>
              <div className="flex flex-wrap gap-2 font-mono">
                {chartData.slice(0, 3).map((item) => (
                  <span key={item.source} className="text-foreground/80">
                    {item.label}: {item.count}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
