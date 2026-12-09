"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  LayoutDashboard,
  MessageSquareText,
  Hash,
  Sparkles,
  TrendingUp,
  UploadCloud,
  BookOpen,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Database,
  BrainCircuit,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Feedback",
    href: "/feedback",
    icon: MessageSquareText,
  },
  {
    title: "Topics",
    href: "/topics",
    icon: Hash,
  },
  {
    title: "Summaries",
    href: "/summary",
    icon: Sparkles,
  },
  {
    title: "Business Insights",
    href: "/insights",
    icon: TrendingUp,
  },
  {
    title: "Import CSV",
    href: "/import",
    icon: UploadCloud,
  },
  {
    title: "Saved Reports",
    href: "/reports",
    icon: BookOpen,
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Sliders,
  },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  className?: string;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  className,
}: SidebarProps) {
  const pathname = usePathname();
  const groups = [
    { label: "Overview", items: NAV_ITEMS.slice(0, 2) },
    { label: "AI Intelligence", items: NAV_ITEMS.slice(2, 5) },
    { label: "Workspace", items: NAV_ITEMS.slice(5) },
  ];

  return (
    <aside
      className={cn(
        "no-print relative flex flex-col border-r border-white/[0.07] bg-[#060913] transition-all duration-300 ease-in-out select-none",
        collapsed ? "w-16" : "w-64",
        className
      )}
    >
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between px-3.5 border-b border-white/[0.07]">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 overflow-hidden group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg p-1"
        >
          <div className="relative flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-700 shadow-md shadow-indigo-500/25 ring-1 ring-white/20">
            <BrainCircuit className="size-4 text-white" />
          </div>
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <span className="font-heading text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
                SentimentIQ
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 font-semibold border border-indigo-500/25">
                  AI
                </span>
              </span>
              <span className="text-[10px] text-slate-400 truncate font-normal">
                Feedback Intelligence
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-5 p-3 overflow-y-auto scrollbar-thin">
        {groups.map((group) => (
          <div key={group.label} className="space-y-1">
            <div
              className={cn(
                "px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500",
                collapsed && "sr-only"
              )}
            >
              {group.label}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));

              const linkContent = (
                <Link
                  href={item.href}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all",
                    isActive
                      ? "bg-gradient-to-r from-indigo-500/15 to-violet-500/5 text-white border border-indigo-500/25 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
                      : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 border border-transparent",
                    collapsed && "justify-center px-2"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors",
                      isActive
                        ? "text-indigo-400 drop-shadow-[0_0_6px_rgba(99,102,241,0.5)]"
                        : "text-slate-500 group-hover:text-slate-200"
                    )}
                  />
                  {!collapsed && (
                    <span className="truncate flex-1">{item.title}</span>
                  )}
                  {!collapsed && item.badge && (
                    <span className="ml-auto text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300">
                      {item.badge}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-4 bg-indigo-400 rounded-r shadow-[0_0_8px_rgba(99,102,241,0.9)]" />
                  )}
                </Link>
              );

              if (collapsed) {
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger>{linkContent}</TooltipTrigger>
                    <TooltipContent side="right" sideOffset={12}>
                      {item.title}
                    </TooltipContent>
                  </Tooltip>
                );
              }

              return <div key={item.href}>{linkContent}</div>;
            })}
          </div>
        ))}
      </nav>

      {/* Collapse Toggle & Workspace Footer */}
      <div className="p-3 border-t border-white/[0.07] space-y-2 bg-black/20">
        {!collapsed && (
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground flex items-center gap-1.5">
                <Database className="size-3 text-emerald-400" />
                MongoDB Atlas
              </span>
              <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
            </div>
            <p className="text-[10px] text-muted-foreground leading-tight">
              Customer Feedback DB
            </p>
          </div>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleCollapse}
          className={cn(
            "w-full text-muted-foreground hover:text-foreground text-xs hover:bg-white/[0.05] h-8",
            collapsed ? "px-0 justify-center" : "justify-between px-2"
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {!collapsed && <span>Collapse Sidebar</span>}
          {collapsed ? (
            <ChevronRight className="size-4" />
          ) : (
            <ChevronLeft className="size-4" />
          )}
        </Button>
      </div>
    </aside>
  );
}
