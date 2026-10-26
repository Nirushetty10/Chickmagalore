/**
 * Deterministic, rule-based itinerary generator. Pure: no database, network or randomness, so the
 * same inputs always give the same plan. Anything we do not know is reported, never invented:
 * no live traffic, no availability, no travel times (only straight-line distance between stored
 * coordinates), no prices beyond provider-supplied indicative ones.
 *
 * NEEDS_CONFIRMATION: tuning constants below (places per day, 8h day cap) are sensible defaults, not researched values.
 */

export type TravelStyle = "BUDGET" | "COMFORTABLE" | "PREMIUM";
export type Pace = "RELAXED" | "BALANCED" | "PACKED";
export type ServiceCategory = "stays" | "transport" | "activities";

export interface PlannerPlace {
  id: string;
  slug: string;
  name: string;
  area: string | null;
  lat: number | null;
  lng: number | null;
  /** Minutes at the place; null when not sourced. */
  visitMinutes: number | null;
  tags: string[];
  accessNote: string | null;
}

export interface PlannerListing {
  id: string;
  slug: string;
  name: string;
  category: ServiceCategory;
  subtype: string | null;
  area: string | null;
  priceFrom: number | null;
  priceBasis: "PER_NIGHT" | "PER_DAY" | "PER_KM" | "PER_PERSON" | "PER_TRIP" | null;
  capacity: number | null;
  verified: boolean;
}

export interface PlanInput {
  days: number;
  adults: number;
  children: number;
  budget: number | null;
  travelStyle: TravelStyle;
  pace: Pace;
  interests: string[];
  accommodationType: string | null;
  /** "OWN_VEHICLE" skips transport suggestions and estimates; "HIRED" or null looks for providers. */
  transportPreference: "OWN_VEHICLE" | "HIRED" | null;
}

export interface PlanStop {
  place: PlannerPlace;
  /** Straight-line km from the previous stop; null when either coordinate is unknown. */
  distanceFromPreviousKm: number | null;
}

export interface PlanDay {
  dayNumber: number;
  stops: PlanStop[];
  /** Sum of stored visit durations only; places without a duration add nothing. */
  knownMinutes: number;
  unknownDurationCount: number;
  activities: PlannerListing[];
}

export interface CostLine {
  label: string;
  amount: number;
  basis: string;
  listingId: string | null;
}

export interface Plan {
  days: PlanDay[];
  stays: PlannerListing[];
  transport: PlannerListing[];
  selectedStayId: string | null;
  selectedTransportId: string | null;
  estimate: {
    currency: "INR";
    lines: CostLine[];
    knownTotal: number;
    /** Cost categories we could not price. The known total excludes these. */
    unknowns: string[];
    budget: { amount: number | null; status: "no_budget" | "within_known_costs" | "over_known_costs"; difference: number | null };
  };
  assumptions: string[];
  warnings: string[];
}

export const PLACES_PER_DAY: Record<Pace, number> = { RELAXED: 2, BALANCED: 3, PACKED: 4 };
export const MAX_DAY_MINUTES = 480;
const MAX_SUGGESTIONS = 3;
const ACTIVITIES_PER_DAY = 2;

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const hasCoords = (p: PlannerPlace): p is PlannerPlace & { lat: number; lng: number } => p.lat !== null && p.lng !== null;

function distanceKm(a: PlannerPlace, b: PlannerPlace): number | null {
  return hasCoords(a) && hasCoords(b) ? haversineKm(a, b) : null;
}

/** Internal ranking cost only (never shown): known distance, else same area, else far. */
function proximityCost(a: PlannerPlace, b: PlannerPlace): number {
  const d = distanceKm(a, b);
  if (d !== null) return d;
  return a.area && norm(a.area) === norm(b.area) ? 5 : 1000;
}

