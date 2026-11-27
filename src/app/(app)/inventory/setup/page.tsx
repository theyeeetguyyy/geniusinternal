import type { Metadata } from "next";

import { InventorySetup } from "@/components/inventory/setup-view";

export const metadata: Metadata = { title: "Inventory setup" };

export default function InventorySetupPage() {
  return <InventorySetup />;
}
