"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ModeBadge } from "./mode-badge";
import { NotificationsPopover } from "./notifications-popover";
import { LogoutButton } from "@/components/auth/logout-button";
import {
  Menu,
  Search,
  ChevronRight,
  UploadCloud,
} from "lucide-react";

interface TopbarProps {
  onOpenMobileNav: () => void;
  onOpenSearch: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/feedback": "Feedback Management",
  "/topics": "Topic Analysis",
  "/summary": "Executive Summaries",
  "/insights": "Business Insights",
  "/import": "CSV Import",
  "/reports": "Saved Reports",
  "/settings": "Settings",
};

export function Topbar({ onOpenMobileNav, onOpenSearch }: TopbarProps) {
  const pathname = usePathname();
  const currentTitle = ROUTE_TITLES[pathname] ?? "Workspace";

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-white/[0.07] bg-[#060913]/80 px-4 sm:px-6 backdrop-blur-xl">
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onOpenMobileNav}
          className="md:hidden text-muted-foreground hover:text-foreground"
          aria-label="Open navigation menu"
        >
          <Menu className="size-5" />
        </Button>

        {/* Breadcrumb Trail */}
        <nav
          aria-label="Breadcrumbs"
          className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
        >
          <Link
            href="/dashboard"
            className="hover:text-foreground transition-colors"
          >
            SentimentIQ
          </Link>
          <ChevronRight className="size-3 text-muted-foreground/40" />
          <span className="text-foreground font-semibold">{currentTitle}</span>
        </nav>

        {/* Mobile current title */}
        <span className="sm:hidden text-sm font-semibold text-foreground">
          {currentTitle}
        </span>
      </div>

      {/* Right: Search Trigger, Mode Badge, Notifications, Quick Actions */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Global Search Button */}
        <button
          onClick={onOpenSearch}
          className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-muted-foreground hover:border-white/20 hover:bg-white/[0.06] hover:text-foreground transition-all shadow-xs"
          aria-label="Search modules and feedback"
        >
          <Search className="size-3.5 text-muted-foreground" />
          <span className="hidden md:inline">Quick search...</span>
          <kbd className="hidden md:inline-flex h-4 items-center rounded border border-white/10 bg-white/[0.05] px-1 font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </button>

        {/* AI / Demo Mode Indicator */}
        <ModeBadge />

        {/* Notifications */}
        <NotificationsPopover />
        <LogoutButton />

        {/* Quick Link to Import */}
        <Link
          href="/import"
          className={cn(
            buttonVariants({ size: "xs" }),
            "hidden lg:inline-flex bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/20 font-medium text-xs h-7 px-2.5"
          )}
        >
          <UploadCloud className="size-3.5 mr-1" />
          Import CSV
        </Link>
      </div>
    </header>
  );
}
