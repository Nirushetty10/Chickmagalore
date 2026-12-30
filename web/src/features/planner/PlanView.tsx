"use client";
import { useState } from "react";
import Link from "next/link";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { formatIndicativePrice } from "@/lib/price";
import { formatVisit, inr } from "@/lib/format";
import Button from "@mui/material/Button";
import { PlacesMap } from "@/components/ui/PlacesMap";
import { legText, mapPlaces, type TimedDay } from "./timeline";
import type { Plan, ServiceLite } from "./types";

const CARD = { p: 2.5, bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 2px 14px rgba(28,40,34,0.08)" } as const;

function Service({ s }: { s: ServiceLite }) {
  const price = formatIndicativePrice(s.priceFrom, s.priceBasis);
  return (
    <Box sx={{ py: 0.75 }}>
      <Typography component={Link} href={`/listings/${s.slug}`} sx={{ fontWeight: 600 }}>{s.name}</Typography>
      {s.verified && <Chip size="small" color="success" label="Verified by us" sx={{ ml: 1 }} />}
      <Typography variant="body2" color="text.secondary">{[s.subtype, s.area, price].filter(Boolean).join(" · ")}</Typography>
    </Box>
  );
}

/** Day tabs on the left, trip summary and estimate on the right. `actions` is the save/sign-in area. */
export function PlanView({ plan, actions, timeline, onMove, extra }: {
  plan: Plan;
  actions?: React.ReactNode;
  /** Recalculated times for the current order. */
  timeline?: TimedDay[];
  /** Shown under the day being viewed (its index). */
  extra?: (day: number) => React.ReactNode;
  /** Without it the plan is read-only. `to` null removes the stop. */
  onMove?: (day: number, index: number, to: { day: number; index?: number } | null) => void;
}) {
  const [day, setDay] = useState(0);
  const { estimate } = plan;
  const current = Math.min(day, plan.days.length - 1);
  const d = plan.days[current]!;
  const timed = timeline?.[current];
  const placeCount = plan.days.reduce((n, x) => n + x.stops.length, 0);
  const activityCount = plan.days.reduce((n, x) => n + x.activities.length, 0);

  return (
    <Stack spacing={3}>
      {plan.warnings.map((w) => <Alert key={w} severity="warning">{w}</Alert>)}
      {!!plan.unplaced?.length && (
        <Alert severity="error">
          <strong>These added places did not fit:</strong>
          {plan.unplaced.map((u) => <Box key={u.id}>{u.name}: {u.reason}</Box>)}
        </Alert>
      )}
      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) 340px" }, alignItems: "start" }}>
        <Box>
          <Tabs value={Math.min(day, plan.days.length - 1)} onChange={(_, v) => setDay(v)} variant="scrollable" aria-label="Itinerary days" sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}>
            {plan.days.map((x, i) => <Tab key={x.dayNumber} value={i} label={`Day ${x.dayNumber}`} />)}
          </Tabs>
          <Box component="section" aria-label={`Day ${d.dayNumber}`} sx={CARD}>
            <Typography variant="h5" component="h3" sx={{ mb: 1 }}>Day {d.dayNumber}</Typography>
            {d.stops.length === 0 && <Typography color="text.secondary">Nothing scheduled: a free day.</Typography>}
            {d.stops.map((s, i) => {
              // Matched by id, so times from the previous order are never shown against the wrong place.
              const t = timed?.stops[i]?.placeId === s.place.id ? timed.stops[i] : undefined;
              const leg = t ? legText(t) : s.distanceFromPreviousKm === null ? "" : s.driveMinutes != null ? `${s.distanceFromPreviousKm} km · ${s.driveMinutes} min drive` : `≈ ${s.distanceFromPreviousKm} km in a straight line`;
              const arrival = t ? t.arrival : s.arrival;
              return (
              <Box key={s.place.id} sx={{ display: "flex", gap: 2, py: 1.25 }}>
                <Box aria-hidden sx={{ width: 30, height: 30, borderRadius: "50%", bgcolor: "primary.main", color: "#fff", display: "grid", placeItems: "center", fontWeight: 700, flexShrink: 0 }}>{i + 1}</Box>
                <Box>
                  {leg && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{leg}</Typography>}
                  <Typography sx={{ fontWeight: 600 }}><Link href={`/places/${s.place.slug}`}>{s.place.name}</Link></Typography>
                  <Typography variant="body2" color="text.secondary">{[arrival && `Arrive ${arrival}`, s.place.area, s.visitMinutes ? `${formatVisit(s.visitMinutes)}${s.assumedVisit ? " (assumed)" : ""}` : s.place.visitMinutes ? `about ${formatVisit(s.place.visitMinutes)}` : "visit time not stated"].filter(Boolean).join(" · ")}</Typography>
                  {t ? t.warnings.map((w) => <Typography key={w} variant="body2" sx={{ color: "warning.dark" }}>Warning: {w}</Typography>)
                    : s.place.accessNote && <Typography variant="body2" sx={{ color: "warning.dark" }}>Note: {s.place.accessNote}</Typography>}
                  {onMove && (
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.5 }}>
                      <Button size="small" aria-label={`Move ${s.place.name} up`} disabled={i === 0} onClick={() => onMove(current, i, { day: current, index: i - 1 })}>Up</Button>
                      <Button size="small" aria-label={`Move ${s.place.name} down`} disabled={i === d.stops.length - 1} onClick={() => onMove(current, i, { day: current, index: i + 1 })}>Down</Button>
                      <Button size="small" aria-label={`Move ${s.place.name} to the earlier day`} disabled={current === 0} onClick={() => onMove(current, i, { day: current - 1 })}>Earlier day</Button>
                      <Button size="small" aria-label={`Move ${s.place.name} to the later day`} disabled={current === plan.days.length - 1} onClick={() => onMove(current, i, { day: current + 1 })}>Later day</Button>
                      <Button size="small" color="error" aria-label={`Remove ${s.place.name}`} onClick={() => onMove(current, i, null)}>Remove</Button>
                    </Box>
                  )}
                </Box>
              </Box>
              );
            })}
            {timed?.home ? <Typography variant="body2" color="text.secondary">Drive back to your start: {[legText(timed.home), `arrive ${timed.home.arrival}`].filter(Boolean).join(" · ")}</Typography>
              : !timed && d.returnMinutes != null && <Typography variant="body2" color="text.secondary">Then drive back to your start.</Typography>}
            {timed?.warnings.map((w) => <Alert key={w} severity="warning" sx={{ mt: 1 }}>{w}</Alert>)}
            {timed?.stay && <Typography variant="body2" sx={{ mt: 1.5 }}>Suggested stay for the night: <Link href={`/listings/${timed.stay.slug}`}>{timed.stay.name}</Link>{legText(timed.stay) && ` · ${legText(timed.stay)}`}</Typography>}
            {d.activities.length > 0 && (
              <Box sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: "divider" }}>
                <Typography variant="subtitle2">Guided activities nearby</Typography>
                {d.activities.map((a) => <Service key={a.id} s={a} />)}
              </Box>
            )}
          </Box>
          {extra?.(current)}
        </Box>

        <Stack spacing={3}>
          {mapPlaces(timed).length > 0 && <PlacesMap places={mapPlaces(timed)} numbered route height={320} />}
          <Box component="section" aria-label="Trip summary" sx={CARD}>
            <Typography variant="h6" component="h3">Trip summary</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{plan.days.length} {plan.days.length === 1 ? "day" : "days"}</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", textAlign: "center", mb: 2 }}>
              {([["Places", placeCount], ["Stays", plan.stays.length], ["Transport", plan.transport.length], ["Experiences", activityCount]] as const).map(([label, n]) => (
                <Box key={label}><Typography variant="h5" component="p">{n}</Typography><Typography variant="caption" color="text.secondary">{label}</Typography></Box>
              ))}
            </Box>
            <Box component="section" aria-label="Estimated cost">
              <Typography variant="subtitle2">Estimated cost (priced items only)</Typography>
              {estimate.lines.length === 0 && <Typography variant="body2" color="text.secondary">No suggested provider has a usable price, so nothing could be estimated.</Typography>}
              {estimate.lines.map((l) => <Stack key={l.label} direction="row" justifyContent="space-between" spacing={1}><Typography variant="body2">{l.label}</Typography><Typography variant="body2">{inr(l.amount)}</Typography></Stack>)}
              {estimate.lines.length > 0 && <Stack direction="row" justifyContent="space-between" sx={{ mt: 1, pt: 1, borderTop: 1, borderColor: "divider" }}><Typography fontWeight={700}>Known costs</Typography><Typography fontWeight={700}>{inr(estimate.knownTotal)}</Typography></Stack>}
              <Typography variant="body2" sx={{ mt: 1 }}><strong>Not included:</strong> {estimate.unknowns.join("; ")}.</Typography>
              {estimate.budget.status !== "no_budget" && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  {estimate.budget.status === "over_known_costs"
                    ? `The known costs are already ${inr(Math.abs(estimate.budget.difference ?? 0))} over your ${inr(estimate.budget.amount ?? 0)} budget.`
                    : `The known costs leave ${inr(estimate.budget.difference ?? 0)} of your ${inr(estimate.budget.amount ?? 0)} budget for everything not included.`}
                </Typography>
              )}
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>Indicative only. Nothing is booked from this planner.</Typography>
            </Box>
            {actions && <Box sx={{ mt: 2 }}>{actions}</Box>}
          </Box>
          <Box component="section" aria-label="Assumptions" sx={CARD}>
            <Typography variant="subtitle2" gutterBottom>How this plan was made</Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{plan.assumptions.map((a) => <li key={a}><Typography variant="body2" color="text.secondary">{a}</Typography></li>)}</Box>
          </Box>
        </Stack>
      </Box>

      {(plan.stays.length > 0 || plan.transport.length > 0) && (
        <Box component="section" aria-label="Recommended for your trip" sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
          {plan.stays.length > 0 && <Box component="section" aria-label="Stay suggestions" sx={CARD}><Typography variant="h6" component="h3">Places to stay</Typography>{plan.stays.map((s) => <Service key={s.id} s={s} />)}</Box>}
          {plan.transport.length > 0 && <Box component="section" aria-label="Transport suggestions" sx={CARD}><Typography variant="h6" component="h3">Getting around</Typography>{plan.transport.map((s) => <Service key={s.id} s={s} />)}</Box>}
        </Box>
      )}
    </Stack>
  );
}
