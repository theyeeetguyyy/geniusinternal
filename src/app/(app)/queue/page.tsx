import type { Metadata } from "next";

import { CallQueue } from "@/components/calls/call-queue";

export const metadata: Metadata = { title: "Call queue" };

export default function QueuePage() {
  return <CallQueue />;
}
