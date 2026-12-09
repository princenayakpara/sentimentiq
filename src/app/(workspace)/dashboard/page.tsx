import React from "react";
import { DashboardView } from "@/components/dashboard/dashboard-view";

export const metadata = {
  title: "Dashboard",
  description: "Real-time AI customer feedback analysis and sentiment dashboard.",
};

export default function DashboardPage() {
  return <DashboardView />;
}
