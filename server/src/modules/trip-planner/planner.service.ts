import { prisma } from "../../database/prisma.js";
import { generatePlan, type PlannerListing, type PlannerPlace, type ServiceCategory } from "./planner.js";
import type { GenerateBody } from "./trips.schemas.js";

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const CATEGORIES: ServiceCategory[] = ["stays", "transport", "activities"];

/** Loads only publicly visible data, so a generated plan can never include hidden or excluded items. */
export async function generate(input: GenerateBody) {
  const [attractions, listings] = await Promise.all([
    prisma.attraction.findMany({
      where: { status: "PUBLISHED", excludeFromPlanner: false },
      select: { id: true, slug: true, name: true, area: true, latitude: true, longitude: true, visitMinutes: true, tags: true, accessNote: true },
      orderBy: { name: "asc" },
      take: 300,
    }),
    prisma.listing.findMany({
      where: { status: "APPROVED", pausedAt: null, category: { slug: { in: CATEGORIES } } },
      select: { id: true, slug: true, name: true, subtype: true, area: true, priceFrom: true, priceBasis: true, capacity: true, verifiedAt: true, category: { select: { slug: true } } },
      orderBy: { name: "asc" },
      take: 500,
    }),
  ]);

  const places: PlannerPlace[] = attractions.map((a) => ({ id: a.id, slug: a.slug, name: a.name, area: a.area, lat: num(a.latitude), lng: num(a.longitude), visitMinutes: a.visitMinutes, tags: a.tags, accessNote: a.accessNote }));
  const services: PlannerListing[] = listings.map((l) => ({
    id: l.id, slug: l.slug, name: l.name, category: l.category.slug as ServiceCategory, subtype: l.subtype, area: l.area,
    priceFrom: num(l.priceFrom), priceBasis: l.priceBasis, capacity: l.capacity, verified: l.verifiedAt !== null,
  }));
  return generatePlan(
    { days: input.days, adults: input.adults, children: input.children, budget: input.budget, travelStyle: input.travelStyle, pace: input.pace, interests: input.interests, accommodationType: input.accommodationType, transportPreference: input.transportPreference },
    places,
    services,
  );
}
