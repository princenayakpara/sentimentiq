import React from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface RatingStarsProps {
  rating: number | null | undefined;
  max?: number;
  size?: "sm" | "md";
  className?: string;
  showText?: boolean;
}

export function RatingStars({
  rating,
  max = 5,
  size = "md",
  className,
  showText = false,
}: RatingStarsProps) {
  if (typeof rating !== "number" || rating <= 0) {
    return (
      <span className={cn("text-xs text-muted-foreground/60 italic", className)}>
        No rating
      </span>
    );
  }

  const starSize = size === "sm" ? "size-3" : "size-3.5";

  return (
    <div className={cn("inline-flex items-center gap-1", className)}>
      <div className="inline-flex items-center gap-0.5">
        {Array.from({ length: max }).map((_, index) => {
          const filled = index < Math.round(rating);
          return (
            <Star
              key={index}
              className={cn(
                starSize,
                filled
                  ? "fill-amber-400 text-amber-400 drop-shadow-[0_0_4px_rgba(251,191,36,0.2)]"
                  : "text-muted-foreground/30"
              )}
            />
          );
        })}
      </div>
      {showText && (
        <span className="text-xs font-mono font-medium text-muted-foreground ml-1">
          {rating.toFixed(1)}
        </span>
      )}
    </div>
  );
}
