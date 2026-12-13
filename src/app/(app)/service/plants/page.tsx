import type { Metadata } from "next";

import { ServicePlants } from "@/components/service/service-plants";

export const metadata: Metadata = { title: "Service plants" };

export default function ServicePlantsPage() {
  return <ServicePlants />;
}
