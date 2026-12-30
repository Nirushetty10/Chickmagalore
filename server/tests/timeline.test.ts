import { describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ places: [] as unknown[], stays: [] as unknown[] }));
vi.mock("../src/database/prisma.js", () => ({
  prisma: {
    attraction: { findMany: async () => db.places },
    listing: { findMany: async () => db.stays },
    routeDistance: { findMany: async () => [], createMany: async () => ({}) },
  },
}));

import { timeline } from "../src/modules/trip-planner/timeline.js";

const place = (id: string, over = {}) => ({ id, slug: id, name: id, latitude: 13.3, longitude: 75.7, visitMinutes: 60, openingTime: null, closingTime: null, closedDays: [], accessNote: null, excludeFromPlanner: false, ...over });

describe("timeline", () => {
  it("keeps the chosen order and recalculates when it changes", async () => {
    db.places = [place("a"), place("b", { openingTime: "11:00", visitMinutes: null })];
    const first = await timeline({ start: null, startDate: null, days: [["a", "b"]] });
    expect(first.days[0]!.stops.map((s) => [s.placeId, s.arrival])).toEqual([["a", "08:00"], ["b", "11:00"]]);
    expect(first.days[0]!.stops[1]!.assumedVisit).toBe(true);
    const swapped = await timeline({ start: null, startDate: null, days: [["b", "a"]] });
    expect(swapped.days[0]!.stops.map((s) => [s.placeId, s.arrival])).toEqual([["b", "11:00"], ["a", "12:00"]]);
  });

  it("puts each warning on the stop it affects", async () => {
    db.places = [place("open"), place("shut", { closedDays: ["MON"], closingTime: "08:30" })];
    const { days } = await timeline({ start: null, startDate: "2027-01-04", days: [["open", "shut"]] });
    expect(days[0]!.stops[0]!.warnings).toEqual([]);
    expect(days[0]!.stops[1]!.warnings).toEqual(["Closed on this day of the week.", "You would arrive after it closes at 08:30."]);
  });

  it("suggests the stay nearest the last stop for nights only, and adds the drive home", async () => {
    db.places = [place("a"), place("b")];
    db.stays = [{ slug: "far", name: "Far", latitude: 14, longitude: 76 }, { slug: "near", name: "Near", latitude: 13.31, longitude: 75.7 }];
    const { days } = await timeline({ start: { lat: 13.0, lng: 75.7 }, startDate: null, days: [["a"], ["b"]] });
    expect(days[0]!.stay?.slug).toBe("near");
    expect(days[1]!.stay).toBeNull();
    expect(days[0]!.home).toBeNull();
    expect(days[1]!.home).not.toBeNull();
  });

  it("flags a place that is no longer published without naming it", async () => {
    db.places = [];
    const { days } = await timeline({ start: null, startDate: null, days: [["gone"]] });
    expect(days[0]!.stops[0]).toMatchObject({ name: null, arrival: null });
  });
});
