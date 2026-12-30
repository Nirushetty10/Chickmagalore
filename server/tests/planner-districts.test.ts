import { describe, expect, it } from "vitest";
import { listingScope, placeScope, planDistricts } from "../src/modules/trip-planner/districts.js";

describe("planner district handling", () => {
  it("uses the chosen districts, else those of the added places", () => {
    expect(planDistricts(["kodagu"], ["hassan"])).toEqual(["kodagu"]);
    expect(planDistricts([], ["hassan", "hassan"])).toEqual(["hassan"]);
  });
  it("limits places to the districts, keeping the ones the visitor added", () => {
    expect(placeScope(["kodagu"], ["p1"])).toEqual({ OR: [{ destination: { slug: { in: ["kodagu"] } } }, { id: { in: ["p1"] } }] });
    expect(listingScope(["kodagu"])).toEqual({ OR: [{ destination: { slug: { in: ["kodagu"] } } }, { servedDistricts: { hasSome: ["kodagu"] } }] });
  });
  it("applies no restriction when there is no district", () => {
    expect(placeScope([], [])).toEqual({});
    expect(listingScope([])).toEqual({});
  });
});
