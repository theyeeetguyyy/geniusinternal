/**
 * Follow-up time helpers. Times snap into working hours (10:00 to 19:00,
 * Monday to Saturday) so nobody gets a reminder at 9 pm or on Sunday.
 */
const OPEN_H = 10;
const CLOSE_H = 19;

function roundTo5(d: Date) {
  d.setSeconds(0, 0);
  d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5);
  return d;
}

function nextWorkingMorning(d: Date, hour = 11) {
  const n = new Date(d);
  do {
    n.setDate(n.getDate() + 1);
  } while (n.getDay() === 0);
  n.setHours(hour, 0, 0, 0);
  return n;
}

/** Push a time into working hours. */
export function intoWorkingHours(d: Date) {
  const n = new Date(d);
  if (n.getDay() === 0) return nextWorkingMorning(new Date(n.getTime() - 86_400_000), OPEN_H + 1);
  if (n.getHours() >= CLOSE_H) return nextWorkingMorning(n, OPEN_H + 1);
  if (n.getHours() < OPEN_H) {
    n.setHours(OPEN_H, 30, 0, 0);
  }
  return n;
}

export type QuickTime = { id: string; label: string; at: () => Date };

export const QUICK_TIMES: QuickTime[] = [
  { id: "2h", label: "In 2 hours", at: () => intoWorkingHours(roundTo5(new Date(Date.now() + 2 * 3600_000))) },
  { id: "eve", label: "This evening", at: () => intoWorkingHours(setToday(17, 30)) },
  { id: "tom", label: "Tomorrow 11 am", at: () => nextWorkingMorning(new Date(), 11) },
  { id: "3d", label: "In 3 days", at: () => intoWorkingHours(addDaysAt(3, 11)) },
  { id: "1w", label: "Next week", at: () => intoWorkingHours(addDaysAt(7, 11)) },
];

function setToday(h: number, m: number) {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  if (d.getTime() < Date.now() + 15 * 60_000) return nextWorkingMorning(new Date(), 11);
  return d;
}

function addDaysAt(days: number, h: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(h, 0, 0, 0);
  return d;
}

/** For <input type="datetime-local">: local "YYYY-MM-DDTHH:mm". */
export function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fromLocalInput(v: string): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
