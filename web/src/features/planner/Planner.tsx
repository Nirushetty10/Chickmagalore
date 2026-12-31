"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { readPicked, togglePicked } from "@/features/plan/selection";
import { START_POINTS } from "@/lib/start-points";
import { readyToPlan, type ReadyPlan } from "./ready";
import { StartFields } from "./StartFields";
import { DISTRICTS } from "@/lib/districts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { INTERESTS, plannerFormSchema, plannerPayload, type PlannerFormValues, type PlannerPayload } from "@/schemas/planner";
import { api, toApiError } from "@/services/api";
import { useAuth } from "@/features/auth/useAuth";
import AutoAwesome from "@mui/icons-material/AutoAwesome";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import Edit from "@mui/icons-material/EditCalendar";
import Explore from "@mui/icons-material/Explore";
import Share from "@mui/icons-material/Share";
import TravelExplore from "@mui/icons-material/TravelExplore";
import { PageHero } from "@/components/ui/PageHero";
import { HeroPoints } from "@/components/ui/SidePanels";
import { tagLabel } from "@/lib/categories";
import { PlanView } from "./PlanView";
import { moveItem, useTimeline } from "./timeline";
import { Suggestions, type Suggestion } from "./Suggestions";
import { planToTripPayload, stashPlan, takeStashedPlan } from "./saveTrip";
import type { Plan } from "./types";

const DEFAULTS_BASE: PlannerFormValues = { days: "2", adults: "2", children: "0", budget: "", travelStyle: "COMFORTABLE", pace: "BALANCED", interests: [], accommodationType: "", transportPreference: "", startLocation: "" };

/** Values handed over from the home-page search (?days=&adults=&interests=a,b&autostart=1). Invalid values are ignored. */
export function defaultsFromParams(sp: { get(k: string): string | null }): PlannerFormValues {
  const int = (k: string, min: number, max: number, fallback: string) => { const v = sp.get(k); return v && /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max ? v : fallback; };
  const wanted = (sp.get("interests") ?? "").split(",").filter(Boolean);
  const start = START_POINTS.find((c) => c.name === sp.get("from"));
  const date = sp.get("date") ?? "";
  return { ...DEFAULTS_BASE, children: int("children", 0, 20, DEFAULTS_BASE.children), ...(start && { startLocation: start.name, startLat: String(start.lat), startLng: String(start.lng) }), ...(/^\d{4}-\d{2}-\d{2}$/.test(date) && { startDate: date }), days: int("days", 1, 14, DEFAULTS_BASE.days), adults: int("adults", 1, 20, DEFAULTS_BASE.adults), interests: INTERESTS.filter((i) => wanted.includes(i)) };
}

