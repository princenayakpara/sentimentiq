"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2, RotateCcw, X, Loader2, Sparkles } from "lucide-react";

interface BulkActionBarProps {
  selectedCount: number;
  batchLimit: number;
  onClearSelection: () => void;
  onAnalyzeSelected: () => Promise<void>;
  onDeleteSelected: () => Promise<void>;
  onResetSelected: () => Promise<void>;
}

export function BulkActionBar({
  selectedCount,
  batchLimit,
  onClearSelection,
  onAnalyzeSelected,
  onDeleteSelected,
  onResetSelected,
}: BulkActionBarProps) {
  const [activeAction, setActiveAction] = useState<
    "analyze" | "reset" | "delete" | null
  >(null);

  if (selectedCount === 0) return null;

  const isBusy = activeAction !== null;

  const handleAnalyze = async () => {
    if (isBusy) return;
    setActiveAction("analyze");
    try {
      await onAnalyzeSelected();
    } finally {
      setActiveAction(null);
    }
  };

  const handleDelete = async () => {
    if (isBusy) return;
    if (
      !window.confirm(
        `Are you sure you want to delete ${selectedCount} selected feedback item(s)?`,
      )
    ) {
      return;
    }
    setActiveAction("delete");
    try {
      await onDeleteSelected();
    } finally {
      setActiveAction(null);
    }
  };

  const handleReset = async () => {
    if (isBusy) return;
    setActiveAction("reset");
    try {
      await onResetSelected();
    } finally {
      setActiveAction(null);
    }
  };

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center gap-2 sm:gap-3 px-4 py-2.5 rounded-2xl sm:rounded-full border border-indigo-500/30 bg-[#0E152E]/95 backdrop-blur-xl shadow-2xl shadow-black/40 text-xs max-w-[95vw]">
      <span className="font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono whitespace-nowrap">
        {selectedCount} selected
        {selectedCount > batchLimit ? ` (batch cap: ${batchLimit})` : ""}
      </span>

      <div className="h-4 w-px bg-white/10 hidden sm:block" />

      <Button
        size="xs"
        onClick={handleAnalyze}
        disabled={isBusy}
        className="h-7 bg-indigo-600 hover:bg-indigo-500 text-white text-xs shadow-sm shadow-indigo-600/20"
      >
        {activeAction === "analyze" ? (
          <Loader2 className="size-3 mr-1 animate-spin" />
        ) : (
          <Sparkles className="size-3 mr-1" />
        )}
        {activeAction === "analyze" ? "Analyzing..." : "Analyze Selected"}
      </Button>

      <Button
        variant="ghost"
        size="xs"
        onClick={handleReset}
        disabled={isBusy}
        className="text-xs text-muted-foreground hover:text-foreground h-7"
      >
        {activeAction === "reset" ? (
          <Loader2 className="size-3 mr-1 animate-spin" />
        ) : (
          <RotateCcw className="size-3 mr-1" />
        )}
        Reset Status
      </Button>

      <Button
        variant="destructive"
        size="xs"
        onClick={handleDelete}
        disabled={isBusy}
        className="text-xs h-7"
      >
        {activeAction === "delete" ? (
          <Loader2 className="size-3 mr-1 animate-spin" />
        ) : (
          <Trash2 className="size-3 mr-1" />
        )}
        Delete Selected
      </Button>

      <button
        type="button"
        onClick={onClearSelection}
        disabled={isBusy}
        className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors ml-1 disabled:opacity-50"
        aria-label="Clear selection"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
