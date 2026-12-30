import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ places: [] as Record<string, unknown>[] }));
vi.mock("../src/database/prisma.js", () => ({
  prisma: {
    attraction: {
      findMany: async ({ where }: { where: { excludeFromPlanner?: boolean } }) =>
        db.places.filter((p) => where.excludeFromPlanner === undefined || p.excludeFromPlanner === where.excludeFromPlanner),
    },
    listing: { findMany: async () => [] },
    routeDistance: { findMany: async () => [], createMany: async () => ({}) },
  },
}));

import { generate } from "../src/modules/trip-planner/planner.service.js";

const ID = "11111111-1111-4111-8111-111111111111";
const place = (over = {}) => ({
  id: ID, slug: "falls", name: "Added Falls", area: null, latitude: 13.4, longitude: 75.7, visitMinutes: 60, tags: ["trekking"],
  accessNote: null, openingTime: "14:00", closingTime: "17:00", closedDays: ["MON"], excludeFromPlanner: false,
  destination: { name: "Chikmagalur", slug: "chikmagalur" }, ...over,
});
const request = (over = {}) => ({
  days: 1, adults: 2, children: 0, budget: null, travelStyle: "COMFORTABLE" as const, pace: "BALANCED" as const,
  interests: ["waterfalls" as const], accommodationType: null, transportPreference: null, startLocation: null,
  start: { name: "Chikmagalur", lat: 13.3161, lng: 75.772 }, startDate: "2027-01-05", districts: [], placeIds: [ID], ...over,
});

describe("generate passes the visitor's inputs to the planner", () => {
  beforeEach(() => { db.places = [place()]; });

  it("schedules an added place within its opening hours, with the start and date applied", async () => {
    const plan = await generate(request());
    expect(plan.days[0]!.date).toBe("2027-01-05");
    expect(plan.days[0]!.stops.map((s) => [s.place.name, s.arrival])).toEqual([["Added Falls", "14:00"]]);
    expect(plan.days[0]!.returnMinutes).not.toBeNull();
    expect(plan.warnings.join(" ")).not.toMatch(/No start|None of the published/);
  });

  it("gives a reason when the place is closed that day", async () => {
    const plan = await generate(request({ startDate: "2027-01-04" }));
    expect(plan.unplaced).toEqual([{ id: ID, name: "Added Falls", reason: "It is closed on every day of this trip." }]);
  });

  it("reports an added place that is excluded from planning", async () => {
    db.places = [place({ excludeFromPlanner: true })];
    const plan = await generate(request());
    expect(plan.unplaced).toEqual([{ id: ID, name: "Added Falls", reason: "It is not available for planning." }]);
  });
});
