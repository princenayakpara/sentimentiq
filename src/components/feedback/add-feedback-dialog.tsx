"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SOURCES, type FeedbackSource } from "@/types";
import { getErrorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { Plus, Loader2 } from "lucide-react";

interface AddFeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function AddFeedbackDialog({
  open,
  onOpenChange,
  onSuccess,
}: AddFeedbackDialogProps) {
  const [text, setText] = useState("");
  const [source, setSource] = useState<FeedbackSource>("support");
  const [rating, setRating] = useState<string>("none");
  const [submittedAt, setSubmittedAt] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      setSubmittedAt((prev) => prev || new Date().toISOString().slice(0, 10));
    });
    return () => cancelAnimationFrame(frameId);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || text.trim().length < 3) {
      toast.error("Feedback text must be at least 3 characters.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        text: text.trim(),
        source,
        rating: rating !== "none" ? Number(rating) : null,
        submittedAt: submittedAt ? new Date(submittedAt).toISOString() : undefined,
      };

      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to create feedback record.");
      }

      toast.success("Feedback record created successfully!");
      setText("");
      setRating("none");
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to save feedback."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-[#0B1022] border-white/10 text-foreground">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold flex items-center gap-2">
            <Plus className="size-4 text-indigo-400" />
            Add Customer Feedback
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Record customer feedback directly into the database. It will be queued for AI sentiment classification.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Feedback Text */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <Label htmlFor="fb-text">Customer Comment / Review</Label>
              <span className="text-[11px] font-mono text-muted-foreground">
                {text.length}/5000
              </span>
            </div>
            <Textarea
              id="fb-text"
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g. The dashboard analytics load quickly, but I experienced an issue when exporting to CSV..."
              maxLength={5000}
              className="text-xs bg-white/[0.03] border-white/10 text-foreground focus-visible:ring-indigo-500 resize-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Feedback Channel / Source */}
            <div className="space-y-1.5">
              <Label htmlFor="fb-source" className="text-xs">
                Feedback Channel
              </Label>
              <Select
                value={source}
                onValueChange={(val) => {
                  if (val) setSource(val as FeedbackSource);
                }}
              >
                <SelectTrigger
                  id="fb-source"
                  className="w-full text-xs bg-white/[0.03] border-white/10 text-foreground"
                >
                  <SelectValue placeholder="Channel" />
                </SelectTrigger>
                <SelectContent className="bg-[#0B1020] border-white/10 text-xs">
                  {SOURCES.map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">
                      {s.replace("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Rating */}
            <div className="space-y-1.5">
              <Label htmlFor="fb-rating" className="text-xs">
                Customer Rating
              </Label>
              <Select
                value={rating}
                onValueChange={(val) => {
                  if (val) setRating(val);
                }}
              >
                <SelectTrigger
                  id="fb-rating"
                  className="w-full text-xs bg-white/[0.03] border-white/10 text-foreground"
                >
                  <SelectValue placeholder="Rating" />
                </SelectTrigger>
                <SelectContent className="bg-[#0B1020] border-white/10 text-xs">
                  <SelectItem value="none">No rating</SelectItem>
                  <SelectItem value="5">5 - Excellent (★★★★★)</SelectItem>
                  <SelectItem value="4">4 - Good (★★★★☆)</SelectItem>
                  <SelectItem value="3">3 - Average (★★★☆☆)</SelectItem>
                  <SelectItem value="2">2 - Poor (★★☆☆☆)</SelectItem>
                  <SelectItem value="1">1 - Terrible (★☆☆☆☆)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Submission Date */}
          <div className="space-y-1.5">
            <Label htmlFor="fb-date" className="text-xs">
              Submission Date
            </Label>
            <Input
              id="fb-date"
              type="date"
              value={submittedAt}
              onChange={(e) => setSubmittedAt(e.target.value)}
              className="text-xs bg-white/[0.03] border-white/10 text-foreground"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.06]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={loading}
              className="border-white/10 bg-white/[0.03] text-xs text-foreground"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={loading}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs shadow-md shadow-indigo-600/20"
            >
              {loading && <Loader2 className="size-3.5 mr-1.5 animate-spin" />}
              Save Feedback
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
