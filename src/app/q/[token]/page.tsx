import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { CustomerProposal } from "@/components/customer/customer-proposal";
import { loadQuoteForRender } from "@/lib/server/quote-doc";
import { ViewPing } from "./view-ping";

type Params = Promise<{ token: string }>;

export const metadata: Metadata = {
  title: "Your solar proposal · Genius Solar Services",
  description: "Your rooftop solar proposal from Genius Solar Services, Indore: price, subsidy, savings and a 3D view of your plant.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0c1a35" };

/** The customer's private, phone-first proposal page. */
export default function CustomerQuotePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#0c1a35]" />}>
      <CustomerQuote params={params} />
    </Suspense>
  );
}

async function CustomerQuote({ params }: { params: Params }) {
  await connection();
  const { token } = await params;
  const loaded = await loadQuoteForRender({ token });
  if (!loaded) notFound();
  return (
    <>
      <CustomerProposal data={loaded.data} ctx={loaded.ctx} rules={loaded.rules} token={token} />
      <ViewPing token={token} />
    </>
  );
}
