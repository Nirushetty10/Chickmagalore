import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PlanView } from "@/features/planner/PlanView";
import { moveItem, type TimedDay } from "@/features/planner/timeline";
import type { Plan } from "@/features/planner/types";

vi.mock("@/components/ui/PlacesMap", () => ({ PlacesMap: ({ places }: { places: { name: string }[] }) => <div data-testid="map">{places.map((p) => p.name).join(",")}</div> }));

const stop = (id: string) => ({ place: { id, slug: id, name: id, area: null, visitMinutes: 60, accessNote: null }, distanceFromPreviousKm: null });
const plan: Plan = {
  days: [{ dayNumber: 1, stops: [stop("Falls"), stop("Lake")], knownMinutes: 120, unknownDurationCount: 0, activities: [] }],
  stays: [], transport: [], selectedStayId: null, selectedTransportId: null,
  estimate: { currency: "INR", lines: [], knownTotal: 0, unknowns: [], budget: { amount: null, status: "no_budget", difference: null } },
  assumptions: [], warnings: [],
};
const timed = (id: string, arrival: string, warnings: string[] = []) => ({ placeId: id, slug: id, name: id, lat: 13, lng: 75, arrival, visitMinutes: 60, assumedVisit: false, km: 5, driveMinutes: 12, straightLine: false, warnings });
const timeline: TimedDay[] = [{ date: null, stops: [timed("Falls", "08:30"), timed("Lake", "10:00", ["Closed on this day of the week."])], home: null, stay: { slug: "inn", name: "Inn", km: 3, driveMinutes: 8, straightLine: false }, warnings: [] }];

describe("My plan", () => {
  it("shows times, warnings, a day map and the night's stay, and reports edits", async () => {
    const onMove = vi.fn();
    render(<PlanView plan={plan} timeline={timeline} onMove={onMove} />);
    expect(screen.getByText(/Arrive 08:30/)).toBeInTheDocument();
    expect(screen.getByText(/Closed on this day/)).toBeInTheDocument();
    expect(screen.getByTestId("map")).toHaveTextContent("Falls,Lake");
    expect(screen.getByRole("link", { name: "Inn" })).toHaveAttribute("href", "/listings/inn");
    await userEvent.click(screen.getByRole("button", { name: "Move Lake up" }));
    expect(onMove).toHaveBeenCalledWith(0, 1, { day: 0, index: 0 });
  });

  it("never shows old times against a different place", () => {
    render(<PlanView plan={{ ...plan, days: [{ ...plan.days[0]!, stops: [stop("Lake"), stop("Falls")] }] }} timeline={timeline} />);
    expect(screen.queryByText(/Arrive 08:30/)).not.toBeInTheDocument();
  });

  it("moves and removes without changing the original", () => {
    const days = [["a", "b"], ["c"]];
    expect(moveItem(days, 0, 1, { day: 0, index: 0 })).toEqual([["b", "a"], ["c"]]);
    expect(moveItem(days, 0, 0, { day: 1 })).toEqual([["b"], ["c", "a"]]);
    expect(moveItem(days, 1, 0, null)).toEqual([["a", "b"], []]);
    expect(days).toEqual([["a", "b"], ["c"]]);
  });
});
