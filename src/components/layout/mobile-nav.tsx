"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { BrainCircuit, Database } from "lucide-react";
import { NAV_ITEMS } from "./sidebar";

interface MobileNavProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileNav({ open, onOpenChange }: MobileNavProps) {
  const pathname = usePathname();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-72 p-0 bg-[#060913] border-r border-white/[0.07] flex flex-col justify-between"
      >
        <div>
          {/* Brand Header */}
          <div className="flex h-14 items-center px-4 border-b border-white/[0.07]">
            <Link
              href="/dashboard"
              onClick={() => onOpenChange(false)}
              className="flex items-center gap-3"
            >
              <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-700 shadow-md shadow-indigo-500/25">
                <BrainCircuit className="size-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="font-heading text-sm font-bold text-white flex items-center gap-1.5">
                  SentimentIQ
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-semibold border border-indigo-500/30">
                    AI
                  </span>
                </span>
                <span className="text-[11px] text-muted-foreground font-normal">
                  Customer Intelligence
                </span>
              </div>
            </Link>
          </div>

          <SheetHeader className="sr-only">
            <SheetTitle>Navigation Menu</SheetTitle>
          </SheetHeader>

          {/* Links */}
          <nav className="p-3 space-y-1">
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">
              Core Platform
            </div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => onOpenChange(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-indigo-600/15 text-indigo-300 border border-indigo-500/30"
                      : "text-muted-foreground hover:bg-white/[0.05] hover:text-foreground border border-transparent"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      isActive ? "text-indigo-400" : "text-muted-foreground"
                    )}
                  />
                  <span>{item.title}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.07] bg-black/20">
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
                <Database className="size-3 text-emerald-400" />
                MongoDB Atlas
              </span>
              <span className="size-1.5 rounded-full bg-emerald-400" />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Production Workspace
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
