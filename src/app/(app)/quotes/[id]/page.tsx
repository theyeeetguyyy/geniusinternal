import type { Metadata } from "next";

import { QuoteEditor } from "@/components/quotes/editor/quote-editor";

export const metadata: Metadata = { title: "Quote" };

export default function QuotePage() {
  return <QuoteEditor />;
}
