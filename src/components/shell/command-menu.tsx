"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, FilePlus2, FileText, Package, PhoneCall, User, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useAccess } from "@/lib/access";
import { inrShort, phoneDisplay } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import { NAV, navVisible } from "./nav";

const OPEN_EVENT = "genius:command-menu";
export const openCommandMenu = () => window.dispatchEvent(new Event(OPEN_EVENT));

/** Escape LIKE wildcards typed by the user. */
const likeSafe = (s: string) => s.toLowerCase().replace(/[%_\\]/g, (m) => `\\${m}`);

function useDebounced<T>(value: T, ms = 180) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const query = useDebounced(q.trim());
  const router = useRouter();
  const access = useAccess();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  const results = useQuery({
    queryKey: ["search", query],
    enabled: open && query.length >= 2,
    staleTime: 15_000,
    queryFn: async () => {
      const sb = supabaseBrowser();
      const pat = `%${likeSafe(query)}%`;
      const digits = query.replace(/\D/g, "");
      const [leads, quotes, products] = await Promise.all([
        sb.from("leads").select("id, name, phone, area, city, status")
          .or(digits.length >= 4 ? `search.ilike.${pat},phone.ilike.%${digits}%` : `search.ilike.${pat}`)
          .order("updated_at", { ascending: false }).limit(6),
        access.canAny("quotes.create", "quotes.view_all")
          ? sb.from("quotes").select("id, number, client_name, total, status").ilike("search", pat).order("updated_at", { ascending: false }).limit(5)
          : Promise.resolve({ data: [] as { id: string; number: string | null; client_name: string; total: number | null; status: string }[] }),
        sb.from("products").select("id, name, sku, brand").ilike("search", pat).eq("active", true).limit(5),
      ]);
      return { leads: leads.data ?? [], quotes: quotes.data ?? [], products: products.data ?? [] };
    },
  });

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };

  const navItems = NAV.flatMap((g) => g.items).filter((i) => navVisible(i, access));

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Search leads, quotes and products, or jump to a page">
      <CommandInput placeholder="Name, phone, quote number, product…" value={q} onValueChange={setQ} />
      <CommandList className="max-h-[min(70dvh,480px)]">
        <CommandEmpty>{query.length < 2 ? "Type at least 2 letters." : results.isFetching ? "Searching…" : "Nothing found."}</CommandEmpty>

        {results.data?.leads.length ? (
          <CommandGroup heading="Leads">
            {results.data.leads.map((l) => (
              <CommandItem key={l.id} value={`lead-${l.id}-${l.name}-${l.phone}`} onSelect={() => go(`/leads/${l.id}`)}>
                <User />
                <span className="truncate">{l.name}</span>
                <span className="ml-2 truncate text-xs text-muted-foreground">
                  {phoneDisplay(l.phone)} {l.area ? `· ${l.area}` : ""}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {results.data?.quotes.length ? (
          <CommandGroup heading="Quotes">
            {results.data.quotes.map((x) => (
              <CommandItem key={x.id} value={`quote-${x.id}-${x.number}-${x.client_name}`} onSelect={() => go(`/quotes/${x.id}`)}>
                <FileText />
                <span className="font-mono text-xs">{x.number}</span>
                <span className="truncate">{x.client_name}</span>
                <span className="ml-auto text-xs text-muted-foreground">{inrShort(x.total)}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {results.data?.products.length ? (
          <CommandGroup heading="Products">
            {results.data.products.map((p) => (
              <CommandItem key={p.id} value={`product-${p.id}-${p.name}`} onSelect={() => go(`/inventory/${p.id}`)}>
                <Package />
                <span className="truncate">{p.name}</span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">{p.sku}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}

        {!query ? (
          <>
            <CommandGroup heading="Do">
              {access.can("leads.create") ? (
                <CommandItem value="new lead" onSelect={() => go("/leads?new=1")}>
                  <UserPlus /> New lead <CommandShortcut>N</CommandShortcut>
                </CommandItem>
              ) : null}
              <CommandItem value="start calling queue" onSelect={() => go("/queue")}>
                <PhoneCall /> Start calling
              </CommandItem>
              {access.can("quotes.create") ? (
                <CommandItem value="new quote" onSelect={() => go("/quotes?new=1")}>
                  <FilePlus2 /> New quote
                </CommandItem>
              ) : null}
              {access.can("inventory.purchase") ? (
                <CommandItem value="new purchase stock in" onSelect={() => go("/inventory/purchases/new")}>
                  <ArrowDownToLine /> New purchase (stock in)
                </CommandItem>
              ) : null}
              {access.can("inventory.adjust") ? (
                <CommandItem value="new sale material out" onSelect={() => go("/inventory/sales/new")}>
                  <ArrowUpFromLine /> New sale (material out)
                </CommandItem>
              ) : null}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Go to">
              {navItems.map((i) => (
                <CommandItem key={i.href} value={`go ${i.label}`} onSelect={() => go(i.href)}>
                  <i.icon /> {i.label}
                  {i.key ? <CommandShortcut>G {i.key.toUpperCase()}</CommandShortcut> : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        ) : null}
      </CommandList>
    </CommandDialog>
  );
}
