import React from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Sparkles, CheckCircle, ArrowRight } from "lucide-react";
import type { ReportDTO } from "@/types";

interface QuickInsightsProps {
  reports?: ReportDTO[];
}

export function QuickInsights({ reports = [] }: QuickInsightsProps) {
  const latestReport = reports[0];

  return (
    <Card className="border-white/[0.08] bg-[#0E152E]/70 backdrop-blur-md shadow-lg shadow-black/10 flex flex-col">
      <CardHeader className="p-4 pb-3 border-b border-white/[0.04]">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="size-4 text-indigo-400" />
            Executive Insights Spotlight
          </CardTitle>
          <Link
            href="/insights"
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium inline-flex items-center gap-1 group"
          >
            <span>Insights hub</span>
            <ArrowRight className="size-3 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-1 flex flex-col justify-center min-h-[200px]">
        {!latestReport ? (
          <div className="flex flex-col items-center justify-center text-center p-6 text-muted-foreground space-y-2">
            <div className="size-10 rounded-full border border-white/10 bg-white/[0.02] flex items-center justify-center text-muted-foreground/50">
              <Sparkles className="size-5" />
            </div>
            <p className="text-xs font-medium text-foreground">No Business Reports Generated</p>
            <p className="text-[11px] max-w-[240px]">
              Generate evidence-based strategic reports from your customer feedback in the Insights module.
            </p>
            <div className="pt-2">
              <Link
                href="/insights"
                className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:underline"
              >
                <span>Generate first report</span>
                <ArrowRight className="size-3" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-foreground">
                {latestReport.title}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                {latestReport.type.toUpperCase()}
              </span>
            </div>

            <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
              {latestReport.summary}
            </p>

            {latestReport.recommendations && latestReport.recommendations.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/[0.04]">
                <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                  <CheckCircle className="size-3 text-emerald-400" />
                  Key Recommendation
                </span>
                <p className="text-xs text-muted-foreground bg-white/[0.02] p-2.5 rounded-lg border border-white/[0.06]">
                  {latestReport.recommendations[0]}
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
