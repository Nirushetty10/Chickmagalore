"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import ArrowDownward from "@mui/icons-material/ArrowDownward";
import Close from "@mui/icons-material/Close";
import { RequireRole } from "@/features/admin/RequireRole";
import { api, toApiError } from "@/services/api";
import { STATUS_LABEL } from "@/features/enquiries/status";
import { PlacesMap } from "@/components/ui/PlacesMap";
import { legText, mapPlaces, useTimeline, type TimedDay, type TimedStop } from "@/features/planner/timeline";
import { formatVisit } from "@/lib/format";
import { Suggestions } from "@/features/planner/Suggestions";
import { stopHref, stopName } from "./TripDays";
import { KIND_LABEL, quotedTotal, type TripStop, type TripView } from "./tripTypes";

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export function TripEditor() {
  return <RequireRole role="TRAVELER"><Editor /></RequireRole>;
}

function Editor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const key = ["trip", id];
  const q = useQuery({ queryKey: key, retry: false, queryFn: async () => (await api.get<TripView>(`/trips/${id}`)).data });
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const run = useMutation({ mutationFn: async (fn: () => Promise<unknown>) => fn(), onSuccess: refresh });
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [mapDay, setMapDay] = useState(0);
  const times = useTimeline(q.data ? {
    start: q.data.startLat != null && q.data.startLng != null ? { lat: q.data.startLat, lng: q.data.startLng } : null,
    startDate: q.data.startDate?.slice(0, 10) ?? null,
    days: q.data.itinerary.map((d) => d.stops.filter(isTimed).map((s) => s.attraction!.id!)),
  } : null);

  if (q.isPending) return <Container sx={{ py: 4 }}><Skeleton variant="rounded" height={260} /></Container>;
  if (q.error) return <Container maxWidth="sm" sx={{ py: 4 }}><Alert severity="error">{toApiError(q.error).message}</Alert></Container>;
  const trip = q.data;
  const quotes = quotedTotal(trip.enquiries ?? []);
  const patchStop = (stopId: string, body: object) => run.mutate(() => api.patch(`/trips/${id}/itinerary-stops/${stopId}`, body));

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mb: 2 }}>
        <TextField size="small" label="Trip name" value={title ?? trip.title} onChange={(e) => setTitle(e.target.value)} onBlur={() => { if (title !== null && title.trim() && title !== trip.title) run.mutate(() => api.patch(`/trips/${id}`, { title: title.trim() })); }} sx={{ minWidth: 260 }} />
        <Button onClick={() => run.mutate(async () => { const r = await api.post<{ id: string }>(`/trips/${id}/duplicate`); router.push(`/my-trips/${r.data.id}`); })}>Duplicate</Button>
        <Button onClick={() => run.mutate(async () => { const r = await api.post<{ token: string }>(`/trips/${id}/share`, {}); setShareUrl(`${window.location.origin}/shared/${r.data.token}`); })}>Create share link</Button>
        <Button onClick={() => run.mutate(async () => { await api.delete(`/trips/${id}/share`); setShareUrl(null); })}>Turn off sharing</Button>
      </Stack>
      {run.isError && <Alert severity="error" sx={{ mb: 2 }}>{toApiError(run.error).message}</Alert>}
      {shareUrl && <Alert severity="success" sx={{ mb: 2 }}>Read-only link (shown once; anyone with it can view this itinerary): <strong>{shareUrl}</strong></Alert>}
      <Alert severity="info" sx={{ mb: 3 }}>This itinerary is a plan, not a booking. Use the enquiry form on a listing to ask providers; each reply is tracked below.</Alert>

      {times.isError && <Alert severity="warning" sx={{ mb: 2 }}>We couldn’t calculate the times. {toApiError(times.error).message}</Alert>}
      {trip.itinerary.some((d) => d.stops.some(isTimed)) && (
        <Box sx={{ mb: 3 }}>
          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 1 }} role="group" aria-label="Day shown on the map">
            {trip.itinerary.map((d, i) => <Chip key={d.id} label={`Day ${d.dayNumber} map`} clickable color={mapDay === i ? "primary" : "default"} aria-pressed={mapDay === i} onClick={() => setMapDay(i)} />)}
          </Stack>
          {mapPlaces(times.data?.[mapDay]).length > 0 ? <PlacesMap places={mapPlaces(times.data?.[mapDay])} numbered route height={320} /> : <Typography color="text.secondary">No mapped places on this day.</Typography>}
        </Box>
      )}

      {trip.itinerary.map((d, dayIndex) => (
        <Box key={d.id} component="section" aria-label={`Day ${d.dayNumber}`} sx={{ p: 2, mb: 2, border: 1, borderColor: "divider", borderRadius: 2 }}>
          <Typography variant="h6" component="h2">Day {d.dayNumber}</Typography>
          {d.stops.length === 0 && <Typography color="text.secondary">Nothing planned yet.</Typography>}
          {d.stops.map((s, i) => (
            <StopRow key={s.id} timed={timedFor(times.data?.[dayIndex]?.stops, d.stops, s)} stop={s} first={i === 0} last={i === d.stops.length - 1} day={d.dayNumber} days={trip.days} busy={run.isPending}
              onMove={(body) => patchStop(s.id, body)} onRemove={() => run.mutate(() => api.delete(`/trips/${id}/itinerary-stops/${s.id}`))} index={i} />
          ))}
          <DaySummary day={times.data?.[dayIndex]} />
          <AddStop tripId={id} dayNumber={d.dayNumber} onAdded={refresh} />
        </Box>
      ))}

      {trip.itinerary[mapDay] && (
        <Box sx={{ mb: 2 }}>
          {/* Adds to the day chosen for the map. */}
          <Suggestions
            day={trip.itinerary[mapDay].dayNumber}
            busy={run.isPending}
            onAdd={(s) => {
              // The slot is counted in places; other items (stays, notes) keep their own rows.
              const stops = trip.itinerary[mapDay]!.stops;
              const next = stops.filter(isTimed)[s.position ?? -1];
              run.mutate(() => api.post(`/trips/${id}/itinerary-stops`, { dayNumber: trip.itinerary[mapDay]!.dayNumber, kind: "PLACE", attractionId: s.id, ...(next && { position: stops.indexOf(next) }) }));
            }}
            request={{
              day: {
                number: trip.itinerary[mapDay].dayNumber,
                stops: trip.itinerary[mapDay].stops.filter(isTimed).map((s) => s.attraction!.id!),
                from: trip.itinerary.slice(0, mapDay).flatMap((d) => d.stops.filter(isTimed)).at(-1)?.attraction?.id ?? null,
              },
              interests: trip.interests ?? [],
              children: trip.children,
              pace: trip.pace ?? "BALANCED",
              days: trip.days,
              startDate: trip.startDate?.slice(0, 10) ?? null,
              start: trip.startLat != null && trip.startLng != null ? { lat: trip.startLat, lng: trip.startLng } : null,
              placeIds: trip.itinerary.flatMap((d) => d.stops.flatMap((s) => (s.attraction?.id ? [s.attraction.id] : []))),
            }}
          />
        </Box>
      )}

      <Typography variant="h6" component="h2" sx={{ mt: 3 }}>Enquiries for this trip</Typography>
      {(trip.enquiries ?? []).length === 0 && <Typography color="text.secondary">None yet. Send an enquiry from a listing while signed in to see it here.</Typography>}
      {(trip.enquiries ?? []).map((e) => (
        <Stack key={e.reference} component={Link} href={`/enquiries/${e.reference}`} direction="row" justifyContent="space-between" sx={{ py: 1, textDecoration: "none", color: "inherit" }}>
          <span>{e.listing.name} <Typography component="span" variant="caption">({e.reference})</Typography></span>
          <span>{e.quotes[0] ? `${inr(Number(e.quotes[0].amount))} quoted · ` : ""}<Chip size="small" label={STATUS_LABEL[e.status] ?? e.status} /></span>
        </Stack>
      ))}
      {quotes.count > 0 && <Typography variant="body2" sx={{ mt: 1 }}>Quotes received so far total {inr(quotes.total)} across {quotes.count} provider{quotes.count === 1 ? "" : "s"}. Quotes are offers, not confirmed bookings.</Typography>}
    </Container>
  );
}

