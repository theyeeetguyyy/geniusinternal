import type { Metadata } from "next";
import { Suspense } from "react";

import { QuoteDocument } from "@/components/quote-doc/document";
import type { Design } from "@/components/quote-doc/parts";
import { PAGE_ORDER } from "@/lib/quote/defaults";
import { SAMPLE_BANK, SAMPLE_COMPANY, SAMPLE_QUOTE } from "@/lib/quote/sample";

export const metadata: Metadata = { title: "Sample proposal" };

type SP = Promise<{ design?: string; all?: string; price?: string; structure?: string; emi?: string }>;

/**
 * Public design preview with a fictional customer: /print/sample?design=bold|clean|royal&all=1
 * Extra checks: &price=0 (price not filled in), &structure=low (low structure, no subsidy), &emi=1 (EMI options on).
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
  if (sp.all) data.pages = PAGE_ORDER.map((id) => ({ id, on: true }));
  if (sp.emi === "1") data.finance.enabled = true;
  if (sp.price === "0") data.pricing.items = data.pricing.items.map((it) => ({ ...it, amount: 0 }));
  if (sp.structure === "low") {
    data.site.clearHeightFt = 2;
    data.system.structure.type = "Standard galvanised steel structure";
    data.client.category = "Commercial";
    data.pricing.subsidy.enabled = false;
  }
  return (
    <QuoteDocument
      data={data}
      designOverride={design}
      ctx={{ company: SAMPLE_COMPANY, bank: SAMPLE_BANK, number: "GSS/26/SAMPLE", issueDate: "2026-11-25", validUntil: "2026-12-10", draft: true }}
    />
  );
}
