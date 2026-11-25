import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { QuoteDocument } from "@/components/quote-doc/document";
import { verifyPrintToken } from "@/lib/server/pdf-token";
import { loadQuoteForRender } from "@/lib/server/quote-doc";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Proposal", robots: { index: false } };

type Params = Promise<{ id: string }>;
type Search = Promise<{ token?: string }>;

/**
 * Print view of one quote. Opened by headless Chrome with a signed token
 * (PDF export), or by a signed-in person who can see the quote.
 */
export default function PrintQuotePage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <main className="qd-screen-wrap" style={{ background: "#d9dee7", padding: "8mm 0", minHeight: "100dvh" }}>
      <Suspense>
        <PrintDoc params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function PrintDoc({ params, searchParams }: { params: Params; searchParams: Search }) {
  await connection();
  const { id } = await params;
  const { token } = await searchParams;

  let allowed = verifyPrintToken(token, id);
  if (!allowed) {
    // Signed-in person: RLS decides whether they may see this quote.
    const supabase = await supabaseServer();
    const { data } = await supabase.from("quotes").select("id").eq("id", id).maybeSingle();
    allowed = Boolean(data);
  }
  if (!allowed) notFound();

  const loaded = await loadQuoteForRender({ id });
  if (!loaded) notFound();
  return <QuoteDocument data={loaded.data} ctx={loaded.ctx} rules={loaded.rules} />;
}
