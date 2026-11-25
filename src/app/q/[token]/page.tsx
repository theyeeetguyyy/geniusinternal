/* eslint-disable @next/next/no-img-element */
import { Download, MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { QuoteDocument } from "@/components/quote-doc/document";
import { loadQuoteForRender } from "@/lib/server/quote-doc";
import { ViewPing } from "./view-ping";

type Params = Promise<{ token: string }>;

export const metadata: Metadata = {
  title: "Your solar proposal · Genius Solar Services",
  description: "Rooftop solar proposal from Genius Solar Services, Indore.",
  robots: { index: false, follow: false },
};

/** The customer's private link to their proposal. */
export default function CustomerQuotePage({ params }: { params: Params }) {
  return (
    <main className="qd-screen-wrap min-h-dvh bg-[#dfe4ec]">
      <Suspense>
        <CustomerQuote params={params} />
      </Suspense>
    </main>
  );
}

async function CustomerQuote({ params }: { params: Params }) {
  await connection();
  const { token } = await params;
  const loaded = await loadQuoteForRender({ token });
  if (!loaded) notFound();
  const { data, ctx, rules } = loaded;
  const phone = ctx.company.phones?.[0]?.replace(/\s/g, "") ?? "";
  const wa = ctx.company.whatsapp ?? "";
  const client = [data.client.salutation, data.client.name].filter(Boolean).join(" ");

  return (
    <>
      <header className="no-print sticky top-0 z-20 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5">
          <img src="/brand/logo-dark.png" alt="Genius Solar" className="h-8 w-auto" />
          <p className="hidden min-w-0 flex-1 truncate text-sm text-slate-600 sm:block">
            Proposal {ctx.number} for {client}
          </p>
          <div className="ml-auto flex items-center gap-2">
            {phone ? (
              <a href={`tel:${phone}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                <Phone className="size-4" /> <span className="hidden sm:inline">Call</span>
              </a>
            ) : null}
            {wa ? (
              <a
                href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi, I have a question about proposal ${ctx.number}.`)}`}
                target="_blank"
                rel="noopener"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <MessageCircle className="size-4 text-[#1fa855]" /> <span className="hidden sm:inline">WhatsApp</span>
              </a>
            ) : null}
            <a href={`/api/q/${token}/pdf`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#12244a] px-3 text-sm font-medium text-white hover:bg-[#12244a]/90">
              <Download className="size-4" /> PDF
            </a>
          </div>
        </div>
      </header>
      <div className="overflow-x-auto py-6">
        <div className="mx-auto w-fit [zoom:0.5] sm:[zoom:0.8] lg:[zoom:1]">
          <QuoteDocument data={data} ctx={ctx} rules={rules} />
        </div>
      </div>
      <ViewPing token={token} />
    </>
  );
}
