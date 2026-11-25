"use client";

import {
  ArrowRightLeft,
  CalendarClock,
  FileText,
  IndianRupee,
  MapPin,
  MessageCircle,
  NotebookPen,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";

import { ToneBadge } from "@/components/badges";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { dateTime, duration, relative } from "@/lib/format";
import type { Activity } from "@/lib/queries/leads";
import { useOutcomes, usePeopleMap } from "@/lib/queries/lookups";
import { cn } from "@/lib/utils";

const ICONS: Record<string, { icon: typeof Phone; cls: string }> = {
  call: { icon: Phone, cls: "bg-leaf-soft text-leaf" },
  note: { icon: NotebookPen, cls: "bg-sun-soft text-[oklch(0.5_0.12_65)] dark:text-sun" },
  whatsapp: { icon: MessageCircle, cls: "bg-[#e7f8ee] text-[#1fa855] dark:bg-[#1fa855]/15" },
  email: { icon: MessageCircle, cls: "bg-sky-soft text-sky" },
  meeting: { icon: Users, cls: "bg-sky-soft text-sky" },
  site_visit: { icon: MapPin, cls: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" },
  stage_change: { icon: ArrowRightLeft, cls: "bg-muted text-muted-foreground" },
  assignment: { icon: UserRound, cls: "bg-muted text-muted-foreground" },
  quote: { icon: FileText, cls: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
  payment: { icon: IndianRupee, cls: "bg-leaf-soft text-leaf" },
  task: { icon: CalendarClock, cls: "bg-muted text-muted-foreground" },
  system: { icon: Sparkles, cls: "bg-muted text-muted-foreground" },
};

export function Timeline({ items, loading }: { items: Activity[] | undefined; loading?: boolean }) {
  const outcomes = useOutcomes();
  const { map: people } = usePeopleMap();

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
    );
  }
  if (!items?.length) return <p className="py-8 text-center text-sm text-muted-foreground">No activity yet. Make the first call.</p>;

  return (
    <ol className="relative">
      {items.map((a, i) => {
        const meta = ICONS[a.type] ?? ICONS.system!;
        const outcome = a.outcome ? outcomes.data?.find((o) => o.key === a.outcome) : null;
        const Icon = a.type === "call" && a.direction === "inbound" ? PhoneIncoming : a.type === "call" && outcome && !outcome.connected ? PhoneMissed : meta.icon;
        const who = a.actor_id ? people.get(a.actor_id)?.full_name : null;
        const m = (a.meta ?? {}) as Record<string, unknown>;
        return (
          <li key={a.id} className="relative flex gap-3 pb-5">
            {i < items.length - 1 ? <span className="absolute top-8 bottom-0 left-[15px] w-px bg-border" /> : null}
            <span className={cn("relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full", meta.cls)}>
              <Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="font-medium">{label(a)}</span>
                {outcome ? <ToneBadge color={outcome.color}>{outcome.label}</ToneBadge> : null}
                {a.duration_sec ? <span className="tabular text-xs text-muted-foreground">{duration(a.duration_sec)}</span> : null}
                {a.type === "quote" && typeof m.quote_id === "string" ? (
                  <Link href={`/quotes/${m.quote_id}`} className="text-xs font-medium underline underline-offset-4">
                    Open quote
                  </Link>
                ) : null}
              </div>
              {a.body && a.type !== "stage_change" && a.type !== "system" && a.type !== "quote" && a.type !== "payment" ? (
                <p className="mt-1 text-[14px] leading-relaxed whitespace-pre-wrap text-foreground/90">{a.body}</p>
              ) : null}
              <p className="mt-1 text-xs text-muted-foreground">
                {who ?? (a.actor_id ? "Someone" : "System")} ·{" "}
                <Tooltip>
                  <TooltipTrigger className="underline decoration-dotted underline-offset-2">{relative(a.occurred_at)}</TooltipTrigger>
                  <TooltipContent>{dateTime(a.occurred_at)}</TooltipContent>
                </Tooltip>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function label(a: Activity) {
  switch (a.type) {
    case "call":
      return a.direction === "inbound" ? "Incoming call" : "Call";
    case "note":
      return "Note";
    case "whatsapp":
      return "WhatsApp";
    case "site_visit":
      return "Site visit";
    case "meeting":
      return "Meeting";
    case "stage_change":
      return `Stage: ${a.body ?? ""}`;
    case "assignment":
      return "Owner changed";
    case "quote":
    case "payment":
    case "system":
      return a.body ?? a.type;
    default:
      return a.type;
  }
}
