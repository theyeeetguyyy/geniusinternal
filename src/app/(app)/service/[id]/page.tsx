import type { Metadata } from "next";

import { ServiceSiteDetail } from "@/components/service/site-detail";

export const metadata: Metadata = { title: "Service plant" };

export default function ServiceSitePage() {
  return <ServiceSiteDetail />;
}
