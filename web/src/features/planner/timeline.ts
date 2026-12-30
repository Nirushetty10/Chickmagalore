"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { distanceLabel } from "@/lib/distance";
import { api } from "@/services/api";

interface Leg { km: number | null; driveMinutes: number | null; straightLine: boolean }
export interface TimedStop extends Leg { placeId: string; slug: string | null; name: string | null; lat: number | null; lng: number | null; arrival: string | null; visitMinutes: number | null; assumedVisit: boolean; warnings: string[] }
export interface TimedDay { date: string | null; stops: TimedStop[]; home: (Leg & { arrival: string }) | null; stay: (Leg & { slug: string; name: string }) | null; warnings: string[] }
export interface TimelineRequest { start: { lat: number; lng: number } | null; startDate: string | null; days: string[][] }

/** The key holds the whole order, so every edit asks for fresh times. */
export function useTimeline(body: TimelineRequest | null) {
  return useQuery({
    queryKey: ["timeline", body],
    enabled: !!body,
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.post<{ days?: TimedDay[] }>("/trip-planner/timeline", body)).data.days ?? [],
  });
}

export const legText = (l: Leg) =>
  l.km === null ? "" : distanceLabel({ distanceKm: l.km, driveMinutes: l.driveMinutes, straightLine: l.straightLine } as Parameters<typeof distanceLabel>[0]);

export const mapPlaces = (day: TimedDay | undefined) =>
  (day?.stops ?? []).filter((s) => s.lat !== null && s.slug).map((s) => ({ id: s.placeId, slug: s.slug!, name: s.name!, latitude: String(s.lat), longitude: String(s.lng) }));

/** Moves or removes one stop, leaving the input untouched. `to` null removes it. */
export function moveItem<T>(days: T[][], day: number, index: number, to: { day: number; index?: number } | null): T[][] {
  const next = days.map((d) => [...d]);
  const [item] = next[day]!.splice(index, 1);
  if (to && item !== undefined) next[to.day]!.splice(to.index ?? next[to.day]!.length, 0, item);
  return next;
}
