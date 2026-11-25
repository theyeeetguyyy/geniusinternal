"use client";

import { AlertTriangle } from "lucide-react";
import { useSyncExternalStore } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Ask = { title: string; description?: string; confirmText?: string; destructive?: boolean };
type State = (Ask & { resolve: (ok: boolean) => void }) | null;

let state: State = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** await confirm({ title: "Delete this product?", destructive: true }) -> true / false */
export function confirm(ask: Ask): Promise<boolean> {
  return new Promise((resolve) => {
    state = { ...ask, resolve };
    emit();
  });
}

function close(ok: boolean) {
  state?.resolve(ok);
  state = null;
  emit();
}

/** Mounted once in the app shell. */
export function ConfirmHost() {
  const s = useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    () => state,
    () => null,
  );
  return (
    <AlertDialog open={Boolean(s)} onOpenChange={(o) => !o && close(false)}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            {s?.destructive ? <AlertTriangle className="size-4 text-destructive" /> : null}
            {s?.title}
          </AlertDialogTitle>
          {s?.description ? <AlertDialogDescription>{s.description}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => close(false)}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => close(true)}
            className={s?.destructive ? "bg-destructive text-white hover:bg-destructive/90" : undefined}
          >
            {s?.confirmText ?? "Confirm"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
