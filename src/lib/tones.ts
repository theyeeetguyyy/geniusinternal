/**
 * Named colours stored in the database (stages, roles, outcomes) mapped to
 * Tailwind classes. Keep class names literal so Tailwind can see them.
 */
export type Tone =
  | "slate" | "sky" | "amber" | "violet" | "blue" | "orange" | "green" | "red" | "teal";

export const TONES: Record<Tone, { dot: string; badge: string; soft: string; text: string; bar: string }> = {
  slate:  { dot: "bg-slate-400",   badge: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-500/25",       soft: "bg-slate-50 dark:bg-slate-500/10",   text: "text-slate-600 dark:text-slate-300",   bar: "bg-slate-400" },
  sky:    { dot: "bg-sky-500",     badge: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/25",                   soft: "bg-sky-50 dark:bg-sky-500/10",       text: "text-sky-700 dark:text-sky-300",       bar: "bg-sky-500" },
  amber:  { dot: "bg-amber-500",   badge: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/25",       soft: "bg-amber-50 dark:bg-amber-500/10",   text: "text-amber-700 dark:text-amber-300",   bar: "bg-amber-500" },
  violet: { dot: "bg-violet-500",  badge: "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/25", soft: "bg-violet-50 dark:bg-violet-500/10", text: "text-violet-700 dark:text-violet-300", bar: "bg-violet-500" },
  blue:   { dot: "bg-blue-600",    badge: "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/25",             soft: "bg-blue-50 dark:bg-blue-500/10",     text: "text-blue-700 dark:text-blue-300",     bar: "bg-blue-600" },
  orange: { dot: "bg-orange-500",  badge: "bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/25", soft: "bg-orange-50 dark:bg-orange-500/10", text: "text-orange-700 dark:text-orange-300", bar: "bg-orange-500" },
  green:  { dot: "bg-emerald-500", badge: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25", soft: "bg-emerald-50 dark:bg-emerald-500/10", text: "text-emerald-700 dark:text-emerald-300", bar: "bg-emerald-500" },
  red:    { dot: "bg-rose-500",    badge: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/25",             soft: "bg-rose-50 dark:bg-rose-500/10",     text: "text-rose-700 dark:text-rose-300",     bar: "bg-rose-500" },
  teal:   { dot: "bg-teal-500",    badge: "bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/25",             soft: "bg-teal-50 dark:bg-teal-500/10",     text: "text-teal-700 dark:text-teal-300",     bar: "bg-teal-500" },
};

export const TONE_NAMES = Object.keys(TONES) as Tone[];

export const tone = (name: string | null | undefined) => TONES[(name as Tone) in TONES ? (name as Tone) : "slate"];
