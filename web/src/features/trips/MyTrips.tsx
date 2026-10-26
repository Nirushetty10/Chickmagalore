"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import Map from "@mui/icons-material/Map";
import { EmptyState } from "@/components/EmptyState";
import { AccountLayout } from "@/features/account/AccountLayout";
import { api, toApiError } from "@/services/api";
import { BUCKET_LABEL, tripBucket, type Bucket } from "./tripBuckets";

interface Row {
  id: string; title: string; days: number; adults: number; children: number; startDate: string | null; updatedAt: string;
  counts: { places: number; stays: number; transport: number; activities: number };
  _count: { enquiries: number };
}
type Filter = "all" | Bucket;

export function MyTrips() {
  return <AccountLayout title="Saved Trips" subtitle="Your travel plans, all in one place."><List /></AccountLayout>;
}

function List() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const q = useQuery({ queryKey: ["trips"], queryFn: async () => (await api.get<{ items: Row[] }>("/trips")).data.items });
  const del = useMutation({ mutationFn: async (id: string) => api.delete(`/trips/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["trips"] }) });

  const rows = useMemo(() => q.data ?? [], [q.data]);
  const counts = useMemo(() => ({ all: rows.length, upcoming: rows.filter((r) => tripBucket(r.startDate) === "upcoming").length, past: rows.filter((r) => tripBucket(r.startDate) === "past").length, undated: rows.filter((r) => tripBucket(r.startDate) === "undated").length }), [rows]);
  const shown = rows.filter((r) => (filter === "all" || tripBucket(r.startDate) === filter) && r.title.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={2}>
        <Typography variant="h4" component="h2">My Saved Trips ({counts.all})</Typography>
        <TextField size="small" label="Search trips" value={search} onChange={(e) => setSearch(e.target.value)} />
      </Stack>
      <Stack direction="row" gap={1} flexWrap="wrap" role="group" aria-label="Filter trips">
        {([["all", "All Trips"], ["upcoming", "Upcoming"], ["past", "Past"], ["undated", "No date set"]] as const).map(([k, label]) => (
          <Chip key={k} clickable label={`${label} (${counts[k]})`} color={filter === k ? "primary" : "default"} aria-pressed={filter === k} onClick={() => setFilter(k)} />
        ))}
      </Stack>
      {q.isPending && <Skeleton variant="rounded" height={200} />}
      {q.error && <Alert severity="error">{toApiError(q.error).message}</Alert>}
      {del.isError && <Alert severity="error">{toApiError(del.error).message}</Alert>}
      {q.data && shown.length === 0 && <EmptyState title={rows.length === 0 ? "No saved trips yet" : "No trips match"} hint={rows.length === 0 ? "Build an itinerary and save it to find it here." : "Try another filter or search."} />}
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", xl: "repeat(3, 1fr)" } }}>
        {shown.map((t) => <TripCard key={t.id} t={t} busy={del.isPending} onDelete={() => { if (window.confirm(`Delete "${t.title}"?`)) del.mutate(t.id); }} />)}
      </Box>
      <Box sx={{ p: 3, borderRadius: 4, bgcolor: "secondary.light", display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}>
        <Map color="primary" sx={{ fontSize: 40 }} aria-hidden />
        <Box sx={{ flex: 1, minWidth: 220 }}><Typography variant="h6" component="h3">Plan a New Trip</Typography><Typography variant="body2" color="text.secondary">Choose your interests and we will suggest a day-by-day itinerary.</Typography></Box>
        <Button component={Link} href="/plan-your-trip" variant="contained" endIcon={<ArrowForward />}>Create New Trip</Button>
      </Box>
    </Stack>
  );
}

function TripCard({ t, busy, onDelete }: { t: Row; busy: boolean; onDelete: () => void }) {
  const bucket = tripBucket(t.startDate);
  const c = t.counts;
  const parts = [[c.places, "Places"], [c.stays, "Stays"], [c.transport, "Transport"], [c.activities, "Experiences"]].filter(([n]) => (n as number) > 0);
  return (
    <Box sx={{ bgcolor: "background.paper", borderRadius: 4, overflow: "hidden", boxShadow: "0 2px 14px rgba(28,40,34,0.08)", display: "flex", flexDirection: "column" }}>
      <Box sx={{ height: 84, p: 1.5, background: "linear-gradient(135deg,#BFE3CB 0%,#5E9A7C 60%,#1F5A40 100%)" }}>
        <Chip size="small" label={BUCKET_LABEL[bucket]} sx={{ bgcolor: "secondary.main", color: "primary.dark", fontWeight: 600 }} />
      </Box>
      <Box sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1, flex: 1 }}>
        <Typography variant="h6" component="h3">{t.title}</Typography>
        <Typography variant="body2" color="text.secondary">{t.days} {t.days === 1 ? "Day" : "Days"} · {t.adults + t.children} {t.adults + t.children === 1 ? "Traveler" : "Travelers"}</Typography>
        <Stack direction="row" gap={0.75} flexWrap="wrap">
          {parts.length === 0 ? <Typography variant="caption" color="text.secondary">Empty itinerary</Typography> : parts.map(([n, label]) => <Chip key={label as string} size="small" label={`${n} ${label}`} sx={{ bgcolor: "#F2F0E8" }} />)}
        </Stack>
        <Box sx={{ mt: "auto", pt: 1, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
          <Typography variant="caption" color="text.secondary">{t.startDate ? `Starts ${new Date(t.startDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : `Modified ${new Date(t.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`}</Typography>
          <Stack direction="row" spacing={0.5}>
            <Button color="error" size="small" disabled={busy} onClick={onDelete}>Delete</Button>
            <Button component={Link} href={`/my-trips/${t.id}`} variant="contained" size="small" endIcon={<ArrowForward />}>View Trip</Button>
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}
