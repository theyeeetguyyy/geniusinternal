import type { Metadata } from "next";
import { Suspense } from "react";

import { QuoteDocument } from "@/components/quote-doc/document";
import type { Design } from "@/components/quote-doc/parts";
import { CORE_PAGES, OPTIONAL_PAGES } from "@/lib/quote/defaults";
import { SAMPLE_BANK, SAMPLE_COMPANY, SAMPLE_QUOTE } from "@/lib/quote/sample";

export const metadata: Metadata = { title: "Sample proposal" };

type SP = Promise<{ design?: string; all?: string }>;

/**
 * Public design preview with a fictional customer: /print/sample?design=bold|clean|royal&all=1
 * Used to show the owner the designs and to screenshot-test the layout.
 */
export default function SamplePage({ searchParams }: { searchParams: SP }) {
  return (
    <main className="qd-screen-wrap" style={{ padding: "8mm 0", background: "#d9dee7", minHeight: "100dvh" }}>
      <Suspense>
        <Sample searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Sample({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const design = (["bold", "clean", "royal"].includes(sp.design ?? "") ? sp.design : "bold") as Design;
  const data = structuredClone(SAMPLE_QUOTE);
  if (sp.all) data.pages = [...CORE_PAGES, ...OPTIONAL_PAGES].map((id) => ({ id, on: true }));
  return (
    <QuoteDocument
      data={data}
      designOverride={design}
      ctx={{ company: SAMPLE_COMPANY, bank: SAMPLE_BANK, number: "GSS/26/SAMPLE", issueDate: "2026-11-25", validUntil: "2026-12-10", draft: true }}
    />
  );
}
