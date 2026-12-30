import { prisma } from "../../database/prisma.js";
import { roadDistances } from "../distance/index.js";
import { planDistricts, placeScope } from "./districts.js";
import { haversineKm } from "./planner.js";
import { closedThroughout, rank, score, type Wishes } from "./suggest.js";
import type { SuggestBody } from "./trips.schemas.js";

const MAX_RESULTS = 5;
/** Only the best few by straight line are measured by road, to stay within the routing limit. */
const SHORTLIST = 15;
type Point = { lat: number; lng: number };
const point = (x: { latitude: unknown; longitude: unknown }): Point | null =>
  x.latitude === null || x.longitude === null ? null : { lat: Number(x.latitude), lng: Number(x.longitude) };
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export async function suggest(input: SuggestBody, today = new Date()) {
  const added = input.placeIds.length
    ? await prisma.attraction.findMany({ where: { id: { in: input.placeIds }, status: "PUBLISHED" }, select: { id: true, name: true, latitude: true, longitude: true, destination: { select: { slug: true } } } })
    : [];
  const districts = planDistricts(input.districts, added.map((a) => a.destination.slug));
  const places = await prisma.attraction.findMany({
    where: { status: "PUBLISHED", excludeFromPlanner: false, id: { notIn: input.placeIds }, ...placeScope(districts, []) },
    select: { id: true, slug: true, name: true, area: true, featured: true, tags: true, latitude: true, longitude: true, visitMinutes: true, accessNote: true, closedDays: true, familyFriendly: true, effort: true, bestMonths: true, lastVerifiedAt: true },
    orderBy: { name: "asc" },
    take: 500,
  });

  // Distance is measured from the nearest added place, or from the start when nothing is added.
  const byId = new Map(added.map((a) => [a.id, a]));
  const ordered = input.placeIds.flatMap((id) => { const a = byId.get(id); const at = a && point(a); return a && at ? [{ at, name: a.name }] : []; });
  const anchors = ordered.length
    ? ordered.map((a, i) => ({ at: a.at, from: i === ordered.length - 1 ? "your last stop" : a.name }))
    : input.start ? [{ at: input.start, from: "your start point" }] : [];

  const wishes: Wishes = { interests: input.interests, children: input.children, pace: input.pace, startDate: input.startDate, days: input.days, today };
  const shortlist = rank(places.filter((p) => !closedThroughout(p, input.startDate, input.days)).map((p) => {
    const at = point(p);
    const near = at ? anchors.map((a) => ({ ...a, straight: haversineKm(a.at, at) })).sort((a, b) => a.straight - b.straight)[0] : undefined;
    return { ...p, at, near, score: score(p, wishes, near?.straight ?? null) };
  })).slice(0, SHORTLIST);

  const measured = new Map<string, { km: number; straightLine: boolean }>();
  for (const from of new Set(shortlist.flatMap((p) => (p.near ? [p.near.at] : [])))) {
    const group = shortlist.filter((p) => p.near?.at === from);
    const distances = await roadDistances(from, group.map((p) => p.at!));
    group.forEach((p, i) => measured.set(p.id, distances[i]!));
  }

  const items = rank(shortlist.map((p) => ({ ...p, score: score(p, wishes, measured.get(p.id)?.km ?? null) })))
    .slice(0, MAX_RESULTS)
    .map((p) => {
      const tag = p.tags.find((t) => (input.interests as string[]).includes(t)) ?? p.tags[0];
      const d = measured.get(p.id);
      const where = d && p.near ? `${d.km} km from ${p.near.from}${d.straightLine ? " (straight line)" : ""}` : "";
      return { id: p.id, slug: p.slug, name: p.name, area: p.area, visitMinutes: p.visitMinutes, accessNote: p.accessNote, score: p.score, reason: [tag ? title(tag) : "Place", where].filter(Boolean).join(", ") };
    });
  return { items };
}
