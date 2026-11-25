"use client";

import { CalendarClock, Check, PhoneIncoming, PhoneOutgoing } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { duration as fmtDuration, phoneDisplay } from "@/lib/format";
import { useLead, useLogCall } from "@/lib/queries/leads";
import { useLostReasons, useOutcomes, useStages } from "@/lib/queries/lookups";
import { QUICK_TIMES, fromLocalInput, toLocalInput } from "@/lib/schedule";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { closeSheet, emitCallLogged, openSheetIfPending, restorePendingCall, useCallState } from "./call-store";

/** What each outcome usually means for the pipeline and the next step. */
const OUTCOME_HINTS: Record<string, { stage?: string; next?: string; temp?: "hot" | "warm" | "cold"; nextType?: string }> = {
  interested: { stage: "interested", next: "tom", temp: "hot" },
  visit_booked: { stage: "site_visit", next: "custom", temp: "hot", nextType: "visit" },
  quote_requested: { stage: "interested", next: "tom", temp: "hot" },
  callback: { next: "2h" },
  not_interested: { stage: "lost", next: "none", temp: "cold" },
  already_installed: { stage: "lost", next: "none" },
  wrong_number: { stage: "lost", next: "none" },
  no_answer: { next: "2h" },
  busy: { next: "2h" },
  switched_off: { next: "tom" },
};

const QUICK_NOTES = ["Bill above ₹3,000", "Wants elevated structure", "Asked about subsidy", "Asked for loan / EMI", "Will discuss with family", "Send details on WhatsApp"];