export function Planner() {
  const router = useRouter();
  const sp = useSearchParams();
  const { user } = useAuth();
  const [result, setResult] = useState<{ prefs: PlannerPayload; plan: Plan } | null>(null);
  const defaults = useMemo(() => defaultsFromParams(sp), [sp]);
  const form = useForm<PlannerFormValues>({ resolver: zodResolver(plannerFormSchema), defaultValues: defaults });
  const { register, control, handleSubmit, formState: { errors } } = form;
  const started = useRef(false);

  const generate = useMutation({
    mutationFn: async (v: PlannerFormValues) => {
      const prefs = plannerPayload(v);
      return { prefs, plan: (await api.post<Plan>("/trip-planner/generate", readPicked().length ? { ...prefs, placeIds: readPicked().map((p) => p.id) } : prefs)).data };
    },
    onSuccess: (r) => { setResult(r); setEdited(false); },
  });
  // True once the visitor changes the order: the generator's general warnings may no longer hold.
  const [edited, setEdited] = useState(false);
  const times = useTimeline(result && {
    start: result.prefs.start ? { lat: result.prefs.start.lat, lng: result.prefs.start.lng } : null,
    startDate: result.prefs.startDate ?? null,
    days: result.plan.days.map((d) => d.stops.map((s) => s.place.id)),
  });
  const move = (day: number, index: number, to: { day: number; index?: number } | null) => {
    if (!result) return;
    const removed = result.plan.days[day]!.stops[index]!.place;
    // A removed place also leaves "my plan", so generating again does not bring it back.
    if (!to && readPicked().some((p) => p.id === removed.id)) togglePicked(removed);
    const stops = moveItem(result.plan.days.map((d) => d.stops), day, index, to);
    setResult({ ...result, plan: { ...result.plan, days: result.plan.days.map((d, i) => ({ ...d, stops: stops[i]! })) } });
    setEdited(true);
  };
  const addSuggestion = (day: number, s: Suggestion) => {
    if (!result) return;
    if (!readPicked().some((p) => p.id === s.id)) togglePicked(s);
    const added = { place: s, distanceFromPreviousKm: null };
    setResult({ ...result, plan: { ...result.plan, days: result.plan.days.map((d, i) => (i === day ? { ...d, stops: [...d.stops.slice(0, s.position ?? d.stops.length), added, ...d.stops.slice(s.position ?? d.stops.length)] } : d)), unplaced: result.plan.unplaced?.filter((u) => u.id !== s.id) } });
    setEdited(true);
  };
  const save = useMutation({
    mutationFn: async () => (await api.post<{ id: string }>("/trips", planToTripPayload(result!.prefs, result!.plan))).data,
    onSuccess: (t) => router.push(`/my-trips/${t.id}`),
  });

  // Restore a plan kept across sign-in; otherwise run straight away when arriving from the home search.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const stashed = takeStashedPlan();
    const ready = sp.get("ready");
    if (stashed) setResult(stashed);
    else if (ready) void api.get<{ items: ReadyPlan[] }>("/ready-plans").then(({ data }) => {
      const found = data.items.find((r) => r.id === ready);
      if (!found) return;
      setResult({ prefs: plannerPayload({ ...defaults, days: String(found.days) }), plan: readyToPlan(found) });
    }).catch(() => {});
    else if (sp.get("autostart") === "1") void handleSubmit((v) => generate.mutate(v))();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const f = (n: keyof PlannerFormValues) => ({ ...register(n), error: !!errors[n], helperText: errors[n]?.message as string | undefined });

  return (
    <>
      <PageHero
        size="md"
        overlap
        eyebrow="Free · No account needed"
        title="Trip Planner"
        subtitle="Create a Karnataka itinerary from the places and providers published here, with every assumption shown."
        aside={
          <Box sx={{ p: 2.5, borderRadius: 4, bgcolor: "rgba(10,45,30,.55)", border: "1px solid rgba(255,255,255,.25)", backdropFilter: "blur(6px)" }}>
            <Typography variant="h5" component="h2" sx={{ mb: 1 }}>Explore Karnataka <Box component="span" sx={{ color: "secondary.main" }}>Your Way</Box></Typography>
            {["Places grouped by distance", "Providers published on this site", "Transparent assumptions and costs", "No booking, just planning"].map((t) => (
              <Box key={t} sx={{ display: "flex", gap: 1, alignItems: "center", py: 0.4 }}><CheckCircleOutline sx={{ fontSize: 18 }} aria-hidden /><Typography variant="body2">{t}</Typography></Box>
            ))}
          </Box>
        }
      >
        <HeroPoints items={[
          { icon: <AutoAwesome fontSize="small" />, title: "Personalised itinerary", text: "Based on your interests" },
          { icon: <TravelExplore fontSize="small" />, title: "Real local data", text: "Places and providers here" },
          { icon: <Edit fontSize="small" />, title: "Flexible and editable", text: "Customise once saved" },
          { icon: <Share fontSize="small" />, title: "Save and share", text: "Keep a link to your plan" },
        ]} />
      </PageHero>

      <Container maxWidth="lg" sx={{ mt: { xs: -7, md: -8 }, position: "relative", zIndex: 1, pb: 6 }}>
        <Box component="form" noValidate onSubmit={handleSubmit((v) => generate.mutate(v))} aria-label="Trip preferences" sx={{ bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 10px 40px rgba(20,40,30,0.18)", p: { xs: 2, md: 3 }, display: "grid", gap: 2 }}>
          {generate.isError && <Alert severity="error">{toApiError(generate.error).message}</Alert>}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField label="Days" fullWidth {...f("days")} />
            <TextField label="Adults" fullWidth {...f("adults")} />
            <TextField label="Children" fullWidth {...f("children")} />
            <TextField label="Total budget (INR, optional)" fullWidth {...f("budget")} />
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <Controller name="travelStyle" control={control} render={({ field }) => (
              <TextField select label="Style" fullWidth {...field}><MenuItem value="BUDGET">Budget</MenuItem><MenuItem value="COMFORTABLE">Comfortable</MenuItem><MenuItem value="PREMIUM">Premium</MenuItem></TextField>
            )} />
            <Controller name="districts" control={control} render={({ field }) => (
              <TextField select fullWidth label="Districts" helperText="Choose where the plan should stay" {...field} value={field.value ?? []}
                slotProps={{ select: { multiple: true } }}>
                {DISTRICTS.map((d) => <MenuItem key={d.slug} value={d.slug}>{d.name}</MenuItem>)}
              </TextField>
            )} />
            <Controller name="pace" control={control} render={({ field }) => (
              <TextField select label="Pace" fullWidth {...field}><MenuItem value="RELAXED">Relaxed (2 places a day)</MenuItem><MenuItem value="BALANCED">Balanced (3)</MenuItem><MenuItem value="PACKED">Packed (4)</MenuItem></TextField>
            )} />
            <Controller name="transportPreference" control={control} render={({ field }) => (
              <TextField select label="Transport" fullWidth {...field}><MenuItem value="">No preference</MenuItem><MenuItem value="OWN_VEHICLE">My own vehicle</MenuItem><MenuItem value="HIRED">Hire a vehicle</MenuItem></TextField>
            )} />
          </Stack>
          <Controller name="interests" control={control} render={({ field }) => (
            <div role="group" aria-label="Interests">
              <Typography variant="subtitle2" gutterBottom>Interests (select any)</Typography>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {INTERESTS.map((i) => {
                  const on = field.value.includes(i);
                  return <Chip key={i} label={tagLabel(i)} color={on ? "primary" : "default"} variant={on ? "filled" : "outlined"} clickable aria-pressed={on} onClick={() => field.onChange(on ? field.value.filter((x) => x !== i) : [...field.value, i])} />;
                })}
              </Stack>
            </div>
          )} />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField label="Preferred stay type (e.g. homestay, resort)" fullWidth {...f("accommodationType")} />
            <StartFields form={form} />
          </Stack>
          <Button type="submit" variant="contained" size="large" startIcon={<Explore />} disabled={generate.isPending} sx={{ justifySelf: { sm: "start" } }}>{generate.isPending ? "Planning…" : "Generate Itinerary"}</Button>
        </Box>

        {generate.isPending && <Skeleton variant="rounded" height={200} sx={{ mt: 4 }} />}
        {result && (
          <Box sx={{ mt: 5 }} aria-live="polite">
            <Typography variant="h4" component="h2" sx={{ mb: 2 }}>Your suggested itinerary</Typography>
            {times.isError && <Alert severity="warning" sx={{ mb: 2 }}>We couldn’t recalculate the times. {toApiError(times.error).message}</Alert>}
            <PlanView
              plan={edited ? { ...result.plan, warnings: [] } : result.plan}
              timeline={times.data}
              onMove={move}
              extra={(day) => (
                <Suggestions
                  day={day + 1}
                  busy={result.plan.days[day]!.stops.length >= 12}
                  onAdd={(s) => addSuggestion(day, s)}
                  request={{
                    day: {
                      number: day + 1,
                      stops: result.plan.days[day]!.stops.map((s) => s.place.id),
                      from: result.plan.days.slice(0, day).flatMap((d) => d.stops).at(-1)?.place.id ?? null,
                    },
                    interests: result.prefs.interests,
                    children: result.prefs.children,
                    pace: result.prefs.pace,
                    days: result.prefs.days,
                    startDate: result.prefs.startDate ?? null,
                    start: result.prefs.start ? { lat: result.prefs.start.lat, lng: result.prefs.start.lng } : null,
                    // Added places that did not fit count as added too; the last scheduled stop stays last.
                    placeIds: [...(result.plan.unplaced ?? []).map((u) => u.id), ...result.plan.days.flatMap((d) => d.stops.map((s) => s.place.id))],
                    ...(result.prefs.districts && { districts: result.prefs.districts }),
                  }}
                />
              )}
              actions={
                <Stack spacing={1}>
                  {save.isError && <Alert severity="error">{toApiError(save.error).message}</Alert>}
                  {user ? (
                    <Button variant="contained" size="large" disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Saving…" : "Save this trip"}</Button>
                  ) : (
                    <Alert severity="info" action={<Button component={Link} href="/login?next=/plan-your-trip" onClick={() => stashPlan(result.prefs, result.plan)}>Sign in to save</Button>}>
                      Create a free account to save, edit and share this itinerary. Your plan will be waiting when you come back.
                    </Alert>
                  )}
                </Stack>
              }
            />
          </Box>
        )}
      </Container>
    </>
  );
}
