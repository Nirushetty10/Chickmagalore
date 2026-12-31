"use client";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { api } from "@/services/api";

export interface Suggestion { id: string; slug: string; name: string; area: string | null; visitMinutes: number | null; accessNote: string | null; reason: string; position?: number }
export interface SuggestRequest {
  interests: string[]; children: number; pace: string; days: number; startDate: string | null;
  start: { lat: number; lng: number } | null;
  /** Already in the plan, in order: never suggested again. */
  placeIds: string[];
  districts?: string[];
  day: { number: number; stops: string[]; from: string | null };
}

export function Suggestions({ request, day, onAdd, busy = false }: { request: SuggestRequest; day: number; onAdd: (s: Suggestion) => void; busy?: boolean }) {
  const q = useQuery({
    queryKey: ["suggestions", request],
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.post<{ items?: Suggestion[] }>("/trip-planner/suggestions", request)).data.items ?? [],
  });
  if (q.isError) return <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>Suggestions couldn’t be loaded.</Typography>;
  const items = (q.data ?? []).filter((s) => !request.placeIds.includes(s.id));
  if (!items.length) return q.data ? <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>Nothing else fits into day {day}.</Typography> : null;
  return (
    <Box component="section" aria-label="Suggested places" sx={{ mt: 2, p: 2.5, bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 2px 14px rgba(28,40,34,0.08)" }}>
      <Typography variant="h6" component="h3">You could also add</Typography>
      {items.map((s) => (
        <Box key={s.id} sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, py: 1 }}>
          <Box sx={{ flex: 1, minWidth: 180 }}>
            <Typography component={Link} href={`/places/${s.slug}`} sx={{ fontWeight: 600 }}>{s.name}</Typography>
            <Typography variant="body2" color="text.secondary">{s.reason}</Typography>
          </Box>
          <Button size="small" variant="outlined" disabled={busy} aria-label={`Add ${s.name} to day ${day}`} onClick={() => onAdd(s)}>Add to day {day}</Button>
        </Box>
      ))}
    </Box>
  );
}
