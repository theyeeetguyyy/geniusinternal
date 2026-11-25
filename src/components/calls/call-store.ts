"use client";

import { useSyncExternalStore } from "react";

/**
 * Tracks a call started from the app (tap on a phone number) so that the
 * call sheet can pop up when the person comes back to the app, with the
 * call duration already estimated. Survives the browser being backgrounded.
 */
export type PendingCall = {
  leadId: string;
  name: string;
  phone: string;
  startedAt: number;
  /** Where the call was started (queue mode advances after logging). */
  source?: "queue" | "lead" | "list" | "tasks";
};

type State = { pending: PendingCall | null; sheetOpen: boolean; manual: boolean; returnedAt: number | null };

const KEY = "genius:pending-call";
let state: State = { pending: null, sheetOpen: false, manual: false, returnedAt: null };
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function persist() {
  try {
    if (state.pending) sessionStorage.setItem(KEY, JSON.stringify(state.pending));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
}

export function restorePendingCall() {
  if (state.pending) return;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return;
    const p = JSON.parse(raw) as PendingCall;
    // Forget calls older than 3 hours.
    if (Date.now() - p.startedAt < 3 * 3600_000) {
      state = { ...state, pending: p };
      emit();
    } else sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

const isPhone = () =>
  typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || /Android|iPhone|iPad/i.test(navigator.userAgent));

/** Dial on phones (sheet opens when they return); on laptops open the sheet straight away. */
export function startCall(call: Omit<PendingCall, "startedAt">) {
  state = { pending: { ...call, startedAt: Date.now() }, sheetOpen: !isPhone(), manual: !isPhone(), returnedAt: null };
  persist();
  emit();
  if (isPhone()) window.location.href = `tel:${call.phone}`;
}

/** Open the sheet to log a call made outside the app. */
export function logCallManually(call: Omit<PendingCall, "startedAt">) {
  state = { pending: { ...call, startedAt: Date.now() }, sheetOpen: true, manual: true, returnedAt: null };
  persist();
  emit();
}

export function openSheetIfPending() {
  if (state.pending && !state.sheetOpen) {
    state = { ...state, sheetOpen: true, returnedAt: Date.now() };
    emit();
  }
}

export function closeSheet(clear: boolean) {
  state = { pending: clear ? null : state.pending, sheetOpen: false, manual: false, returnedAt: clear ? null : state.returnedAt };
  persist();
  emit();
}

export function useCallState(): State {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => state,
    () => state,
  );
}

/** Listeners for "a call was logged" (queue advances, lists refresh). */
const loggedListeners = new Set<(leadId: string, source?: PendingCall["source"]) => void>();
export function onCallLogged(fn: (leadId: string, source?: PendingCall["source"]) => void) {
  loggedListeners.add(fn);
  return () => {
    loggedListeners.delete(fn);
  };
}
export function emitCallLogged(leadId: string, source?: PendingCall["source"]) {
  for (const fn of loggedListeners) fn(leadId, source);
}
