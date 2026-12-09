import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";

interface EmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
    icon?: React.ComponentType<{ className?: string }>;
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center p-8 sm:p-12 rounded-xl border border-dashed border-white/10 bg-white/[0.01]",
        className
      )}
    >
      <div className="relative mb-4 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-indigo-500/10 blur-xl scale-150" />
        <div className="relative flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-[#0B1022] shadow-inner text-indigo-400">
          <Icon className="size-6" />
        </div>
      </div>
      <h3 className="font-heading text-base font-semibold text-foreground tracking-tight mb-1">
        {title}
      </h3>
      <p className="text-sm text-muted-foreground max-w-md mb-6 leading-relaxed">
        {description}
      </p>
      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {action &&
            (action.href ? (
              <Link
                href={action.href}
                className={cn(
                  buttonVariants({ variant: "default" }),
                  "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                )}
              >
                {action.icon && <action.icon className="size-4 mr-2" />}
                {action.label}
              </Link>
            ) : (
              <Button
                onClick={action.onClick}
                className="bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20"
              >
                {action.icon && <action.icon className="size-4 mr-2" />}
                {action.label}
              </Button>
            ))}
          {secondaryAction &&
            (secondaryAction.href ? (
              <Link
                href={secondaryAction.href}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-foreground"
                )}
              >
                {secondaryAction.label}
              </Link>
            ) : (
              <Button
                variant="outline"
                onClick={secondaryAction.onClick}
                className="border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-foreground"
              >
                {secondaryAction.label}
              </Button>
            ))}
        </div>
      )}
    </div>
  );
}
