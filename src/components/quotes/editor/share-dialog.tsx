"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Eye, Link2, MessageCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { dateTime, waHref } from "@/lib/format";
import { useSetting, type CrmSettings } from "@/lib/queries/lookups";
import type { QuoteRow } from "@/lib/queries/quotes";
import { supabaseBrowser } from "@/lib/supabase/client";

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function ShareDialog({ open, onOpenChange, row, clientPhone, clientName }: { open: boolean; onOpenChange: (o: boolean) => void; row: Pick<QuoteRow, "id">; clientPhone: string; clientName: string }) {
  const qc = useQueryClient();
  const crm = useSetting<CrmSettings>("crm");
  const [busy, setBusy] = useState(false);
  const live = useQuery({
    queryKey: ["quotes", "share", row.id],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("quotes").select("share_token, share_enabled, view_count, last_viewed_at").eq("id", row.id).single();
      if (error) throw error;
      return data;
    },
  });
  const s = live.data;
  const link = s?.share_token ? `${window.location.origin}/q/${s.share_token}` : "";
  const template = crm.data?.whatsappTemplates?.find((t) => t.id === "quote")?.text ?? "Namaste {name} ji, here is your solar proposal from Genius Solar Services: {link}";
  const message = template.replaceAll("{name}", clientName.replace(/^(Mr|Mrs|Ms|Dr)\.?\s+/i, "")).replaceAll("{link}", link);

  async function enable(on: boolean) {
    setBusy(true);
    const patch = on && !s?.share_token ? { share_enabled: true, share_token: newToken() } : { share_enabled: on };
    const { error } = await supabaseBrowser().from("quotes").update(patch).eq("id", row.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["quotes", "share", row.id] });
  }

  return (
    <ResponsiveModal open={open} onOpenChange={onOpenChange} title="Share with the customer" description="A private link to the proposal. You get a notification when they open it.">
      <div className="space-y-4 pt-1">
        <label className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
          <span className="flex items-center gap-2 text-sm">
            <Link2 className="size-4" /> Customer link is {s?.share_enabled ? "on" : "off"}
          </span>
          <Switch checked={Boolean(s?.share_enabled)} disabled={busy || live.isPending} onCheckedChange={(on) => void enable(on)} />
        </label>
        {s?.share_enabled && link ? (
          <>
            <div className="flex gap-2">
              <Input readOnly value={link} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
              <Button
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(link);
                  toast.success("Link copied");
                }}
              >
                <Copy /> Copy
              </Button>
            </div>
            <Button className="h-11 w-full bg-[#1fa855] text-white hover:bg-[#1fa855]/90" onClick={() => window.open(clientPhone ? waHref(clientPhone.replace(/\s/g, ""), message) : `https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener")}>
              <MessageCircle /> Send on WhatsApp
            </Button>
            <p className="rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">{message}</p>
          </>
        ) : null}
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Eye className="size-4" />
          {s?.view_count ? `Opened ${s.view_count} time${s.view_count === 1 ? "" : "s"}, last ${dateTime(s.last_viewed_at)}` : "Not opened yet"}
        </p>
      </div>
    </ResponsiveModal>
  );
}
