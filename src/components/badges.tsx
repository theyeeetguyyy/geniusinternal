"use client";

import { Flame, Snowflake, Sun } from "lucide-react";

import { PersonAvatar } from "@/components/person-avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { dateTime, relative } from "@/lib/format";
import { usePeopleMap, useStages } from "@/lib/queries/lookups";
import { tone } from "@/lib/tones";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

export function ToneBadge({ color, children, className }: { color?: string | null; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5.5 max-w-full items-center gap-1.5 rounded-full px-2 text-[11.5px] font-medium whitespace-nowrap ring-1 ring-inset",
        tone(color).badge,
        className,
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", tone(color).dot)} />
      <span className="truncate">{children}</span>
    </span>
  );
}

export function StageBadge({ stageId, className }: { stageId: string | null | undefined; className?: string }) {
  const { data } = useStages();
  const s = data?.find((x) => x.id === stageId);
  if (!s) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <ToneBadge color={s.color} className={className}>
      {s.name}
    </ToneBadge>
  );
}

const TEMP = {
  hot: { icon: Flame, cls: "text-rose-600 bg-rose-50 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/25", label: "Hot" },
  warm: { icon: Sun, cls: "text-amber-700 bg-amber-50 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/25", label: "Warm" },
  cold: { icon: Snowflake, cls: "text-sky-700 bg-sky-50 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/25", label: "Cold" },
} as const;

export function TempBadge({ value, compact }: { value: string | null | undefined; compact?: boolean }) {
  if (!value || !(value in TEMP)) return null;
  const t = TEMP[value as keyof typeof TEMP];
  return (
    <span className={cn("inline-flex h-5.5 items-center gap-1 rounded-full px-1.5 text-[11.5px] font-medium ring-1 ring-inset", t.cls)}>
      <t.icon className="size-3" />
      {compact ? null : t.label}
    </span>
  );
}

export function OwnerChip({ userId, showName = true }: { userId: string | null | undefined; showName?: boolean }) {
  const { map } = usePeopleMap();
  const p = userId ? map.get(userId) : undefined;
  if (!p) return <span className="text-xs text-muted-foreground">Unassigned</span>;
  const chip = (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <PersonAvatar name={p.full_name} src={p.avatar_url} className="size-5.5 text-[9px]" />
      {showName ? <span className="truncate text-[13px]">{p.full_name.split(" ")[0]}</span> : null}
    </span>
  );
  return showName ? (
    chip
  ) : (
    <Tooltip>
      <TooltipTrigger asChild>{chip}</TooltipTrigger>
      <TooltipContent>{p.full_name}</TooltipContent>
    </Tooltip>
  );
}

/** "in 2 h" / "3 h overdue" with colour. */
export function DueLabel({ at, className }: { at: string | null | undefined; className?: string }) {
  const now = useNow();
  if (!at) return <span className={cn("text-xs text-muted-foreground", className)}>No follow-up</span>;
  const overdue = new Date(at).getTime() < now;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "tabular text-[13px] whitespace-nowrap",
            overdue ? "font-medium text-destructive" : "text-foreground",
            className,
          )}
        >
          {overdue ? `${relative(at, now).replace(" ago", "")} overdue` : relative(at, now)}
        </span>
      </TooltipTrigger>
      <TooltipContent>{dateTime(at)}</TooltipContent>
    </Tooltip>
  );
}
