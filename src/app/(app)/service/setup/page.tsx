import type { Metadata } from "next";

import { ServiceSetup } from "@/components/service/service-setup";

export const metadata: Metadata = { title: "Service setup" };

export default function ServiceSetupPage() {
  return <ServiceSetup />;
}
