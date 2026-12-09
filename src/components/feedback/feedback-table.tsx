"use client";

import React from "react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { SentimentBadge } from "@/components/shared/sentiment-badge";
import { SourceBadge } from "@/components/shared/source-badge";
import { RatingStars } from "@/components/shared/rating-stars";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { formatRelativeTime, formatDate } from "@/lib/format";
import type { FeedbackDTO } from "@/types";
import {
  MoreHorizontal,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface FeedbackTableProps {
  items: FeedbackDTO[];
  loading: boolean;
  selectedIds: string[];
  onSelectRow: (id: string, selected: boolean) => void;
  onSelectAll: (selected: boolean) => void;
  onViewDetail: (item: FeedbackDTO) => void;
  onEdit: (item: FeedbackDTO) => void;
  onDelete: (id: string) => void;
}

export function FeedbackTable({
  items,
  loading,
  selectedIds,
  onSelectRow,
  onSelectAll,
  onViewDetail,
  onEdit,
  onDelete,
}: FeedbackTableProps) {
  const allSelected =
    items.length > 0 && items.every((item) => selectedIds.includes(item.id));

  const renderStatusBadge = (status: FeedbackDTO["analysisStatus"]) => {
    switch (status) {
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
            <CheckCircle2 className="size-3" />
            Analyzed
          </span>
        );
      case "pending":
      case "processing":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400">
            <Clock className="size-3 animate-spin" />
            Pending
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-400">
            <AlertCircle className="size-3" />
            Failed
          </span>
        );
    }
  };

  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0B1022]/80 backdrop-blur-md shadow-xl overflow-hidden">
      <Table>
        <TableHeader className="bg-white/[0.02] border-b border-white/[0.06]">
          <TableRow className="border-white/[0.06] hover:bg-transparent">
            <TableHead className="w-10 px-4">
              <Checkbox
                checked={allSelected}
                onCheckedChange={(checked) => onSelectAll(Boolean(checked))}
                aria-label="Select all on page"
              />
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground w-2/5">
              Customer Feedback
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground">
              Sentiment
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground">
              Channel
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground">
              Rating
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground">
              Status
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground">
              Submitted
            </TableHead>
            <TableHead className="w-12 text-right pr-4">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody className="divide-y divide-white/[0.04]">
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={i} className="border-white/[0.04]">
                <TableCell className="px-4 py-3.5">
                  <div className="size-4 bg-white/5 rounded animate-pulse" />
                </TableCell>
                <TableCell className="py-3.5">
                  <div className="h-4 w-3/4 bg-white/5 rounded animate-pulse mb-1" />
                  <div className="h-3 w-1/3 bg-white/5 rounded animate-pulse" />
                </TableCell>
                <TableCell className="py-3.5">
                  <div className="h-5 w-16 bg-white/5 rounded animate-pulse" />
                </TableCell>
                <TableCell className="py-3.5">
                  <div className="h-5 w-16 bg-white/5 rounded animate-pulse" />
                </TableCell>
                <TableCell className="py-3.5">
                  <div className="h-4 w-20 bg-white/5 rounded animate-pulse" />
                </TableCell>
                <TableCell className="py-3.5">
                  <div className="h-4 w-16 bg-white/5 rounded animate-pulse" />
                </TableCell>
                <TableCell className="py-3.5">
                  <div className="h-4 w-20 bg-white/5 rounded animate-pulse" />
                </TableCell>
                <TableCell className="py-3.5 pr-4 text-right">
                  <div className="size-6 bg-white/5 rounded animate-pulse ml-auto" />
                </TableCell>
              </TableRow>
            ))
          ) : items.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={8}
                className="py-12 text-center text-xs text-muted-foreground"
              >
                No feedback items found matching your current filter criteria.
              </TableCell>
            </TableRow>
          ) : (
            items.map((item) => {
              const isSelected = selectedIds.includes(item.id);

              return (
                <TableRow
                  key={item.id}
                  className={`border-white/[0.04] transition-colors group cursor-pointer ${
                    isSelected ? "bg-indigo-600/10" : "hover:bg-white/[0.02]"
                  }`}
                  onClick={() => onViewDetail(item)}
                >
                  {/* Select Checkbox */}
                  <TableCell
                    className="w-10 px-4 py-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={(checked) =>
                        onSelectRow(item.id, Boolean(checked))
                      }
                      aria-label={`Select feedback ${item.id}`}
                    />
                  </TableCell>

                  {/* Feedback Text & Topics Snippet */}
                  <TableCell className="py-3 font-normal">
                    <div className="space-y-1">
                      <p className="text-xs text-foreground/90 line-clamp-2 leading-relaxed">
                        &ldquo;{item.text}&rdquo;
                      </p>
                      {item.topics && item.topics.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {item.topics.slice(0, 3).map((topic) => (
                            <span
                              key={topic}
                              className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/[0.04] text-muted-foreground border border-white/[0.06]"
                            >
                              #{topic}
                            </span>
                          ))}
                          {item.isSeed && (
                            <span className="text-[9px] font-mono uppercase text-muted-foreground/60 px-1 rounded border border-white/5">
                              Sample
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </TableCell>

                  {/* Sentiment */}
                  <TableCell className="py-3 whitespace-nowrap">
                    <SentimentBadge
                      sentiment={item.sentiment}
                      confidence={item.confidence}
                      size="sm"
                      showConfidence
                    />
                  </TableCell>

                  {/* Channel / Source */}
                  <TableCell className="py-3 whitespace-nowrap">
                    <SourceBadge source={item.source} size="sm" />
                  </TableCell>

                  {/* Rating */}
                  <TableCell className="py-3 whitespace-nowrap">
                    <RatingStars rating={item.rating} size="sm" />
                  </TableCell>

                  {/* Status */}
                  <TableCell className="py-3 whitespace-nowrap">
                    {renderStatusBadge(item.analysisStatus)}
                  </TableCell>

                  {/* Submitted Date */}
                  <TableCell className="py-3 whitespace-nowrap text-xs text-muted-foreground font-mono">
                    <Tooltip>
                      <TooltipTrigger className="cursor-default">
                        {formatRelativeTime(item.submittedAt)}
                      </TooltipTrigger>
                      <TooltipContent side="top" className="text-xs">
                        {formatDate(item.submittedAt)}
                      </TooltipContent>
                    </Tooltip>
                  </TableCell>

                  {/* Actions Dropdown */}
                  <TableCell
                    className="py-3 pr-4 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/[0.05] hover:text-foreground transition-colors"
                        aria-label="Open feedback actions"
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="w-40 bg-[#0B1022] border-white/10 text-xs"
                      >
                        <DropdownMenuItem
                          onClick={() => onViewDetail(item)}
                          className="cursor-pointer"
                        >
                          <Eye className="size-3.5 mr-2 text-indigo-400" />
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => onEdit(item)}
                          className="cursor-pointer"
                        >
                          <Edit2 className="size-3.5 mr-2 text-sky-400" />
                          Edit Record
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-white/10" />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => onDelete(item.id)}
                          className="cursor-pointer text-rose-400 focus:text-rose-300"
                        >
                          <Trash2 className="size-3.5 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
