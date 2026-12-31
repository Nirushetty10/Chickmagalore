import { prisma } from "../../database/prisma.js";
import { roadDistances } from "../distance/index.js";
import { planDistricts, placeScope } from "./districts.js";
import { haversineKm } from "./planner.js";
import { bestSlot, diversify, rank, score, type Visit, type Wishes } from "./suggest.js";
import { ASSUMED_VISIT, dateOf } from "./schedule.js";
import type { SuggestBody } from "./trips.schemas.js";

const MAX_RESULTS = 5;
/** Only the best few by straight line are measured by road, to stay within the routing limit. */
const SHORTLIST = 15;
type Point = { lat: number; lng: number };
const point = (x: { latitude: unknown; longitude: unknown }): Point | null =>
  x.latitude === null || x.longitude === null ? null : { lat: Number(x.latitude), lng: Number(x.longitude) };
const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const clock = (t: string | null) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);
const estimate = (a: Point, b: Point) => Math.round((haversineKm(a, b) * 1.3 * 60) / 40);
const visit = (p: { latitude: unknown; longitude: unknown; openingTime: string | null; closingTime: string | null; visitMinutes: number | null }): Visit<Point> =>
  ({ at: point(p), open: clock(p.openingTime), close: clock(p.closingTime), visit: p.visitMinutes ?? ASSUMED_VISIT });
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export async function suggest(input: SuggestBody, today = new Date()) {
  const added = input.placeIds.length
    ? await prisma.attraction.findMany({ where: { id: { in: input.placeIds }, status: "PUBLISHED" }, select: { id: true, name: true, latitude: true, longitude: true, openingTime: true, closingTime: true, visitMinutes: true, destination: { select: { slug: true } } } })
    : [];
  const districts = planDistricts(input.districts, added.map((a) => a.destination.slug));
  const places = await prisma.attraction.findMany({
    where: { status: "PUBLISHED", excludeFromPlanner: false, id: { notIn: input.placeIds }, ...placeScope(districts, []) },
    select: { id: true, slug: true, name: true, area: true, featured: true, tags: true, latitude: true, longitude: true, visitMinutes: true, accessNote: true, closedDays: true, openingTime: true, closingTime: true, familyFriendly: true, effort: true, bestMonths: true, lastVerifiedAt: true },
    orderBy: { name: "asc" },
    take: 500,
  });

  const byId = new Map(added.map((a) => [a.id, a]));
  const dayPlaces = input.day.stops.flatMap((id) => byId.get(id) ?? []);
  const day = dayPlaces.map(visit);
  const previous = input.day.from ? byId.get(input.day.from) : undefined;
  const from = (previous && point(previous)) || input.start;
  const end = input.day.number === input.days ? input.start : null;

  const date = dateOf(input.startDate, input.day.number);
  const weekday = date ? DAY_CODES[new Date(`${date}T00:00:00Z`).getUTCDay()]! : null;
  const wishes: Wishes = { interests: input.interests, children: input.children, pace: input.pace, startDate: input.startDate, days: input.days, today };
  const open = places.filter((p) => !(weekday && p.closedDays.includes(weekday)));

  // First pass on straight-line estimates, then road times for the best few only.
  const shortlist = rank(open.flatMap((p) => {
    const slot = bestSlot(day, visit(p), from, end, estimate, input.start);
    // A pessimistic estimate must not rule a place out on its own, so misses stay in, unscored for route.
    return [{ ...p, score: score(p, wishes, slot?.extra ?? null) }];
  })).slice(0, SHORTLIST);

  const road = new Map<string, number>();
  const pair = (a: Point, b: Point) => `${a.lat},${a.lng}>${b.lat},${b.lng}`;
  const chain = [from, ...day.map((v) => v.at), end].filter((x): x is Point => !!x);
  const targets = shortlist.flatMap((p) => point(p) ?? []);
  for (const [i, a] of chain.entries()) {
    const tos = chain[i + 1] ? [chain[i + 1]!, ...targets] : targets;
    const found = await roadDistances(a, tos);
    tos.forEach((b, j) => {
      const m = found[j]?.minutes;
      // Taken to be the same in both directions.
      if (m !== null && m !== undefined) { road.set(pair(a, b), m); road.set(pair(b, a), m); }
    });
  }
  const minutes = (a: Point, b: Point) => road.get(pair(a, b)) ?? estimate(a, b);

  const fitting = shortlist.flatMap((p) => {
    const slot = bestSlot(day, visit(p), from, end, minutes, input.start);
    if (!slot) return [];
    const type = p.tags.find((t) => (input.interests as string[]).includes(t)) ?? p.tags[0] ?? null;
    return [{ ...p, slot, type, score: score(p, wishes, slot.extra) }];
  });

  const items = diversify(fitting, MAX_RESULTS).map((p) => {
    const { position, extra } = p.slot;
    const before = dayPlaces[position - 1]?.name;
    const after = dayPlaces[position]?.name;
    const where = before && after ? `between ${before} and ${after}` : before ? `after ${before}` : after ? `before ${after}` : "on this day";
    const reason = [
      p.type ? title(p.type) : "Place",
      extra === null ? `fits ${where}` : `adds about ${extra} min of driving ${where}`,
      p.openingTime && p.closingTime ? "open when you arrive" : "",
    ].filter(Boolean).join(", ");
    return { id: p.id, slug: p.slug, name: p.name, area: p.area, visitMinutes: p.visitMinutes, accessNote: p.accessNote, score: p.score, position, reason };
  });
  return { items };
}
