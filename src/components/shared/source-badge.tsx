import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { FeedbackSource } from "@/types";
import {
  LifeBuoy,
  Mail,
  ClipboardList,
  Smartphone,
  Share2,
  MessageCircle,
  HelpCircle,
} from "lucide-react";

interface SourceBadgeProps {
  source: FeedbackSource;
  size?: "sm" | "md";
  className?: string;
  showIcon?: boolean;
}

const SOURCE_CONFIG: Record<
  FeedbackSource,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  support: { label: "Support", icon: LifeBuoy },
  email: { label: "Email", icon: Mail },
  survey: { label: "Survey", icon: ClipboardList },
  app_store: { label: "App Store", icon: Smartphone },
  social: { label: "Social", icon: Share2 },
  chat: { label: "Chat", icon: MessageCircle },
  other: { label: "Other", icon: HelpCircle },
};

export function SourceBadge({
  source,
  size = "md",
  className,
  showIcon = true,
}: SourceBadgeProps) {
  const config = SOURCE_CONFIG[source] ?? { label: source, icon: HelpCircle };
  const Icon = config.icon;

  return (
    <Badge
      variant="outline"
      className={cn(
        "border-white/10 bg-white/[0.04] text-foreground/90 font-medium inline-flex items-center gap-1.5",
        size === "sm" ? "text-[11px] px-2 py-0.5" : "text-xs px-2.5 py-1",
        className
      )}
    >
      {showIcon && <Icon className="size-3 text-muted-foreground shrink-0" />}
      <span>{config.label}</span>
    </Badge>
  );
}
