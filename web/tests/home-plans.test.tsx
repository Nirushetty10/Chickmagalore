import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HowItWorks, WeekendPlans } from "@/features/home/HomePlans";
import { defaultsFromParams } from "@/features/planner/Planner";

describe("home page plans", () => {
  it("shows three steps and links each ready plan", () => {
    render(<><HowItWorks /><WeekendPlans plans={[{ id: "r1", title: "Hills weekend", days: 2, itinerary: [] }]} /></>);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "See this plan" })).toHaveAttribute("href", "/plan-your-trip?ready=r1");
  });
  it("carries from, when and who into the planner", () => {
    expect(defaultsFromParams(new URLSearchParams("from=Mysuru&date=2027-01-09&adults=2&children=2&days=2")))
      .toMatchObject({ startLocation: "Mysuru", startLat: "12.2958", startDate: "2027-01-09", children: "2" });
  });
});
