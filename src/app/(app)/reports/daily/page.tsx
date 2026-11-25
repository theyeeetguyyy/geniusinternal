import type { Metadata } from "next";

import { DailyReports } from "@/components/reports/daily-reports";

export const metadata: Metadata = { title: "Daily reports" };

export default function DailyReportsPage() {
  return <DailyReports />;
}
