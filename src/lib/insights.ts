/**
 * Plain-language performance notes for the owner. Rules, not AI: every
 * sentence can be traced back to a number. Written for a non-technical reader.
 */
import { duration, inrShort, time } from "@/lib/format";
import type { Targets } from "@/lib/queries/lookups";
import type { PerfRow } from "@/lib/queries/my-day";

export type Note = { tone: "good" | "warn" | "bad" | "info"; text: string };

export type PersonSummary = {
  sentence: string;
  notes: Note[];
  score: number; // 0..100, for sorting "needs attention"
};

const n = (v: unknown) => Number(v ?? 0);
const first = (name: string) => name.split(" ")[0] ?? name;

/**
 * @param days how many working days the period covers (targets scale with it)
 */
export function summarise(row: PerfRow, defaults: Targets, days: number, takesCalls = true): PersonSummary {
  const t = { ...defaults, ...((row.targets as Targets | null) ?? {}) };
  const calls = n(row.calls);
  const connected = n(row.connected);
  const positive = n(row.positive);
  const overdue = n(row.tasks_overdue);
  const quotes = n(row.quotes_sent);
  const won = n(row.leads_won);
  // Supervisors are not judged on calls.
  const callTarget = takesCalls ? (t.callsPerDay ?? 0) * days : 0;
  const notes: Note[] = [];

  // Headline sentence.
  const parts: string[] = [];
  if (calls === 0 && n(row.notes) === 0 && n(row.whatsapp) === 0 && !quotes && !won) {
    parts.push(takesCalls ? `${first(row.full_name)} has not logged any work yet` : `${first(row.full_name)}: no calls or quotes logged`);
  } else {
    parts.push(`${first(row.full_name)} made ${calls} call${calls === 1 ? "" : "s"}`);
    if (calls) parts.push(`${connected} picked up`);
    if (positive) parts.push(`${positive} interested`);
    if (n(row.quotes_sent)) parts.push(`${quotes} quote${quotes === 1 ? "" : "s"} sent (${inrShort(n(row.quotes_sent_value))})`);
    if (won) parts.push(`${won} deal${won === 1 ? "" : "s"} won`);
  }
  let sentence = parts.join(", ");
  if (overdue) sentence += `. ${overdue} follow-up${overdue === 1 ? " is" : "s are"} overdue`;
  sentence += ".";

  // Wins first.
  if (won) notes.push({ tone: "good", text: `Closed ${won} deal${won === 1 ? "" : "s"} worth ${inrShort(n(row.won_value))}.` });
  if (callTarget && calls >= callTarget) notes.push({ tone: "good", text: `Hit the call target (${calls} of ${callTarget}).` });

  // Effort.
  if (callTarget && calls < callTarget) {
    const pct = Math.round((calls / callTarget) * 100);
    notes.push({
      tone: pct < 50 ? "bad" : "warn",
      text: `${calls} of ${callTarget} target calls (${pct}%).`,
    });
  }
  if (takesCalls && days === 1 && row.first_activity_at) {
    const h = new Date(row.first_activity_at).getHours();
    if (h >= 12) notes.push({ tone: "warn", text: `First call only at ${time(row.first_activity_at)}. Mornings are when people pick up.` });
  }

  // Quality.
  if (calls >= 10) {
    const rate = connected / calls;
    if (rate < 0.35)
      notes.push({
        tone: "warn",
        text: `Only ${Math.round(rate * 100)}% of calls picked up. Try 11 am to 1 pm and 5 to 7 pm, and send a WhatsApp before calling.`,
      });
  }
  if (connected >= 8 && positive / connected < 0.1)
    notes.push({ tone: "warn", text: `People pick up but few are interested (${positive} of ${connected}). Practise the first 30 seconds of the pitch.` });
  if (connected >= 5) {
    const avg = n(row.talk_sec) / connected;
    if (avg > 0 && avg < 45) notes.push({ tone: "info", text: `Calls are short: about ${duration(Math.round(avg))} on average.` });
  }
  if (positive >= 3 && quotes === 0) notes.push({ tone: "warn", text: `${positive} interested people but no quote sent yet.` });

  // Discipline.
  if (overdue >= (t.maxOverdueFollowUps ?? 5)) notes.push({ tone: "bad", text: `${overdue} follow-ups overdue: customers are waiting for a call back.` });
  else if (overdue > 0) notes.push({ tone: "warn", text: `${overdue} follow-up${overdue === 1 ? "" : "s"} overdue.` });
  const reports = n(row.reports_submitted);
  const activeDays = n(row.active_days);
  if (takesCalls && activeDays > 0 && reports < activeDays)
    notes.push({ tone: "info", text: `Daily report missing for ${activeDays - reports} working day${activeDays - reports === 1 ? "" : "s"}.` });

  // Score: higher = needs attention.
  let score = 0;
  if (callTarget) score += Math.max(0, 1 - calls / callTarget) * 50;
  score += Math.min(overdue, 10) * 3;
  if (calls >= 10 && connected / calls < 0.35) score += 10;
  if (calls === 0 && takesCalls) score += 20;

  return { sentence, notes, score: Math.round(Math.min(100, score)) };
}

/** Working days (Mon to Sat) between two ISO days inclusive. */
export function workingDays(from: string, to: string) {
  let d = new Date(`${from}T12:00:00+05:30`);
  const end = new Date(`${to}T12:00:00+05:30`);
  let count = 0;
  while (d <= end) {
    if (d.getUTCDay() !== 0) count++;
    d = new Date(d.getTime() + 86_400_000);
  }
  return Math.max(1, count);
}
