"use client";

import React from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { PieChart as PieChartIcon } from "lucide-react";
import type { SentimentCounts } from "@/types";

interface SentimentChartProps {
  distribution?: SentimentCounts;
  total?: number;
}

const COLORS = {
  Positive: "#10b981", // emerald-500
  Negative: "#f43f5e", // rose-500
  Neutral: "#38bdf8",  // sky-400
};

export function SentimentChart({ distribution, total = 0 }: SentimentChartProps) {
  const data = [
    { name: "Positive", value: distribution?.positive ?? 0, color: COLORS.Positive },
    { name: "Negative", value: distribution?.negative ?? 0, color: COLORS.Negative },
    { name: "Neutral", value: distribution?.neutral ?? 0, color: COLORS.Neutral },
  ].filter((item) => item.value > 0);

  const hasData = data.length > 0;

  return (
    <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md shadow-lg shadow-black/10 flex flex-col">
      <CardHeader className="p-4 pb-2 border-b border-white/[0.04]">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <PieChartIcon className="size-4 text-indigo-400" />
            Sentiment Distribution
          </CardTitle>
          <span className="text-xs text-muted-foreground font-mono">
            {total} Analyzed
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-1 flex flex-col justify-center items-center min-h-[260px]">
        {!hasData ? (
          <div className="flex flex-col items-center justify-center text-center p-6 text-muted-foreground space-y-2">
            <div className="size-10 rounded-full border border-white/10 bg-white/[0.02] flex items-center justify-center text-muted-foreground/50">
              <PieChartIcon className="size-5" />
            </div>
            <p className="text-xs font-medium text-foreground">No Sentiment Data Yet</p>
            <p className="text-[11px] max-w-[200px]">
              Upload feedback or run analysis to view sentiment distribution.
            </p>
          </div>
        ) : (
          <div className="w-full h-[220px] flex flex-col">
            <ResponsiveContainer width="100%" height={170}>
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={4}
                  dataKey="value"
                  stroke="#0E152E"
                  strokeWidth={2}
                >
                  {data.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0];
                      const val = Number(item.value);
                      const pct = total > 0 ? Math.round((val / total) * 100) : 0;
                      return (
                        <div className="rounded-lg border border-white/10 bg-[#090D1C] p-2 text-xs shadow-xl backdrop-blur-md">
                          <p className="font-semibold text-foreground">{item.name}</p>
                          <p className="text-muted-foreground font-mono">
                            {val.toLocaleString()} ({pct}%)
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Legend */}
            <div className="flex items-center justify-center gap-4 text-xs pt-2">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="size-2 rounded-full bg-emerald-500" />
                Positive ({distribution?.positive ?? 0})
              </span>
              <span className="flex items-center gap-1.5 text-rose-400">
                <span className="size-2 rounded-full bg-rose-500" />
                Negative ({distribution?.negative ?? 0})
              </span>
              <span className="flex items-center gap-1.5 text-sky-400">
                <span className="size-2 rounded-full bg-sky-400" />
                Neutral ({distribution?.neutral ?? 0})
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
