import type { Metadata } from "next";

import { InventorySetup } from "@/components/inventory/setup-view";

export const metadata: Metadata = { title: "Categories and locations" };

export default function InventorySetupPage() {
  return <InventorySetup />;
}
