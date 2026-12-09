"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  return (
    <Button variant="ghost" size="icon-sm" onClick={() => signOut({ redirectTo: "/login" })} aria-label="Sign out">
      <LogOut className="size-4" />
    </Button>
  );
}
