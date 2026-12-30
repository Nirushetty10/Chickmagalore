import { describe, it, expect } from "vitest";
import { generatePlan, haversineKm, MAX_DAY_MINUTES, type PlanInput, type PlannerListing, type PlannerPlace } from "../src/modules/trip-planner/planner.js";

const place = (id: string, over: Partial<PlannerPlace> = {}): PlannerPlace => ({ id, slug: id, name: id.toUpperCase(), area: null, lat: null, lng: null, visitMinutes: null, tags: [], accessNote: null, ...over });
const listing = (id: string, over: Partial<PlannerListing> = {}): PlannerListing => ({ id, slug: id, name: id.toUpperCase(), category: "stays", subtype: null, area: null, priceFrom: null, priceBasis: null, capacity: null, verified: false, ...over });
const input = (over: Partial<PlanInput> = {}): PlanInput => ({ days: 2, adults: 2, children: 0, budget: null, travelStyle: "COMFORTABLE", pace: "BALANCED", interests: [], accommodationType: null, transportPreference: null, ...over });
const ids = (plan: ReturnType<typeof generatePlan>) => plan.days.map((d) => d.stops.map((s) => s.place.id));

describe("haversineKm", () => {
  it("is ~111 km per degree of latitude and symmetric", () => {
    expect(haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111.19, 1);
    const a = { lat: 13.39, lng: 75.72 }, b = { lat: 13.45, lng: 75.77 };
    expect(haversineKm(a, b)).toBeCloseTo(haversineKm(b, a), 10);
    expect(haversineKm(a, a)).toBe(0);
  });
});

describe("generatePlan: places", () => {
  it("is deterministic", () => {
    const places = ["a", "b", "c", "d", "e"].map((id, i) => place(id, { lat: 13 + i * 0.01, lng: 75, tags: ["nature"] }));
    expect(JSON.stringify(generatePlan(input({ days: 2 }), places, []))).toBe(JSON.stringify(generatePlan(input({ days: 2 }), [...places].reverse(), [])));
  });

  it("reports honestly when nothing is published", () => {
    const plan = generatePlan(input(), [], []);
    expect(plan.days.every((d) => d.stops.length === 0)).toBe(true);
    expect(plan.warnings.join(" ")).toMatch(/No places are published/);
    expect(plan.estimate.knownTotal).toBe(0);
  });

  it("respects the pace limit per day and says what it left out", () => {
    const places = Array.from({ length: 10 }, (_, i) => place(`p${i}`, { tags: ["nature"] }));
    for (const [pace, max] of [["RELAXED", 2], ["BALANCED", 3], ["PACKED", 4]] as const) {
      const plan = generatePlan(input({ days: 2, pace }), places, []);
      expect(Math.max(...plan.days.map((d) => d.stops.length))).toBeLessThanOrEqual(max);
      expect(plan.days.flatMap((d) => d.stops)).toHaveLength(2 * max);
      expect(plan.assumptions.join(" ")).toMatch(new RegExp(`up to ${max} places a day`));
    }
  });

  it("only schedules places that match the interests, preferring more overlap", () => {
    const places = [place("falls", { tags: ["waterfalls", "nature"] }), place("view", { tags: ["viewpoints"] }), place("coffee", { tags: ["coffee"] })];
    const plan = generatePlan(input({ days: 1, interests: ["nature", "waterfalls"] }), places, []);
    expect(ids(plan)).toEqual([["falls"]]);
    expect(plan.warnings.join(" ")).toMatch(/Only 1 published place match/);
    const none = generatePlan(input({ days: 1, interests: ["adventure"] }), places, []);
    expect(none.days[0]!.stops).toHaveLength(0);
    expect(none.warnings.join(" ")).toMatch(/None of the published places match/);
  });

  it("groups nearby places on the same day to cut travel", () => {
    // Two clusters ~111 km apart.
    const north = [place("n1", { lat: 14, lng: 75 }), place("n2", { lat: 14.01, lng: 75 })];
    const south = [place("s1", { lat: 13, lng: 75 }), place("s2", { lat: 13.01, lng: 75 })];
    const plan = generatePlan(input({ days: 2, pace: "RELAXED" }), [north[0]!, south[0]!, north[1]!, south[1]!], []);
    const groups = ids(plan).map((d) => [...d].sort().join(","));
    expect(groups.sort()).toEqual(["n1,n2", "s1,s2"]);
  });

  it("orders stops by nearest neighbour and shows straight-line distance only when both coordinates are known", () => {
    const places = [place("a", { lat: 13, lng: 75, tags: ["x"] }), place("far", { lat: 13.5, lng: 75 }), place("near", { lat: 13.01, lng: 75 }), place("nocoord")];
    const plan = generatePlan(input({ days: 1, pace: "PACKED" }), places, []);
    const stops = plan.days[0]!.stops;
    expect(stops.map((s) => s.place.id).slice(0, 3)).toEqual(["a", "near", "far"]);
    expect(stops[0]!.distanceFromPreviousKm).toBeNull();
    expect(stops[1]!.distanceFromPreviousKm).toBeCloseTo(1.1, 1);
    const last = stops[3]!;
    expect(last.place.id).toBe("nocoord");
    expect(last.distanceFromPreviousKm).toBeNull();
    expect(plan.assumptions.join(" ")).toMatch(/straight-line/);
    expect(plan.assumptions.join(" ")).toMatch(/Travel time is not estimated/);
  });

  it("never overfills a day beyond the time cap using known durations", () => {
    const places = [place("a", { visitMinutes: 300 }), place("b", { visitMinutes: 300 }), place("c", { visitMinutes: 120 })];
    const plan = generatePlan(input({ days: 1, pace: "PACKED" }), places, []);
    // 8 am to 7 pm holds two five-hour visits, not the third.
    expect(plan.days[0]!.knownMinutes).toBeLessThanOrEqual(MAX_DAY_MINUTES);
    expect(plan.days[0]!.stops.map((s) => s.place.id)).toEqual(["a", "b"]);
    expect(plan.warnings.join(" ")).toMatch(/did not fit/);
  });

  it("does not count unknown durations and says so; flags access notes", () => {
    const plan = generatePlan(input({ days: 1 }), [place("a", { accessNote: "Permit required" }), place("b", { visitMinutes: 60 })], []);
    expect(plan.days[0]!.unknownDurationCount).toBe(1);
    expect(plan.days[0]!.knownMinutes).toBe(60);
    expect(plan.assumptions.join(" ")).toMatch(/no stored visit duration/);
    expect(plan.warnings.join(" ")).toMatch(/access notes/);
  });

  it("spreads places over the days instead of front-loading them", () => {
    const plan = generatePlan(input({ days: 3 }), ["a", "b", "c"].map((id) => place(id)), []);
    expect(plan.days.map((d) => d.stops.length)).toEqual([1, 1, 1]);
  });

  it("warns when there are no coordinates to measure distance", () => {
    const plan = generatePlan(input({ days: 1 }), [place("a"), place("b")], []);
    expect(plan.warnings.join(" ")).toMatch(/Distances and travel times are unknown/);
  });
});

