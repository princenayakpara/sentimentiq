"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => signOut({ redirectTo: "/login" })}
      aria-label="Sign out"
      className="h-7 gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-xs text-slate-300 hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-200 transition-colors"
    >
      <LogOut className="size-3.5" />
      <span className="hidden sm:inline">Sign out</span>
    </Button>
  );
}
