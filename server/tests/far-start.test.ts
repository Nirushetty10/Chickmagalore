import { describe, expect, it } from "vitest";
import { generatePlan } from "../src/modules/trip-planner/planner.js";
import { bestSlot } from "../src/modules/trip-planner/suggest.js";

const place = { id: "p", slug: "p", name: "Peak", area: null, lat: 13.39, lng: 75.72, visitMinutes: 60, tags: [], accessNote: null };
const plan = (days: number) => generatePlan({ days, adults: 2, children: 0, budget: null, travelStyle: "COMFORTABLE", pace: "BALANCED", interests: [], accommodationType: null, transportPreference: null, start: { name: "Bengaluru", lat: 12.9716, lng: 77.5946 }, startDate: null, placeIds: ["p"] }, [place], []);

describe("the drive from and back to the start", () => {
  it("does not count towards the 4 hours", () => {
    const two = plan(2);
    expect(two.days.flatMap((d) => d.stops)).toHaveLength(1);
    expect(two.unplaced).toEqual([]);
  });
  it("still has to fit between 8 am and 7 pm", () => {
    expect(plan(1).unplaced?.[0]?.reason).toBe("It is too far from your start point to fit between 8 am and 7 pm.");
  });
  it("applies to suggestions too", () => {
    const at = (x: number) => ({ at: { x }, open: null, close: null, visit: 60 });
    const start = { x: 0 };
    const gap = (a: { x: number }, b: { x: number }) => Math.abs(a.x - b.x);
    expect(bestSlot([], at(300), start, null, gap, start)).not.toBeNull();
    expect(bestSlot([], at(300), start, null, gap)).toBeNull();
  });
});
