import { describe, expect, it } from "vitest";
import { schedule, type SchedulePlace, type Travel } from "../src/modules/trip-planner/schedule.js";

// One unit of latitude is 60 minutes of driving.
const travel: Travel = (a, b) => ({ km: null, minutes: Math.round(Math.abs(a.lat! - b.lat!) * 60), known: true });
const at = (id: string, lat: number, over: Partial<SchedulePlace> = {}): SchedulePlace => ({ id, name: id, lat, lng: 0, visitMinutes: 60, ...over });
const run = (over: Partial<Parameters<typeof schedule<SchedulePlace>>[0]>) => schedule<SchedulePlace>({ days: 1, perDay: 3, start: at("home", 0), startDate: null, required: [], optional: [], travel, ...over });

describe("schedule", () => {
  it("orders by nearness, times arrivals and includes the drive back", () => {
    const [day] = run({ required: [at("b", 1), at("a", 0.5)] }).days;
    expect(day!.visits.map((v) => [v.place.id, v.arrival])).toEqual([["a", 510], ["b", 600]]);
    expect(day!.returnMinutes).toBe(60);
  });
  it("lists a far place with the reason instead of dropping it", () => {
    expect(run({ required: [at("far", 6)] }).unplaced).toEqual([{ id: "far", name: "far", reason: expect.stringMatching(/too far/) }]);
  });
  it("respects closed days (2026-12-28 is a Monday)", () => {
    const closed = at("m", 0.1, { closedDays: ["MON"] });
    expect(run({ startDate: "2026-12-28", required: [closed] }).unplaced[0]!.reason).toMatch(/closed/);
    expect(run({ startDate: "2026-12-29", required: [closed] }).unplaced).toEqual([]);
  });
  it("waits for opening time and marks an assumed visit", () => {
    const v = run({ required: [at("o", 0.1, { openingTime: "10:00", visitMinutes: null })] }).days[0]!.visits[0]!;
    expect(v).toMatchObject({ arrival: 600, visitMinutes: 60, assumedVisit: true });
  });
  it("keeps added places ahead of suggestions when overfull", () => {
    const r = run({ perDay: 2, required: [at("r1", 0.3), at("r2", 0.4), at("r3", 0.5)], optional: [at("s", 0.1)] });
    expect(r.days[0]!.visits.map((v) => v.place.id)).toEqual(["r1", "r2"]);
    expect(r.unplaced[0]!.reason).toMatch(/no room/);
  });
});