describe("generatePlan: services and costs", () => {
  const stays = [
    listing("cheap", { priceFrom: 1000, priceBasis: "PER_NIGHT", capacity: 4, area: "Hill" }),
    listing("mid", { priceFrom: 3000, priceBasis: "PER_NIGHT", capacity: 2, area: "Hill" }),
    listing("fancy", { priceFrom: 9000, priceBasis: "PER_NIGHT", capacity: 2, area: "Hill" }),
  ];
  const places = [place("a", { area: "Hill", lat: 13, lng: 75 })];

  it("picks the stay by travel style and prices nights × units from the stored 'from' price", () => {
    const run = (travelStyle: PlanInput["travelStyle"]) => generatePlan(input({ days: 3, adults: 2, children: 2, travelStyle }), places, stays);
    expect(run("BUDGET").selectedStayId).toBe("cheap");
    expect(run("COMFORTABLE").selectedStayId).toBe("mid");
    expect(run("PREMIUM").selectedStayId).toBe("fancy");
    const budget = run("BUDGET");
    expect(budget.estimate.lines[0]!.amount).toBe(1000 * 2 * 1); // 2 nights, 4 people fit one 4-capacity unit
    const premium = run("PREMIUM");
    expect(premium.estimate.lines[0]!.amount).toBe(9000 * 2 * 2); // 4 people, capacity 2 -> 2 units
    expect(premium.estimate.knownTotal).toBe(36000);
  });

  it("includes no accommodation for a one-day trip", () => {
    const plan = generatePlan(input({ days: 1 }), places, stays);
    expect(plan.stays).toEqual([]);
    expect(plan.estimate.lines).toEqual([]);
    expect(plan.assumptions.join(" ")).toMatch(/one-day trip/);
  });

  it("never invents a price: unpriced or non-nightly stays go to 'not included'", () => {
    const plan = generatePlan(input({ days: 2 }), places, [listing("x", { priceFrom: null }), listing("y", { priceFrom: 500, priceBasis: "PER_PERSON" })]);
    expect(plan.estimate.lines).toEqual([]);
    expect(plan.estimate.unknowns).toContain("Accommodation");
    expect(plan.estimate.knownTotal).toBe(0);
  });

  it("always lists meals and entry fees as not included", () => {
    expect(generatePlan(input(), places, stays).estimate.unknowns).toEqual(expect.arrayContaining(["Meals", "Entry fees and permits"]));
  });

  it("assumes one unit and says so when capacity is unknown", () => {
    const plan = generatePlan(input({ days: 2 }), places, [listing("s", { priceFrom: 2000, priceBasis: "PER_NIGHT" })]);
    expect(plan.estimate.lines[0]!.amount).toBe(2000);
    expect(plan.assumptions.join(" ")).toMatch(/one room or unit is assumed/);
  });

  it("prefers listings in the same area as the planned stops, then verified ones", () => {
    const out = generatePlan(input({ days: 2 }), places, [listing("z-away", { area: "Elsewhere", verified: true }), listing("local", { area: "hill" }), listing("local-verified", { area: "Hill", verified: true })]);
    expect(out.stays.map((s) => s.id)).toEqual(["local-verified", "local", "z-away"]);
  });

  it("honours an accommodation type filter, and warns when nothing matches", () => {
    const list = [listing("h", { subtype: "Homestay" }), listing("r", { subtype: "Resort" })];
    expect(generatePlan(input({ accommodationType: "homestay" }), places, list).stays.map((s) => s.id)).toEqual(["h"]);
    const none = generatePlan(input({ accommodationType: "camp" }), places, list);
    expect(none.stays).toHaveLength(2);
    expect(none.warnings.join(" ")).toMatch(/No stays matched "camp"/);
  });

  it("prices hired transport per day or per trip, skips per-km, and skips transport for own vehicle", () => {
    const t = [listing("daily", { category: "transport", priceFrom: 3500, priceBasis: "PER_DAY" })];
    expect(generatePlan(input({ days: 3 }), places, t).estimate.lines.find((l) => l.listingId === "daily")!.amount).toBe(10500);
    const perKm = generatePlan(input({ days: 3 }), places, [listing("km", { category: "transport", priceFrom: 14, priceBasis: "PER_KM" })]);
    expect(perKm.estimate.lines).toEqual([]);
    expect(perKm.estimate.unknowns.join(" ")).toMatch(/Transport/);
    const own = generatePlan(input({ days: 3, transportPreference: "OWN_VEHICLE" }), places, t);
    expect(own.transport).toEqual([]);
    expect(own.estimate.lines).toEqual([]);
    expect(own.estimate.unknowns).toContain("Fuel and tolls");
  });

  it("suggests activities in each day's areas, once each, and prices per person", () => {
    const acts = [listing("trek", { category: "activities", area: "Hill", priceFrom: 800, priceBasis: "PER_PERSON" }), listing("other", { category: "activities", area: "Nowhere" })];
    const plan = generatePlan(input({ days: 2, adults: 3, children: 1 }), [place("a", { area: "Hill" }), place("b", { area: "Hill" })], acts);
    const all = plan.days.flatMap((d) => d.activities.map((a) => a.id));
    expect(all).toEqual(["trek"]);
    expect(plan.estimate.lines.find((l) => l.listingId === "trek")!.amount).toBe(3200);
    expect(plan.assumptions.join(" ")).toMatch(/Children are priced as adults/);
  });

  it("compares with the budget but says only priced items are covered", () => {
    const base = generatePlan(input({ days: 2, budget: 5000 }), places, [listing("s", { priceFrom: 3000, priceBasis: "PER_NIGHT", capacity: 4 })]);
    expect(base.estimate.budget).toEqual({ amount: 5000, status: "within_known_costs", difference: 2000 });
    expect(base.assumptions.join(" ")).toMatch(/only the priced items/);
    const over = generatePlan(input({ days: 2, budget: 2000 }), places, [listing("s", { priceFrom: 3000, priceBasis: "PER_NIGHT", capacity: 4 })]);
    expect(over.estimate.budget).toMatchObject({ status: "over_known_costs", difference: -1000 });
    expect(generatePlan(input({ budget: null }), places, []).estimate.budget.status).toBe("no_budget");
  });

  it("always states that nothing is reserved", () => {
    expect(generatePlan(input(), places, stays).assumptions[0]).toMatch(/not a reservation/);
  });
});
