"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Download,
  Loader2,
  Sparkles,
  RefreshCw,
  FileText,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { SourceBadge } from "@/components/shared/source-badge";
import { RatingStars } from "@/components/shared/rating-stars";
import { cn, getErrorMessage } from "@/lib/utils";
import type { CsvValidationResult } from "@/lib/services/import";

const SAMPLE_CSV = `text,source,rating,date
"The new dashboard analytics load in milliseconds and the insights are super actionable!",survey,5,2026-11-20
"Checkout failed twice during renewal with an ambiguous 500 error. Please fix.",support,1,2026-11-19
"Good interface overall, but we really need automated weekly email digest reports.",chat,3,2026-11-18
"Customer support resolved our API integration issue within 10 minutes. Stellar service!",email,5,2026-11-17
"The mobile responsive view breaks table headers on smaller screens.",app_store,2,2026-11-16
"Loving the sentiment trend charts. Makes our quarterly executive reviews effortless.",social,5,2026-11-15
"CSV export fails when feedback rows exceed 2,000 records. Need pagination.",support,2,2026-11-14
"Solid tool with intuitive UX. Would love Webhook support for real-time alerting.",other,4,2026-11-13`;

export function ImportView() {
  const [file, setFile] = useState<File | null>(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [rawCsv, setRawCsv] = useState("");
  const [validating, setValidating] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [validation, setValidation] = useState<CsvValidationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    skippedCount: number;
    batchId: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleDownloadSample() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "sample-customer-feedback.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleValidate(content: string) {
    try {
      setValidating(true);
      setError(null);
      setImportResult(null);

      const res = await fetch("/api/import/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: content }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to validate CSV data.");
      }

      setValidation(json.data as CsvValidationResult);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "An unexpected validation error occurred."));
      setValidation(null);
    } finally {
      setValidating(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      handleValidate(text);
    };
    reader.readAsText(selected);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped && dropped.name.endsWith(".csv")) {
      setFile(dropped);
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        handleValidate(text);
      };
      reader.readAsText(dropped);
    }
  }

  async function handleCommit() {
    if (!validation) return;
    const validRows = validation.rows.filter((r) => r.status === "valid");
    if (validRows.length === 0) return;

    try {
      setCommitting(true);
      setError(null);

      const res = await fetch("/api/import/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batchId: validation.batchId,
          records: validRows.map((r) => ({
            text: r.text,
            source: r.source,
            rating: r.rating,
            submittedAt: r.submittedAt,
            dedupeKey: r.dedupeKey,
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to commit import.");
      }

      setImportResult(json.data);
      setValidation(null);
      setFile(null);
      setRawCsv("");
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to complete import."));
    } finally {
      setCommitting(false);
    }
  }

  function resetAll() {
    setFile(null);
    setRawCsv("");
    setValidation(null);
    setImportResult(null);
    setError(null);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="CSV Feedback Import"
        description="Batch upload customer feedback from support tickets, NPS surveys, or app reviews. Validates schema, protects against duplicate records, and supports instant analysis."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadSample}
              className="h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
            >
              <Download className="size-3.5 mr-1.5" />
              Download Sample CSV
            </Button>
            <Link
              href="/feedback"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs",
              )}
            >
              View Ingested Feedback
              <ArrowRight className="size-3.5 ml-1.5" />
            </Link>
          </div>
        }
      />

      {/* Upload & Dropzone Card */}
      {!validation && !importResult && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className={cn(
                "relative rounded-xl border-2 border-dashed p-10 text-center transition-all bg-[#0B1022]/85 backdrop-blur-md",
                "border-slate-700 hover:border-indigo-500/70 hover:bg-[#0B1022]",
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 mb-4 shadow-inner">
                <UploadCloud className="size-7" />
              </div>

              <h3 className="text-sm font-semibold text-white mb-1">
                Upload your Customer Feedback CSV
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto mb-5 leading-relaxed">
                Drag and drop your file here, or click to browse. Max size 5MB. Duplicates are
                automatically detected and rejected.
              </p>

              <div className="flex items-center justify-center gap-3">
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs px-4 shadow-md shadow-indigo-600/20"
                >
                  <FileSpreadsheet className="size-3.5 mr-2" />
                  Select CSV File
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPasteMode(!pasteMode)}
                  className="h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
                >
                  <FileText className="size-3.5 mr-1.5" />
                  {pasteMode ? "Hide Paste Area" : "Paste CSV Text"}
                </Button>
              </div>

              {validating && (
                <div className="absolute inset-0 bg-[#0B1020]/90 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center gap-2">
                  <Loader2 className="size-8 animate-spin text-indigo-400" />
                  <span className="text-xs text-slate-300 font-medium">Validating CSV rows & checking duplicates...</span>
                </div>
              )}
            </div>

            {/* Paste Raw CSV Mode */}
            {pasteMode && (
              <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">Paste Raw CSV Text</span>
                  <button
                    type="button"
                    onClick={() => setRawCsv(SAMPLE_CSV)}
                    className="text-[11px] text-indigo-400 hover:underline"
                  >
                    Insert Sample
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={rawCsv}
                  onChange={(e) => setRawCsv(e.target.value)}
                  placeholder="text,source,rating,date&#10;Great product!,survey,5,2026-11-20"
                  className="w-full rounded-lg border border-white/[0.07] bg-slate-900/90 p-3 font-mono text-xs text-slate-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
                />
                <Button
                  disabled={!rawCsv.trim() || validating}
                  onClick={() => {
                    setFile(null);
                    handleValidate(rawCsv);
                  }}
                  className="h-8 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
                >
                  Validate Pasted CSV
                </Button>
              </div>
            )}

            {error && (
              <div className="p-3.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2.5">
                <AlertTriangle className="size-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Guide Card */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-5 space-y-4 backdrop-blur-md">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              CSV Schema Specifications
            </h4>
            <div className="space-y-3 text-xs text-slate-300">
              <div>
                <span className="text-slate-400 block text-[11px] font-medium mb-1">
                  Supported Column Headers:
                </span>
                <code className="block p-2 rounded bg-slate-900 border border-white/[0.07] font-mono text-indigo-300 text-[11px]">
                  text, source, rating, date
                </code>
              </div>
              <ul className="space-y-2 text-[11px] text-slate-400">
                <li className="flex items-start gap-1.5">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong className="text-slate-200">text:</strong> Required customer commentary (3–5,000 characters).</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong className="text-slate-200">source:</strong> support, email, survey, app_store, social, chat.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong className="text-slate-200">rating:</strong> Optional 1 to 5 numeric score.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong className="text-slate-200">date:</strong> Optional submission timestamp (ISO or YYYY-MM-DD).</span>
                </li>
              </ul>
              <div className="pt-3 border-t border-white/[0.07] text-[11px] text-slate-400 leading-relaxed">
                Deterministic SHA-256 fingerprinting ensures duplicate customer records are rejected, preserving data purity for analytics.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Validation Preview Stage */}
      {validation && (
        <div className="space-y-5 animate-in fade-in-0 duration-200">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 p-4 space-y-1">
              <span className="text-[11px] font-medium text-slate-400">Total Rows Detected</span>
              <p className="text-xl font-bold text-white">{validation.totalRows}</p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-1">
              <span className="text-[11px] font-medium text-emerald-400">Ready to Ingest</span>
              <p className="text-xl font-bold text-emerald-300">{validation.validCount}</p>
            </div>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-1">
              <span className="text-[11px] font-medium text-amber-400">Duplicates Detected</span>
              <p className="text-xl font-bold text-amber-300">{validation.duplicateCount}</p>
            </div>
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-1">
              <span className="text-[11px] font-medium text-rose-400">Invalid Rows</span>
              <p className="text-xl font-bold text-rose-300">{validation.invalidCount}</p>
            </div>
          </div>

          {/* Action Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1022]/90 p-4 rounded-xl border border-white/[0.07]">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Import Preview & Verification {file ? `(${file.name})` : "(Pasted CSV)"}
              </h3>
              <p className="text-xs text-slate-400">
                Review row validation statuses below. Duplicates and invalid entries will be skipped automatically.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={resetAll}
                className="h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
              >
                Cancel & Upload New
              </Button>
              <Button
                disabled={validation.validCount === 0 || committing}
                onClick={handleCommit}
                className="h-8 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow-md shadow-emerald-600/20"
              >
                {committing ? (
                  <>
                    <Loader2 className="size-3.5 mr-2 animate-spin" />
                    Committing Ingestion...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5 mr-2" />
                    Confirm & Ingest {validation.validCount} Records
                  </>
                )}
              </Button>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2.5">
              <AlertTriangle className="size-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Preview Table */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/90 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.07] bg-slate-900/80 text-slate-400">
                    <th className="py-2.5 px-3 font-semibold w-16">Row #</th>
                    <th className="py-2.5 px-3 font-semibold w-28">Status</th>
                    <th className="py-2.5 px-3 font-semibold w-28">Source</th>
                    <th className="py-2.5 px-3 font-semibold w-24">Rating</th>
                    <th className="py-2.5 px-3 font-semibold">Feedback Commentary</th>
                    <th className="py-2.5 px-3 font-semibold w-48">Validation Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {validation.rows.slice(0, 30).map((row) => (
                    <tr
                      key={row.rowNumber}
                      className={cn(
                        "hover:bg-slate-800/40 transition-colors",
                        row.status === "duplicate" && "bg-amber-500/[0.03]",
                        row.status === "invalid" && "bg-rose-500/[0.03]",
                      )}
                    >
                      <td className="py-2.5 px-3 font-mono text-slate-500">#{row.rowNumber}</td>
                      <td className="py-2.5 px-3">
                        {row.status === "valid" ? (
                          <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[10px] font-bold">
                            VALID
                          </Badge>
                        ) : row.status === "duplicate" ? (
                          <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40 text-[10px] font-bold">
                            DUPLICATE
                          </Badge>
                        ) : (
                          <Badge className="bg-rose-500/20 text-rose-300 border-rose-500/40 text-[10px] font-bold">
                            INVALID
                          </Badge>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <SourceBadge source={row.source} />
                      </td>
                      <td className="py-2.5 px-3">
                        {row.rating ? <RatingStars rating={row.rating} size="sm" /> : <span className="text-slate-500">-</span>}
                      </td>
                      <td className="py-2.5 px-3 text-slate-200 max-w-md truncate">
                        {row.text}
                      </td>
                      <td className="py-2.5 px-3 text-[11px]">
                        {row.error ? (
                          <span className={row.status === "duplicate" ? "text-amber-400" : "text-rose-400"}>
                            {row.error}
                          </span>
                        ) : (
                          <span className="text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="size-3" />
                            Ready to ingest
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {validation.rows.length > 30 && (
              <div className="p-2.5 text-center text-xs text-slate-500 border-t border-white/[0.07] bg-slate-900/40">
                Showing first 30 of {validation.rows.length} records.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Import Completion Card */}
      {importResult && (
        <div className="rounded-xl border border-emerald-500/30 bg-[#0B1022]/90 p-8 text-center space-y-4 shadow-xl backdrop-blur-md animate-in zoom-in-95 duration-200">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="size-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">Feedback Ingestion Completed</h3>
            <p className="text-xs text-slate-400">
              Successfully ingested {importResult.importedCount} new customer feedback records into MongoDB Atlas.
            </p>
          </div>

          <div className="inline-flex items-center gap-6 bg-slate-900/80 px-6 py-3 rounded-lg border border-white/[0.07] text-xs">
            <div>
              <span className="text-slate-400 block text-[10px]">Ingested Records</span>
              <strong className="text-emerald-400 text-sm">{importResult.importedCount}</strong>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <span className="text-slate-400 block text-[10px]">Skipped Duplicates</span>
              <strong className="text-amber-400 text-sm">{importResult.skippedCount}</strong>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <span className="text-slate-400 block text-[10px]">Batch Tag</span>
              <strong className="text-indigo-400 font-mono text-xs">{importResult.batchId}</strong>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-center gap-3">
            <Link
              href="/feedback"
              className={cn(
                buttonVariants({ size: "sm" }),
                "h-8 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-md shadow-indigo-600/20",
              )}
            >
              <Sparkles className="size-3.5 mr-1.5" />
              View & Analyze Ingested Feedback
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={resetAll}
              className="h-8 border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
            >
              <RefreshCw className="size-3.5 mr-1.5" />
              Import Another File
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
