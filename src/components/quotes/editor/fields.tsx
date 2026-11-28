"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/* ---------------- path helpers (immutable) ---------------- */
export function getPath(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k]), obj);
}

export function setPath<T>(obj: T, path: string, value: unknown): T {
  const keys = path.split(".");
  const root = structuredClone(obj) as Record<string, unknown>;
  let o: Record<string, unknown> = root;
  keys.slice(0, -1).forEach((k, i) => {
    if (o[k] == null) o[k] = /^\d+$/.test(keys[i + 1]!) ? [] : {};
    o = o[k] as Record<string, unknown>;
  });
  o[keys[keys.length - 1]!] = value;
  return root as T;
}

export type Bind = { get: (path: string) => unknown; set: (path: string, value: unknown) => void };

/* ---------------- fields ---------------- */
export function TextF({ b, path, label, placeholder, hint, span }: { b: Bind; path: string; label: string; placeholder?: string; hint?: string; span?: boolean }) {
  return (
    <div data-field={path} className={cn("space-y-1", span && "col-span-2")}>
      <Label className="text-xs">{label}</Label>
      <Input value={String(b.get(path) ?? "")} onChange={(e) => b.set(path, e.target.value)} placeholder={placeholder} className="h-8" />
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function NumF({ b, path, label, suffix, step, hint, span }: { b: Bind; path: string; label: string; suffix?: string; step?: number; hint?: string; span?: boolean }) {
  const v = b.get(path);
  return (
    <div data-field={path} className={cn("space-y-1", span && "col-span-2")}>
      <Label className="text-xs">{label}</Label>
      <div className="relative">
        <Input
          type="number"
          inputMode="decimal"
          step={step ?? "any"}
          value={v === null || v === undefined ? "" : String(v)}
          onChange={(e) => b.set(path, e.target.value === "" ? 0 : Number(e.target.value))}
          className={cn("tabular h-8", suffix && "pr-10")}
        />
        {suffix ? <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span> : null}
      </div>
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function AreaF({ b, path, label, rows = 3, hint }: { b: Bind; path: string; label: string; rows?: number; hint?: string }) {
  return (
    <div data-field={path} className="col-span-2 space-y-1">
      <Label className="text-xs">{label}</Label>
      <Textarea value={String(b.get(path) ?? "")} rows={rows} onChange={(e) => b.set(path, e.target.value)} className="min-h-0 text-sm" />
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function SelectF({ b, path, label, options, span }: { b: Bind; path: string; label: string; options: { v: string; l: string }[]; span?: boolean }) {
  return (
    <div data-field={path} className={cn("space-y-1", span && "col-span-2")}>
      <Label className="text-xs">{label}</Label>
      <Select value={String(b.get(path) ?? "")} onValueChange={(v) => b.set(path, v)}>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.v} value={o.v}>
              {o.l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function ToggleF({ b, path, label, hint }: { b: Bind; path: string; label: string; hint?: string }) {
  return (
    <label data-field={path} className="col-span-2 flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
      <span>
        <span className="text-sm">{label}</span>
        {hint ? <span className="block text-[11px] text-muted-foreground">{hint}</span> : null}
      </span>
      <Switch checked={Boolean(b.get(path))} onCheckedChange={(c) => b.set(path, c)} />
    </label>
  );
}

/** List of text lines (terms, documents, included items). */
export function LinesF({ b, path, label, hint }: { b: Bind; path: string; label: string; hint?: string }) {
  const list = (b.get(path) as string[] | undefined) ?? [];
  const update = (next: string[]) => b.set(path, next);
  return (
    <div data-field={path} className="col-span-2 space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {list.map((line, i) => (
        <div key={i} data-row={i} className="flex gap-1">
          <Input value={line} onChange={(e) => update(list.map((x, j) => (j === i ? e.target.value : x)))} className="h-8" />
          <RowButtons i={i} n={list.length} onMove={(d) => update(move(list, i, d))} onRemove={() => update(list.filter((_, j) => j !== i))} />
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" onClick={() => update([...list, ""])}>
        <Plus /> Add line
      </Button>
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export type Col = { key: string; label: string; type?: "text" | "number" | "area"; width?: string };

/** Array of objects edited as compact cards (price items, milestones, BOM rows…). */
export function RowsF({ b, path, label, cols, blank, hint, warn }: { b: Bind; path: string; label: string; cols: Col[]; blank: Record<string, unknown>; hint?: string; warn?: boolean }) {
  const list = (b.get(path) as Record<string, unknown>[] | undefined) ?? [];
  const update = (next: Record<string, unknown>[]) => b.set(path, next);
  return (
    <div data-field={path} className="col-span-2 space-y-2">
      <Label className="text-xs">{label}</Label>
      {list.map((row, i) => (
        <div key={i} data-row={i} className="rounded-lg border bg-muted/20 p-2">
          <div className="grid grid-cols-6 gap-1.5">
            {cols.map((c) => (
              <div key={c.key} data-col={c.key} className={cn("space-y-0.5", c.width ?? "col-span-6")}>
                <span className="text-[10.5px] text-muted-foreground">{c.label}</span>
                {c.type === "area" ? (
                  <Textarea
                    rows={2}
                    value={String(row[c.key] ?? "")}
                    onChange={(e) => update(list.map((r, j) => (j === i ? { ...r, [c.key]: e.target.value } : r)))}
                    className="min-h-0 text-sm"
                  />
                ) : (
                  <Input
                    type={c.type === "number" ? "number" : "text"}
                    value={row[c.key] === undefined || row[c.key] === null ? "" : String(row[c.key])}
                    onChange={(e) =>
                      update(list.map((r, j) => (j === i ? { ...r, [c.key]: c.type === "number" ? (e.target.value === "" ? 0 : Number(e.target.value)) : e.target.value } : r)))
                    }
                    className="tabular h-8"
                  />
                )}
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-end">
            <RowButtons i={i} n={list.length} onMove={(d) => update(move(list, i, d))} onRemove={() => update(list.filter((_, j) => j !== i))} />
          </div>
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" onClick={() => update([...list, structuredClone(blank)])}>
        <Plus /> Add row
      </Button>
      {hint ? <p className={cn("text-[11px]", warn ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>{hint}</p> : null}
    </div>
  );
}

function move<T>(list: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

function RowButtons({ i, n, onMove, onRemove }: { i: number; n: number; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  return (
    <div className="flex shrink-0">
      <Button type="button" variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => onMove(-1)} aria-label="Move up">
        <ArrowUp />
      </Button>
      <Button type="button" variant="ghost" size="icon-sm" disabled={i === n - 1} onClick={() => onMove(1)} aria-label="Move down">
        <ArrowDown />
      </Button>
      <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label="Remove">
        <Trash2 />
      </Button>
    </div>
  );
}

export function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-2.5 gap-y-3">{children}</div>;
}
