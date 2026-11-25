"use client";

import { MessageCircle, NotebookPen, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAccess } from "@/lib/access";
import { dateTime, waHref } from "@/lib/format";
import { useAddActivity } from "@/lib/queries/leads";
import { useSetting, type CrmSettings } from "@/lib/queries/lookups";
import { cn } from "@/lib/utils";
import { logCallManually, startCall, type PendingCall } from "./call-store";

type LeadLike = { id: string; name: string; phone: string; required_kw?: number | null; next_follow_up_at?: string | null };

export function CallButton({
  lead,
  source,
  size = "default",
  className,
  label = "Call",
}: {
  lead: LeadLike;
  source?: PendingCall["source"];
  size?: "default" | "lg" | "sm" | "icon";
  className?: string;
  label?: string | null;
}) {
  return (
    <Button
      size={size}
      className={cn("bg-leaf text-white hover:bg-leaf/90", className)}
      onClick={(e) => {
        e.stopPropagation();
        startCall({ leadId: lead.id, name: lead.name, phone: lead.phone, source });
      }}
      aria-label={`Call ${lead.name}`}
    >
      <Phone />
      {label}
    </Button>
  );
}

export function LogCallButton({ lead, source, className }: { lead: LeadLike; source?: PendingCall["source"]; className?: string }) {
  return (
    <Button
      variant="outline"
      className={className}
      onClick={() => logCallManually({ leadId: lead.id, name: lead.name, phone: lead.phone, source })}
    >
      <NotebookPen /> Log call
    </Button>
  );
}

function fill(text: string, lead: LeadLike, me: string) {
  return text
    .replaceAll("{name}", lead.name.split(" ")[0] ?? lead.name)
    .replaceAll("{fullname}", lead.name)
    .replaceAll("{me}", me)
    .replaceAll("{kw}", lead.required_kw ? String(lead.required_kw) : "3 to 5")
    .replaceAll("{date}", lead.next_follow_up_at ? dateTime(lead.next_follow_up_at) : "the agreed date")
    .replaceAll("{link}", "");
}

/** WhatsApp with company templates. Opening one logs a WhatsApp activity. */
export function WhatsAppButton({ lead, size = "default", className, label = "WhatsApp" }: { lead: LeadLike; size?: "default" | "lg" | "sm" | "icon"; className?: string; label?: string | null }) {
  const { profile } = useAccess();
  const crm = useSetting<CrmSettings>("crm");
  const addActivity = useAddActivity();
  const templates = crm.data?.whatsappTemplates ?? [];

  const open = (text: string | undefined, label: string) => {
    window.open(waHref(lead.phone, text), "_blank", "noopener");
    addActivity.mutate({ lead_id: lead.id, type: "whatsapp", body: text ? `${label}: ${text}` : "Opened WhatsApp chat", meta: { template: label } });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size={size} className={className} aria-label={`WhatsApp ${lead.name}`} onClick={(e) => e.stopPropagation()}>
          <MessageCircle className="text-[#1fa855]" />
          {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>Send on WhatsApp</DropdownMenuLabel>
        {templates.map((t) => (
          <DropdownMenuItem key={t.id} onSelect={() => open(fill(t.text, lead, profile.full_name.split(" ")[0] ?? ""), t.label)} className="flex-col items-start gap-0.5">
            <span className="font-medium">{t.label}</span>
            <span className="line-clamp-2 text-xs text-muted-foreground">{fill(t.text, lead, profile.full_name.split(" ")[0] ?? "")}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => open(undefined, "Chat")}>Open chat without a message</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
