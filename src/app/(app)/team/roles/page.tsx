import type { Metadata } from "next";

import { RolesView } from "@/components/team/roles-view";

export const metadata: Metadata = { title: "Roles and access" };

export default function RolesPage() {
  return <RolesView />;
}