const isTimed = (s: TripStop) => s.kind === "PLACE" && s.available && !!s.attraction?.id;
/** Times cover places only, in order. Matched by id so a stale answer is never shown on the wrong row. */
function timedFor(timed: TimedStop[] | undefined, stops: TripStop[], stop: TripStop) {
  if (!isTimed(stop)) return undefined;
  const t = timed?.[stops.filter(isTimed).indexOf(stop)];
  return t?.placeId === stop.attraction!.id ? t : undefined;
}

function DaySummary({ day }: { day?: TimedDay }) {
  if (!day) return null;
  return (
    <Box sx={{ mt: 1 }}>
      {day.home && <Typography variant="body2" color="text.secondary">Drive back to your start: {[legText(day.home), `arrive ${day.home.arrival}`].filter(Boolean).join(" · ")}</Typography>}
      {day.warnings.map((w) => <Alert key={w} severity="warning" sx={{ mt: 1 }}>{w}</Alert>)}
      {day.stay && <Typography variant="body2" sx={{ mt: 1 }}>Suggested stay for the night: <Link href={`/listings/${day.stay.slug}`}>{day.stay.name}</Link>{legText(day.stay) && ` · ${legText(day.stay)}`}</Typography>}
    </Box>
  );
}

function StopRow({ timed, stop, index, first, last, day, days, busy, onMove, onRemove }: { timed?: TimedStop; stop: TripStop; index: number; first: boolean; last: boolean; day: number; days: number; busy: boolean; onMove: (b: object) => void; onRemove: () => void }) {
  const href = stopHref(stop);
  return (
    <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.5} sx={{ py: 0.5, opacity: stop.available ? 1 : 0.6 }}>
      <Chip size="small" label={KIND_LABEL[stop.kind]} />
      <Box sx={{ flex: 1, minWidth: 180 }}>
        {href && stop.available ? <Link href={href}>{stopName(stop)}</Link> : <span>{stopName(stop)}</span>}
        {!stop.available && <Typography variant="caption" color="error" sx={{ ml: 1 }}>No longer available</Typography>}
        {timed && <Typography variant="body2" color="text.secondary">{[legText(timed), `Arrive ${timed.arrival}`, timed.visitMinutes && `${formatVisit(timed.visitMinutes)}${timed.assumedVisit ? " (assumed)" : ""}`].filter(Boolean).join(" · ")}</Typography>}
        {timed?.warnings.map((w) => <Typography key={w} variant="body2" sx={{ color: "warning.dark" }}>Warning: {w}</Typography>)}
      </Box>
      <IconButton size="small" aria-label={`Move ${stopName(stop)} up`} disabled={busy || first} onClick={() => onMove({ position: index - 1 })}><ArrowUpward fontSize="small" /></IconButton>
      <IconButton size="small" aria-label={`Move ${stopName(stop)} down`} disabled={busy || last} onClick={() => onMove({ position: index + 1 })}><ArrowDownward fontSize="small" /></IconButton>
      <Button size="small" disabled={busy || day <= 1} onClick={() => onMove({ dayNumber: day - 1 })}>Earlier day</Button>
      <Button size="small" disabled={busy || day >= days} onClick={() => onMove({ dayNumber: day + 1 })}>Later day</Button>
      <IconButton size="small" aria-label={`Remove ${stopName(stop)}`} disabled={busy} onClick={onRemove}><Close fontSize="small" /></IconButton>
    </Stack>
  );
}

