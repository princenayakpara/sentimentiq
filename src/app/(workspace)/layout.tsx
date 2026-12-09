import React from "react";
import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";

async function AuthorizedWorkspace({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const session = await auth();
  const role = session?.user?.role;
  if (role !== "admin" && role !== "user") redirect("/login");
  return <AppShell>{children}</AppShell>;
}

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-background" aria-busy="true" />}>
      <AuthorizedWorkspace>{children}</AuthorizedWorkspace>
    </Suspense>
  );
}
