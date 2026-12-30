import { describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ all: [] as Record<string, unknown>[], wheres: [] as unknown[] }));
vi.mock("../src/database/prisma.js", () => ({
  prisma: {
    attraction: {
      findMany: async ({ where }: { where: { id?: { in?: string[]; notIn?: string[] } } }) => {
        db.wheres.push(where);
        return db.all.filter((p) => (where.id?.in ? where.id.in.includes(p.id as string) : !where.id?.notIn?.includes(p.id as string)));
      },
    },
    routeDistance: { findMany: async () => [], createMany: async () => ({}) },
  },
}));

import { closedThroughout, rank, score, type Candidate, type Wishes } from "../src/modules/trip-planner/suggest.js";
import { suggest } from "../src/modules/trip-planner/suggest.service.js";

const blank: Candidate = { id: "x", name: "X", featured: false, tags: [], closedDays: [], familyFriendly: null, effort: null, visitMinutes: null, bestMonths: [], lastVerifiedAt: null };
const wishes: Wishes = { interests: ["waterfalls", "coffee"], children: 1, pace: "RELAXED", startDate: "2027-01-04", days: 1, today: new Date("2026-12-30T00:00:00Z") };
const s = (over: Partial<Candidate>, km: number | null = null, w: Partial<Wishes> = {}) => score({ ...blank, ...over }, { ...wishes, ...w }, km);

describe("scoring rules", () => {
  it("gives unknown data no points", () => expect(s({})).toBe(0));
  it("scores interests up to 40", () => {
    expect(s({ tags: ["waterfalls"] })).toBe(20);
    expect(s({ tags: ["waterfalls", "coffee"] })).toBe(40);
  });
  it("scores closeness up to 30", () => {
    expect(s({}, 0)).toBe(30);
    expect(s({}, 30)).toBe(15);
    expect(s({}, 90)).toBe(0);
  });
  it("scores group, pace and season up to 20", () => {
    expect(s({ familyFriendly: true })).toBe(7);
    expect(s({ familyFriendly: true }, null, { children: 0 })).toBe(0);
    expect(s({ effort: "EASY" })).toBe(6);
    expect(s({ effort: "HARD" })).toBe(0);
    expect(s({ visitMinutes: 60 }, null, { pace: "PACKED" })).toBe(6);
    expect(s({ bestMonths: [1] })).toBe(7);
  });
  it("scores verification within six months as 10", () => {
    expect(s({ lastVerifiedAt: new Date("2026-09-01") })).toBe(10);
    expect(s({ lastVerifiedAt: new Date("2026-01-01") })).toBe(0);
  });
  it("treats a place as closed only when shut on every trip day", () => {
    expect(closedThroughout({ closedDays: ["MON"] }, "2027-01-04", 1)).toBe(true);
    expect(closedThroughout({ closedDays: ["MON"] }, "2027-01-04", 2)).toBe(false);
    expect(closedThroughout({ closedDays: ["MON"] }, null, 1)).toBe(false);
  });
  it("breaks ties with featured, then name", () => {
    const item = (name: string, featured = false) => ({ name, featured, score: 1 });
    expect(rank([item("B"), item("C", true), item("A")]).map((x) => x.name)).toEqual(["C", "A", "B"]);
  });
});

describe("suggest", () => {
  const row = (id: string, over = {}) => ({ ...blank, id, slug: id, name: id, area: null, accessNote: null, latitude: 13.3, longitude: 75.7, destination: { slug: "chikmagalur" }, ...over });
  const body = { interests: ["waterfalls" as const], children: 0, pace: "BALANCED" as const, days: 1, startDate: "2027-01-04", start: null, placeIds: ["mine"], districts: [] };

  it("returns at most five, never added or closed places, scoped to the plan's district, with a reason", async () => {
    db.wheres = [];
    db.all = [row("mine"), row("shut", { closedDays: ["MON"] }), row("falls", { tags: ["waterfalls"], latitude: 13.35 }), ...["a", "b", "c", "d", "e"].map((id) => row(id))];
    const { items } = await suggest(body);
    expect(items).toHaveLength(5);
    expect(items.map((i) => i.id)).not.toContain("mine");
    expect(items.map((i) => i.id)).not.toContain("shut");
    expect(items[0]!.reason).toMatch(/^Waterfalls, [\d.]+ km from your last stop \(straight line\)$/);
    expect(db.wheres[1]).toMatchObject({ status: "PUBLISHED", excludeFromPlanner: false, OR: [{ destination: { slug: { in: ["chikmagalur"] } } }] });
  });
});
