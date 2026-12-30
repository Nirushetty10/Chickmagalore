import { describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ trips: vi.fn(), update: vi.fn(), log: vi.fn(), places: [] as unknown[] }));
vi.mock("../src/database/prisma.js", () => {
  const prisma = {
    trip: { findMany: db.trips, updateMany: db.update }, auditLog: { create: db.log },
    attraction: { findMany: async () => db.places }, listing: { findMany: async () => [] },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(prisma),
  };
  return { prisma };
});
vi.mock("../src/modules/distance/index.js", () => ({
  roadDistances: async (_from: unknown, tos: unknown[]) => tos.map(() => ({ km: 175, minutes: 210, straightLine: false })),
}));

import { listReadyPlans, setReady } from "../src/modules/trip-planner/ready.service.js";
import { generate } from "../src/modules/trip-planner/planner.service.js";

describe("ready-made plans", () => {
  it("lists only admins' featured trips and drops empty ones", async () => {
    db.trips.mockResolvedValue([
      { id: "a", title: "Weekend", days: 1, itinerary: [{ dayNumber: 1, stops: [{ attraction: { id: "p" } }] }] },
      { id: "b", title: "Empty", days: 1, itinerary: [{ dayNumber: 1, stops: [] }] },
    ]);
    expect((await listReadyPlans()).map((t) => t.id)).toEqual(["a"]);
    expect(db.trips.mock.calls[0]![0].where).toMatchObject({ featuredAt: { not: null }, user: { roles: { some: { role: "ADMIN" } } } });
  });
  it("lets an admin feature only their own trip", async () => {
    db.update.mockResolvedValue({ count: 0 });
    await expect(setReady("admin", "other", true)).rejects.toThrow("Trip not found");
    expect(db.update.mock.calls[0]![0].where).toEqual({ id: "other", userId: "admin" });
    expect(db.log).not.toHaveBeenCalled();
  });
});

describe("far start point", () => {
  it("uses road times for the first leg even when the straight-line estimate is over the limit", async () => {
    db.places = [{ id: "p", slug: "p", name: "Peak", area: null, latitude: 13.39, longitude: 75.72, visitMinutes: 60, tags: [], accessNote: null, openingTime: null, closingTime: null, closedDays: [], destination: { name: "Chikmagalur", slug: "chikmagalur" } }];
    const plan = await generate({ days: 2, adults: 2, children: 0, budget: null, travelStyle: "COMFORTABLE", pace: "BALANCED", interests: [], accommodationType: null, transportPreference: null, startLocation: null, start: { name: "Mysuru", lat: 12.2958, lng: 76.6394 }, startDate: null, districts: [], placeIds: [] });
    expect(plan.days.flatMap((d) => d.stops)).toHaveLength(1);
  });
});
