import type { Metadata } from "next";

import { LeadDetail } from "@/components/leads/lead-detail";

export const metadata: Metadata = { title: "Lead" };

export default function LeadPage() {
  return <LeadDetail />;
}
