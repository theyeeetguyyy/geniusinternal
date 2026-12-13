import type { Metadata } from "next";

import { ServiceDue } from "@/components/service/service-due";

export const metadata: Metadata = { title: "Service" };

export default function ServicePage() {
  return <ServiceDue />;
}
