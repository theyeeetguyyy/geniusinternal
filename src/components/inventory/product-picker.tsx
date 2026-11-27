"use client";

import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { forwardRef, useState } from "react";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { num } from "@/lib/format";
import type { Product } from "@/lib/queries/products";
import { cn } from "@/lib/utils";

type StockMap = Map<string, { qty: number | null }> | undefined;

/**
 * Searchable item picker: type part of the name, code or brand, Enter picks.
 * With onCreate, a typed name that does not exist can be added as a new item.
 */
export const ProductPicker = forwardRef<
  HTMLButtonElement,
  {
    products: Product[] | undefined;
    stock?: StockMap;
    value?: string | null;
    onPick: (p: Product) => void;
    onCreate?: (name: string) => void;
    placeholder?: string;
    className?: string;
    /** Show only items whose stock is tracked. */
    trackedOnly?: boolean;
    open?: boolean;
    onOpenChange?: (o: boolean) => void;
  }
>(function ProductPicker({ products, stock, value, onPick, onCreate, placeholder = "Choose an item", className, trackedOnly, open, onOpenChange }, ref) {
  const [own, setOwn] = useState(false);
  const [q, setQ] = useState("");
  const isOpen = open ?? own;
  const setOpen = (o: boolean) => {
    setOwn(o);
    onOpenChange?.(o);
    if (!o) setQ("");
  };
  const list = (products ?? []).filter((p) => p.active && (!trackedOnly || p.track_stock));
  const selected = list.find((p) => p.id === value) ?? (products ?? []).find((p) => p.id === value);

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          ref={ref}
          type="button"
          className={cn(
            "flex h-8 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-2.5 text-left text-sm transition-colors outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30",
            className,
          )}
        >
          <span className={cn("min-w-0 flex-1 truncate", !selected && "text-muted-foreground")}>{selected ? selected.name : placeholder}</span>
          {selected ? <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{selected.sku}</span> : null}
          <ChevronsUpDown className="size-3.5 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(92vw,26rem)] p-0" align="start">
        <Command
          filter={(itemValue, search) => {
            if (itemValue.startsWith("__create")) return 1;
            const words = search.toLowerCase().split(/\s+/).filter(Boolean);
            const hay = itemValue.toLowerCase();
            return words.every((w) => hay.includes(w)) ? 1 : 0;
          }}
        >
          <CommandInput placeholder="Type name, code or brand" value={q} onValueChange={setQ} />
          <CommandList className="max-h-80">
            <CommandEmpty>{onCreate ? "No item with that name." : "Nothing found."}</CommandEmpty>
            <CommandGroup>
              {list.map((p) => {
                const s = stock?.get(p.id);
                return (
                  <CommandItem
                    key={p.id}
                    value={`${p.name} ${p.sku} ${p.brand ?? ""} ${p.model ?? ""} ${p.id}`}
                    onSelect={() => {
                      onPick(p);
                      setOpen(false);
                    }}
                  >
                    <Check className={cn("size-3.5", p.id === value ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{p.name}</span>
                      <span className="block truncate font-mono text-[11px] text-muted-foreground">
                        {p.sku}
                        {p.brand ? ` · ${p.brand}` : ""}
                      </span>
                    </span>
                    {p.track_stock && stock ? (
                      <span className={cn("tabular shrink-0 text-xs", Number(s?.qty ?? 0) <= 0 ? "text-destructive" : "text-muted-foreground")}>
                        {num(Number(s?.qty ?? 0))} {p.unit}
                      </span>
                    ) : null}
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {onCreate && q.trim() ? (
              <CommandGroup forceMount>
                <CommandItem
                  forceMount
                  value={`__create ${q}`}
                  onSelect={() => {
                    onCreate(q.trim());
                    setOpen(false);
                  }}
                >
                  <Plus className="size-3.5" /> Add new item &ldquo;{q.trim()}&rdquo;
                </CommandItem>
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
});
