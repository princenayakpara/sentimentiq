import React from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Hash, ArrowRight } from "lucide-react";
import type { TopicSummary } from "@/types";

interface TopicsBarProps {
  topics?: TopicSummary[];
}

export function TopicsBar({ topics = [] }: TopicsBarProps) {
  const topTopics = topics.slice(0, 6);
  const maxCount = Math.max(...topTopics.map((t) => t.count), 1);

  return (
    <Card className="border-white/[0.07] bg-[#0B1022]/80 backdrop-blur-md shadow-lg shadow-black/10 flex flex-col">
      <CardHeader className="p-4 pb-2 border-b border-white/[0.04]">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Hash className="size-4 text-indigo-400" />
            Top Recurring Topics
          </CardTitle>
          <Link
            href="/topics"
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium inline-flex items-center gap-1 group"
          >
            <span>All topics</span>
            <ArrowRight className="size-3 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-1 flex flex-col justify-center min-h-[220px]">
        {topTopics.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center p-6 text-muted-foreground space-y-2">
            <div className="size-10 rounded-full border border-white/10 bg-white/[0.02] flex items-center justify-center text-muted-foreground/50">
              <Hash className="size-5" />
            </div>
            <p className="text-xs font-medium text-foreground">No Topics Discovered</p>
            <p className="text-[11px] max-w-[220px]">
              AI topic clustering will automatically group key feedback themes here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {topTopics.map((item) => {
              const widthPct = Math.min(100, Math.round((item.count / maxCount) * 100));
              return (
                <div key={item.topic} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground capitalize truncate max-w-[180px]">
                      {item.topic}
                    </span>
                    <div className="flex items-center gap-2 text-[11px] font-mono">
                      <span className="text-muted-foreground">{item.count} mentions</span>
                      {item.negativeCount > 0 && (
                        <span className="text-rose-400">-{item.negativeCount}</span>
                      )}
                      {item.positiveCount > 0 && (
                        <span className="text-emerald-400">+{item.positiveCount}</span>
                      )}
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/[0.05] overflow-hidden flex">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-violet-600 rounded-full transition-all duration-500"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
