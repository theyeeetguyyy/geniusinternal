import type { Metadata } from "next";

import { TemplateEditor } from "@/components/quotes/editor/quote-editor";

export const metadata: Metadata = { title: "Template" };

export default function TemplatePage() {
  return <TemplateEditor />;
}