const KIND_SOURCE: Record<TripStop["kind"], { path: string; label: string }> = {
  PLACE: { path: "/places?pageSize=50", label: "Place" },
  STAY: { path: "/listings?category=stays&pageSize=50", label: "Stay" },
  TRANSPORT: { path: "/listings?category=transport&pageSize=50", label: "Transport" },
  ACTIVITY: { path: "/listings?category=activities&pageSize=50", label: "Activity" },
};

function AddStop({ tripId, dayNumber, onAdded }: { tripId: string; dayNumber: number; onAdded: () => void }) {
  const [kind, setKind] = useState<TripStop["kind"]>("PLACE");
  const [itemId, setItemId] = useState("");
  const options = useQuery({ queryKey: ["stop-options", kind], staleTime: 60_000, queryFn: async () => (await api.get<{ items: { id: string; slug: string; name: string }[] }>(KIND_SOURCE[kind].path)).data.items });
  const add = useMutation({
    mutationFn: async () => api.post(`/trips/${tripId}/itinerary-stops`, { dayNumber, kind, ...(kind === "PLACE" ? { attractionId: itemId } : { listingId: itemId }) }),
    onSuccess: () => { setItemId(""); onAdded(); },
  });
  const usable = options.data ?? [];
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.5 }}>
      <TextField select size="small" label="Add" value={kind} onChange={(e) => { setKind(e.target.value as TripStop["kind"]); setItemId(""); }} sx={{ minWidth: 130 }}>
        {(Object.keys(KIND_SOURCE) as TripStop["kind"][]).map((k) => <MenuItem key={k} value={k}>{KIND_SOURCE[k].label}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Choose" value={itemId} onChange={(e) => setItemId(e.target.value)} fullWidth disabled={usable.length === 0} helperText={options.data && usable.length === 0 ? "Nothing available to add" : " "}>
        {usable.map((o) => <MenuItem key={o.id} value={o.id}>{o.name}</MenuItem>)}
      </TextField>
      <Button variant="outlined" disabled={!itemId || add.isPending} onClick={() => add.mutate()}>Add</Button>
      {add.isError && <Alert severity="error">{toApiError(add.error).message}</Alert>}
    </Stack>
  );
}
