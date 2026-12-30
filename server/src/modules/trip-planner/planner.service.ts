import { prisma } from "../../database/prisma.js";
import { estimateTravel, generatePlan, type PlannerListing, type PlannerPlace, type ServiceCategory } from "./planner.js";
import { listingScope, placeScope, planDistricts } from "./districts.js";
import { roadDistances } from "../distance/index.js";
import type { Spot, Travel } from "./schedule.js";
import type { GenerateBody } from "./trips.schemas.js";

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const CATEGORIES: ServiceCategory[] = ["stays", "transport", "activities"];

/** Loads only publicly visible data, so a generated plan can never include hidden or excluded items. */
export async function generate(input: GenerateBody) {
  const added = input.placeIds.length
    ? await prisma.attraction.findMany({ where: { id: { in: input.placeIds }, status: "PUBLISHED" }, select: { id: true, name: true, destination: { select: { slug: true } } } })
    : [];
  const districts = planDistricts(input.districts, added.map((a) => a.destination.slug));
  const [attractions, listings] = await Promise.all([
    prisma.attraction.findMany({
      where: { status: "PUBLISHED", excludeFromPlanner: false, ...placeScope(districts, input.placeIds) },
      select: { id: true, slug: true, name: true, area: true, latitude: true, longitude: true, visitMinutes: true, tags: true, accessNote: true, openingTime: true, closingTime: true, closedDays: true, destination: { select: { name: true } } },
      orderBy: { name: "asc" },
      take: 300,
    }),
    prisma.listing.findMany({
      where: { status: "APPROVED", pausedAt: null, category: { slug: { in: CATEGORIES } }, ...listingScope(districts) },
      select: { id: true, slug: true, name: true, subtype: true, area: true, priceFrom: true, priceBasis: true, capacity: true, verifiedAt: true, category: { select: { slug: true } } },
      orderBy: { name: "asc" },
      take: 500,
    }),
  ]);

  const places: PlannerPlace[] = attractions.map((a) => ({ id: a.id, slug: a.slug, name: a.name, area: a.area, lat: num(a.latitude), lng: num(a.longitude), visitMinutes: a.visitMinutes, tags: a.tags, accessNote: a.accessNote, openingTime: a.openingTime, closingTime: a.closingTime, closedDays: a.closedDays }));
  const services: PlannerListing[] = listings.map((l) => ({
    id: l.id, slug: l.slug, name: l.name, category: l.category.slug as ServiceCategory, subtype: l.subtype, area: l.area,
    priceFrom: num(l.priceFrom), priceBasis: l.priceBasis, capacity: l.capacity, verified: l.verifiedAt !== null,
  }));
  // First pass chooses the order; road figures are then fetched for those legs and the day is re-timed.
  const legs = new Map<string, { km: number; minutes: number }>();
  const asked = new Map<string, [Spot, Spot]>();
  const travel: Travel = (a, b) => {
    const key = `${a.id}>${b.id}`;
    const road = legs.get(key);
    if (road) return { ...road, known: true };
    if (a.lat !== null && b.lat !== null) asked.set(key, [a, b]);
    return estimateTravel(a, b);
  };
  const build = () => generatePlan(
    { days: input.days, adults: input.adults, children: input.children, budget: input.budget, travelStyle: input.travelStyle, pace: input.pace, interests: input.interests, accommodationType: input.accommodationType, transportPreference: input.transportPreference, start: input.start, startDate: input.startDate, placeIds: input.placeIds },
    places,
    services,
    travel,
  );
  const byId = new Map(attractions.map((a) => [a.id, a]));
  const startSpot = input.start ? { id: "start", ...input.start } : null;
  if (startSpot) {
    const located = places.filter((p) => p.lat !== null && p.lng !== null);
    const distances = await roadDistances({ lat: startSpot.lat, lng: startSpot.lng }, located.map((p) => ({ lat: p.lat!, lng: p.lng! })));
    located.forEach((p, i) => {
      const d = distances[i];
      if (!d || d.minutes === null) return;
      // The way back is taken to be the same as the way there.
      legs.set(`start>${p.id}`, { km: d.km, minutes: d.minutes });
      legs.set(`${p.id}>start`, { km: d.km, minutes: d.minutes });
    });
  }
  const first = build();
  const chain = [startSpot, ...first.days.flatMap((d) => d.stops.map((s) => asked.size && byId.has(s.place.id) ? { id: s.place.id, name: s.place.name, lat: s.place.lat, lng: s.place.lng } : null)), startSpot];
  await Promise.all(chain.slice(1).map(async (to, i) => {
    const from = chain[i];
    if (!from || !to || from.lat === null || from.lng === null || to.lat === null || to.lng === null) return;
    const [d] = await roadDistances({ lat: from.lat, lng: from.lng }, [{ lat: to.lat, lng: to.lng }]);
    if (d && d.minutes !== null) legs.set(`${from.id}>${to.id}`, { km: d.km, minutes: d.minutes });
  }));
  const plan = build();
  // Name the districts the plan actually visits, for the saved trip's title.
  const nameOf = new Map(attractions.map((a) => [a.id, a.destination?.name]));
  const names = [...new Set(plan.days.flatMap((d) => d.stops.map((s) => nameOf.get(s.place.id))).filter((n): n is string => !!n))];
  // An added place that could not be loaded is still reported. Unpublished places are never named.
  const unavailable = [...new Set(input.placeIds)]
    .filter((id) => !byId.has(id))
    .map((id) => ({ id, name: added.find((a) => a.id === id)?.name ?? "A place you added", reason: "It is not available for planning." }));
  return { ...plan, unplaced: [...plan.unplaced, ...unavailable], districts: names };
}