/** Mounted once in the app shell. Pops up after a call to log it in seconds. */
export function CallSheetHost() {
  const { pending, sheetOpen, manual } = useCallState();

  useEffect(() => {
    restorePendingCall();
    const onVisible = () => {
      if (document.visibilityState === "visible") setTimeout(openSheetIfPending, 350);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    onVisible();
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  if (!pending) return null;
  return (
    <ResponsiveModal
      open={sheetOpen}
      onOpenChange={(o) => {
        if (!o) closeSheet(false);
      }}
      title={
        <span className="flex items-center gap-2">
          <PhoneOutgoing className="size-4 text-[oklch(0.55_0.13_65)]" />
          {manual ? "Log a call" : "How did the call go?"}
        </span>
      }
      description={`${pending.name} · ${phoneDisplay(pending.phone)}`}
    >
      <CallForm key={`${pending.leadId}-${pending.startedAt}`} manual={manual} />
    </ResponsiveModal>
  );
}

function CallForm({ manual }: { manual: boolean }) {
  const { pending, returnedAt } = useCallState();
  const lead = useLead(pending!.leadId);
  const outcomes = useOutcomes();
  const stages = useStages();
  const reasons = useLostReasons();
  const logCall = useLogCall();

  const estimated = useMemo(() => {
    if (manual || !pending || !returnedAt) return 0;
    const s = Math.round((returnedAt - pending.startedAt) / 1000) - 8; // minus dialling time
    return s > 5 && s < 3 * 3600 ? s : 0;
  }, [manual, pending, returnedAt]);

  const [outcome, setOutcome] = useState<string | null>(null);
  const [direction, setDirection] = useState<"outbound" | "inbound">("outbound");
  const [minutes, setMinutes] = useState(estimated ? String(Math.round((estimated / 60) * 10) / 10) : "");
  const [notes, setNotes] = useState("");
  const [nextKey, setNextKey] = useState<string>("tom");
  const [custom, setCustom] = useState(toLocalInput(QUICK_TIMES[2]!.at()));
  const [stageId, setStageId] = useState<string>("keep");
  const [temp, setTemp] = useState<"hot" | "warm" | "cold" | "keep">("keep");
  const [lostReason, setLostReason] = useState<string>("");

  const stageByKey = (k?: string) => stages.data?.find((s) => s.key === k);
  const currentStage = stages.data?.find((s) => s.id === lead.data?.stage_id);

  function pickOutcome(key: string) {
    setOutcome(key);
    const h = OUTCOME_HINTS[key] ?? {};
    if (h.next) setNextKey(h.next);
    if (h.temp) setTemp(h.temp);
    const target = stageByKey(h.stage);
    const o = outcomes.data?.find((x) => x.key === key);
    if (target && currentStage && (target.kind === "lost" || target.sort > currentStage.sort)) setStageId(target.id);
    else if (o?.connected && currentStage?.key === "new") setStageId(stageByKey("contacted")?.id ?? "keep");
    else setStageId("keep");
  }

  const chosenStage = stages.data?.find((s) => s.id === stageId);
  const needsReason = chosenStage?.kind === "lost";
  const nextAt =
    nextKey === "none" ? null : nextKey === "custom" ? fromLocalInput(custom) : QUICK_TIMES.find((q) => q.id === nextKey)?.at() ?? null;

  async function save() {
    if (!pending || !outcome) return;
    if (needsReason && !lostReason) return toast.error("Choose why the lead was lost.");
    const mins = parseFloat(minutes);
    try {
      await logCall.mutateAsync({
        leadId: pending.leadId,
        outcome,
        direction,
        durationSec: Number.isFinite(mins) && mins > 0 ? Math.round(mins * 60) : null,
        notes,
        stageId: stageId === "keep" ? null : stageId,
        temperature: temp === "keep" ? null : temp,
        lostReason: needsReason ? lostReason : null,
        nextAt: nextAt ? nextAt.toISOString() : null,
        nextType: OUTCOME_HINTS[outcome]?.nextType ?? "call",
      });
      toast.success("Call logged", { description: nextAt ? `Next follow-up set` : undefined });
      const source = pending.source;
      closeSheet(true);
      emitCallLogged(pending.leadId, source);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const connected = outcomes.data?.filter((o) => o.connected) ?? [];
  const notConnected = outcomes.data?.filter((o) => !o.connected) ?? [];

  return (
    <div className="space-y-5 pt-1">
      <div className="space-y-3">
        <OutcomeGroup label="Picked up" items={connected} value={outcome} onPick={pickOutcome} />
        <OutcomeGroup label="Did not connect" items={notConnected} value={outcome} onPick={pickOutcome} />
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="call-notes">Notes</Label>
          <Textarea
            id="call-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What did they say? Bill, roof, family, objections…"
            className="min-h-20 text-[15px]"
          />
          <div className="flex flex-wrap gap-1.5">
            {QUICK_NOTES.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setNotes((v) => (v ? `${v.trimEnd()}. ${n}` : n))}
                className="rounded-full border px-2 py-0.5 text-[11.5px] text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                + {n}
              </button>
            ))}
          </div>
        </div>
        <div className="w-24 space-y-1.5">
          <Label htmlFor="call-min">Minutes</Label>
          <Input
            id="call-min"
            inputMode="decimal"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value.replace(/[^\d.]/g, ""))}
            placeholder="0"
            className="tabular"
          />
          <p className="text-[11px] leading-tight text-muted-foreground">
            {estimated ? `Measured ${fmtDuration(estimated)}` : "Talk time"}
          </p>
          <div className="flex rounded-md border p-0.5">
            <button
              type="button"
              title="I called them"
              onClick={() => setDirection("outbound")}
              className={cn("flex flex-1 justify-center rounded py-1", direction === "outbound" && "bg-muted")}
            >
              <PhoneOutgoing className="size-3.5" />
            </button>
            <button
              type="button"
              title="They called me"
              onClick={() => setDirection("inbound")}
              className={cn("flex flex-1 justify-center rounded py-1", direction === "inbound" && "bg-muted")}
            >
              <PhoneIncoming className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="flex items-center gap-1.5">
          <CalendarClock className="size-4" /> Next follow-up
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_TIMES.map((q) => (
            <Chip key={q.id} active={nextKey === q.id} onClick={() => setNextKey(q.id)}>
              {q.label}
            </Chip>
          ))}
          <Chip active={nextKey === "custom"} onClick={() => setNextKey("custom")}>
            Pick date
          </Chip>
          <Chip active={nextKey === "none"} onClick={() => setNextKey("none")}>
            No follow-up
          </Chip>
        </div>
        {nextKey === "custom" ? (
          <Input type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} className="w-full sm:w-64" />
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Stage</Label>
          <Select value={stageId} onValueChange={setStageId}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="keep">Keep: {currentStage?.name ?? "…"}</SelectItem>
              {stages.data
                ?.filter((s) => s.id !== currentStage?.id)
                .map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    <span className={cn("size-2 rounded-full", tone(s.color).dot)} /> {s.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Interest</Label>
          <div className="grid grid-cols-3 gap-1.5">
            {(["hot", "warm", "cold"] as const).map((t) => (
              <Chip key={t} active={temp === t} onClick={() => setTemp(temp === t ? "keep" : t)} className="justify-center capitalize">
                {t}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      {needsReason ? (
        <div className="space-y-1.5">
          <Label>Why lost?</Label>
          <div className="flex flex-wrap gap-1.5">
            {reasons.data?.map((r) => (
              <Chip key={r.id} active={lostReason === r.label} onClick={() => setLostReason(r.label)}>
                {r.label}
              </Chip>
            ))}
          </div>
        </div>
      ) : null}

      <div className="sticky bottom-0 -mx-1 flex gap-2 bg-background px-1 pt-2 pb-1">
        <Button variant="outline" className="h-11" onClick={() => closeSheet(true)}>
          Discard
        </Button>
        <Button className="h-11 flex-1 text-[15px]" disabled={!outcome || logCall.isPending} onClick={save}>
          {logCall.isPending ? <Spinner /> : <Check />}
          {outcome ? "Save call" : "Choose what happened"}
        </Button>
      </div>
    </div>
  );
}

function OutcomeGroup({
  label,
  items,
  value,
  onPick,
}: {
  label: string;
  items: { key: string; label: string; color: string }[];
  value: string | null;
  onPick: (k: string) => void;
}) {
  return (
    <div>
      <p className="eyebrow mb-1.5">{label}</p>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {items.map((o) => (
          <button
            key={o.key}
            type="button"
            onClick={() => onPick(o.key)}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[13.5px] leading-tight transition-all",
              value === o.key
                ? "border-transparent bg-primary text-primary-foreground shadow-pop"
                : "bg-card hover:border-foreground/20 hover:bg-muted/50",
            )}
          >
            <span className={cn("size-2 shrink-0 rounded-full", value === o.key ? "bg-sun" : tone(o.color).dot)} />
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors",
        active ? "border-transparent bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}
