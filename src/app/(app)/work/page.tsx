import type { Metadata } from "next";

import { WorkView } from "@/components/work/work-view";

export const metadata: Metadata = { title: "Allot work" };

export default function WorkPage() {
  return <WorkView />;
}
