"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SOURCES, type FeedbackSource, type FeedbackDTO } from "@/types";
import { getErrorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { Edit2, Loader2 } from "lucide-react";

interface EditFeedbackDialogProps {
  feedback: FeedbackDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (updated: FeedbackDTO) => void;
}

export function EditFeedbackDialog({
  feedback,
  open,
  onOpenChange,
  onSuccess,
}: EditFeedbackDialogProps) {
  const [text, setText] = useState(feedback?.text ?? "");
  const [source, setSource] = useState<FeedbackSource>(feedback?.source ?? "support");
  const [rating, setRating] = useState<string>(
    feedback?.rating ? String(feedback.rating) : "none"
  );
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedback) return;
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
      };

      const res = await fetch(`/api/feedback/${feedback.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to update feedback record.");
      }

      toast.success("Feedback record updated!");
      onOpenChange(false);
      onSuccess(json.data);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to update feedback."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-[#0E152E] border-white/10 text-foreground">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold flex items-center gap-2">
            <Edit2 className="size-4 text-indigo-400" />
            Edit Feedback Record
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Update customer comment, source channel, or rating.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Feedback Text */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <Label htmlFor="edit-text">Customer Comment</Label>
              <span className="text-[11px] font-mono text-muted-foreground">
                {text.length}/5000
              </span>
            </div>
            <Textarea
              id="edit-text"
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={5000}
              className="text-xs bg-white/[0.03] border-white/10 text-foreground focus-visible:ring-indigo-500 resize-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Source */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-source" className="text-xs">
                Channel
              </Label>
              <Select
                value={source}
                onValueChange={(val) => {
                  if (val) setSource(val as FeedbackSource);
                }}
              >
                <SelectTrigger
                  id="edit-source"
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
              <Label htmlFor="edit-rating" className="text-xs">
                Rating
              </Label>
              <Select
                value={rating}
                onValueChange={(val) => {
                  if (val) setRating(val);
                }}
              >
                <SelectTrigger
                  id="edit-rating"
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
              Save Changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
