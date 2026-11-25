import type { Metadata } from "next";

import { SuppliersView } from "@/components/inventory/suppliers-view";

export const metadata: Metadata = { title: "Suppliers" };

export default function SuppliersPage() {
  return <SuppliersView />;
}
