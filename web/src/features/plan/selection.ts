"use client";
import { useSyncExternalStore } from "react";

/** Places added to the plan. Kept in this browser, so it survives reloads and sign-in. */
export interface Picked { id: string; slug: string; name: string }

const KEY = "k360.plan";
export const MAX_PICKED = 50; // the planner accepts up to 50
const EMPTY: Picked[] = [];
let cache: Picked[] | null = null;
const listeners = new Set<() => void>();

export const readPicked = (): Picked[] => {
  if (cache) return cache;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(raw) ? raw.filter((p): p is Picked => typeof p?.id === "string" && typeof p?.name === "string").slice(0, MAX_PICKED) : [];
  } catch {
    cache = [];
  }
  return cache;
};

export function togglePicked(place: Picked) {
  const now = readPicked();
  const next = now.some((p) => p.id === place.id) ? now.filter((p) => p.id !== place.id) : [...now, { id: place.id, slug: place.slug, name: place.name }].slice(0, MAX_PICKED);
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable: keep for this visit */ }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; l(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
};

export const usePicked = () => useSyncExternalStore(subscribe, readPicked, () => EMPTY);