const byScoreThenName = (score: Map<string, number>) => (a: PlannerPlace, b: PlannerPlace) =>
  (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

function pickByStyle<T extends { priceFrom: number | null; name: string }>(items: T[], style: TravelStyle): T | null {
  const priced = items.filter((i) => i.priceFrom !== null).sort((a, b) => a.priceFrom! - b.priceFrom! || a.name.localeCompare(b.name));
  if (priced.length === 0) return null;
  if (style === "BUDGET") return priced[0]!;
  if (style === "PREMIUM") return priced[priced.length - 1]!;
  return priced[Math.floor((priced.length - 1) / 2)]!;
}

export function generatePlan(input: PlanInput, allPlaces: PlannerPlace[], allListings: PlannerListing[]): Plan {
  const assumptions: string[] = [
    "This is a suggested itinerary, not a reservation. Nothing is booked or held for you.",
    "Prices are indicative figures supplied by providers, not quotes; confirm with each provider.",
    "No live traffic, opening hours or availability are used.",
  ];
  const warnings: string[] = [];
  const travelers = input.adults + input.children;

  // ---- 1. eligible places, scored by interest overlap ----
  // The caller passes only published places that are not flagged excludeFromPlanner (a known restriction).
  const eligible = allPlaces;
  const interests = input.interests.map(norm);
  const score = new Map<string, number>();
  for (const p of eligible) {
    score.set(p.id, interests.length === 0 ? 1 : p.tags.map(norm).filter((t) => interests.includes(t)).length);
  }
  const matching = eligible.filter((p) => (score.get(p.id) ?? 0) > 0).sort(byScoreThenName(score));
  if (eligible.length === 0) warnings.push("No places are published yet, so there is nothing to schedule.");
  else if (matching.length === 0) warnings.push("None of the published places match your interests, so no places were scheduled.");

  const perDay = PLACES_PER_DAY[input.pace];
  const wanted = input.days * perDay;
  const chosen = matching.slice(0, wanted);
  if (matching.length > 0 && matching.length < wanted) {
    warnings.push(`Only ${matching.length} published place${matching.length === 1 ? "" : "s"} match your interests, so some time is left free.`);
  }
  if (matching.length > wanted) assumptions.push(`The ${input.pace.toLowerCase()} pace allows up to ${perDay} places a day; ${matching.length - wanted} more matching places were left out.`);

  // ---- 2. group into days: seed with the best place, then add nearest neighbours ----
  const target = chosen.length === 0 ? 0 : Math.min(perDay, Math.ceil(chosen.length / input.days));
  const remaining = [...chosen];
  const days: PlanDay[] = [];
  for (let d = 1; d <= input.days; d++) {
    const stops: PlanStop[] = [];
    let minutes = 0;
    if (remaining.length > 0 && target > 0) {
      const seed = remaining.shift()!;
      stops.push({ place: seed, distanceFromPreviousKm: null });
      minutes += seed.visitMinutes ?? 0;
      while (stops.length < target && remaining.length > 0) {
        const last = stops[stops.length - 1]!.place;
        const fits = remaining.filter((c) => minutes + (c.visitMinutes ?? 0) <= MAX_DAY_MINUTES);
        if (fits.length === 0) break;
        const next = [...fits].sort((a, b) => proximityCost(last, a) - proximityCost(last, b) || byScoreThenName(score)(a, b))[0]!;
        remaining.splice(remaining.indexOf(next), 1);
        const dist = distanceKm(last, next);
        stops.push({ place: next, distanceFromPreviousKm: dist === null ? null : Math.round(dist * 10) / 10 });
        minutes += next.visitMinutes ?? 0;
      }
    }
    days.push({ dayNumber: d, stops, knownMinutes: minutes, unknownDurationCount: stops.filter((s) => s.place.visitMinutes === null).length, activities: [] });
  }
  if (remaining.length > 0) warnings.push(`${remaining.length} matching place${remaining.length === 1 ? "" : "s"} did not fit within a ${MAX_DAY_MINUTES / 60}-hour day and were left out.`);

  const placed = days.flatMap((d) => d.stops.map((s) => s.place));
  if (placed.some((p) => p.visitMinutes === null)) assumptions.push("Some places have no stored visit duration, so their time is not counted towards the daily limit.");
  if (days.some((d) => d.stops.some((s) => s.distanceFromPreviousKm !== null))) {
    assumptions.push("Distances shown are straight-line between stored coordinates, not road distances. Travel time is not estimated because no routing service is configured.");
  } else if (placed.length > 1) {
    warnings.push("Distances and travel times are unknown because the places have no stored coordinates.");
  }
  if (placed.some((p) => p.accessNote)) warnings.push("Some places have access notes (permits, restrictions or weather dependence). Check them before you go.");
  const emptyDays = days.filter((d) => d.stops.length === 0).length;
  if (emptyDays > 0 && placed.length > 0) warnings.push(`${emptyDays} day${emptyDays === 1 ? " has" : "s have"} no scheduled places.`);

  // ---- 3. services (stays / transport / activities) ----
  const areas = new Set(placed.map((p) => norm(p.area)).filter(Boolean));
  const areaRank = (l: PlannerListing) => (l.area && areas.has(norm(l.area)) ? 0 : 1);
  const rank = (a: PlannerListing, b: PlannerListing) => areaRank(a) - areaRank(b) || Number(b.verified) - Number(a.verified) || a.name.localeCompare(b.name);
  const ofType = (cat: ServiceCategory, pref: string | null, label: string) => {
    const all = allListings.filter((l) => l.category === cat);
    if (!pref) return all;
    const hit = all.filter((l) => norm(l.subtype).includes(norm(pref)));
    if (hit.length === 0 && all.length > 0) warnings.push(`No ${label} matched "${pref}", so other options are shown.`);
    return hit.length > 0 ? hit : all;
  };

  const stayPool = input.days > 1 ? ofType("stays", input.accommodationType, "stays") : [];
  const stays = [...stayPool].sort(rank).slice(0, MAX_SUGGESTIONS);
  const transportPool = input.transportPreference === "OWN_VEHICLE" ? [] : ofType("transport", null, "transport");
  const transport = [...transportPool].sort(rank).slice(0, MAX_SUGGESTIONS);

  const usedActivities = new Set<string>();
  for (const day of days) {
    const dayAreas = new Set(day.stops.map((s) => norm(s.place.area)).filter(Boolean));
    day.activities = allListings
      .filter((l) => l.category === "activities" && l.area && dayAreas.has(norm(l.area)) && !usedActivities.has(l.id))
      .sort((a, b) => Number(b.verified) - Number(a.verified) || a.name.localeCompare(b.name))
      .slice(0, ACTIVITIES_PER_DAY);
    day.activities.forEach((a) => usedActivities.add(a.id));
  }

  // ---- 4. cost estimate: only from stored provider prices ----
  const lines: CostLine[] = [];
  const unknowns: string[] = ["Meals", "Entry fees and permits"];
  const nights = Math.max(0, input.days - 1);
  let selectedStay: PlannerListing | null = null;
  let selectedTransport: PlannerListing | null = null;

  if (input.days === 1) {
    assumptions.push("A one-day trip: no accommodation is included.");
  } else {
    selectedStay = pickByStyle(stays.filter((s) => s.priceBasis === "PER_NIGHT"), input.travelStyle);
    if (selectedStay) {
      const units = selectedStay.capacity ? Math.ceil(travelers / selectedStay.capacity) : 1;
      if (!selectedStay.capacity) assumptions.push("Capacity of the suggested stay is not stated, so one room or unit is assumed for your group.");
      lines.push({ label: `${selectedStay.name}: ${nights} night${nights === 1 ? "" : "s"} × ${units} unit${units === 1 ? "" : "s"}`, amount: selectedStay.priceFrom! * nights * units, basis: "PER_NIGHT", listingId: selectedStay.id });
      assumptions.push(`For the ${input.travelStyle.toLowerCase()} style the estimate uses the ${input.travelStyle === "BUDGET" ? "lowest" : input.travelStyle === "PREMIUM" ? "highest" : "middle"}-priced suggested stay ("from" price, which may vary by room and season).`);
    } else unknowns.push("Accommodation");
  }

  if (input.transportPreference === "OWN_VEHICLE") {
    assumptions.push("You will use your own vehicle; fuel and tolls are not estimated.");
    unknowns.push("Fuel and tolls");
  } else {
    selectedTransport = pickByStyle(transport.filter((t) => t.priceBasis === "PER_DAY" || t.priceBasis === "PER_TRIP"), input.travelStyle);
    if (selectedTransport) {
      const perDayBasis = selectedTransport.priceBasis === "PER_DAY";
      lines.push({ label: perDayBasis ? `${selectedTransport.name}: ${input.days} day${input.days === 1 ? "" : "s"}` : `${selectedTransport.name}: one trip`, amount: selectedTransport.priceFrom! * (perDayBasis ? input.days : 1), basis: selectedTransport.priceBasis!, listingId: selectedTransport.id });
    } else unknowns.push(transport.length > 0 ? "Transport (suggested providers do not state a per-day or per-trip price)" : "Transport");
  }

  const pricedActivities = days.flatMap((d) => d.activities).filter((a) => a.priceBasis === "PER_PERSON" || a.priceBasis === "PER_TRIP");
  for (const a of pricedActivities) {
    const people = a.priceBasis === "PER_PERSON" ? travelers : 1;
    lines.push({ label: `${a.name}${a.priceBasis === "PER_PERSON" ? `: ${travelers} traveler${travelers === 1 ? "" : "s"}` : ""}`, amount: a.priceFrom! * people, basis: a.priceBasis!, listingId: a.id });
  }
  if (pricedActivities.some((a) => a.priceBasis === "PER_PERSON") && input.children > 0) assumptions.push("Children are priced as adults because child prices are not stored.");
  if (days.some((d) => d.activities.length > 0) && days.flatMap((d) => d.activities).some((a) => a.priceFrom === null)) unknowns.push("Some suggested activities have no stated price");

  const knownTotal = Math.round(lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
  const budget: Plan["estimate"]["budget"] =
    input.budget === null
      ? { amount: null, status: "no_budget", difference: null }
      : { amount: input.budget, status: knownTotal > input.budget ? "over_known_costs" : "within_known_costs", difference: Math.round((input.budget - knownTotal) * 100) / 100 };
  if (input.budget !== null) assumptions.push("The budget comparison covers only the priced items above; the unpriced items listed under 'not included' will add to the total.");

  return {
    days,
    stays,
    transport,
    selectedStayId: selectedStay?.id ?? null,
    selectedTransportId: selectedTransport?.id ?? null,
    estimate: { currency: "INR", lines, knownTotal, unknowns, budget },
    assumptions,
    warnings,
  };
}
