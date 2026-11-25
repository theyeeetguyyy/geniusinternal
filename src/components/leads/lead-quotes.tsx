"use client";

import { useQuery } from "@tanstack/react-query";
import { FilePlus2, FileText } from "lucide-react";
import Link from "next/link";

import { QuoteStatusBadge } from "@/components/quotes/status-badge";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/lib/access";
import { dateShort, inrShort } from "@/lib/format";
import type { Lead } from "@/lib/queries/leads";
import { supabaseBrowser } from "@/lib/supabase/client";

export function LeadQuotes({ lead }: { lead: Lead }) {
  const access = useAccess();
  const quotes = useQuery({
    queryKey: ["quotes", "lead", lead.id],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("quotes")
        .select("id, number, status, kwp, total, net, view_count, last_viewed_at, updated_at")
        .eq("lead_id", lead.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: access.canAny("quotes.create", "quotes.view_all"),
  });

  if (!access.canAny("quotes.create", "quotes.view_all")) return null;

  return (
    <section className="rounded-xl border bg-card p-4 shadow-card">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Quotes</h2>
        {access.can("quotes.create") ? (
          <Button asChild size="sm" variant="ghost">
            <Link href={`/quotes?new=1&lead=${lead.id}`}>
              <FilePlus2 /> New
            </Link>
          </Button>
        ) : null}
      </div>
      {!quotes.data?.length ? (
        <p className="text-sm text-muted-foreground">No quote yet.</p>
      ) : (
        <ul className="space-y-1">
          {quotes.data.map((q) => (
            <li key={q.id}>
              <Link href={`/quotes/${q.id}`} className="flex items-center gap-2 rounded-lg p-1.5 text-sm hover:bg-muted/60">
                <FileText className="size-4 text-muted-foreground" />
                <span className="font-mono text-xs">{q.number}</span>
                <span className="tabular text-muted-foreground">{q.kwp ? `${Number(q.kwp)} kWp` : ""}</span>
                <span className="tabular ml-auto font-medium">{inrShort(q.total)}</span>
                <QuoteStatusBadge status={q.status} />
              </Link>
              {q.view_count ? (
                <p className="pl-8 text-xs text-leaf">
                  Opened {q.view_count}× · last {dateShort(q.last_viewed_at)}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
