import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { Suggestions } from "@/features/planner/Suggestions";

vi.mock("@/services/api", () => ({ api: { post: async () => ({ data: { items: [{ id: "f", slug: "falls", name: "Falls", area: null, visitMinutes: 60, accessNote: null, reason: "Waterfalls, 6 km from your last stop" }] } }) } }));

describe("Suggestions", () => {
  it("shows the reason and adds to the day being viewed", async () => {
    const onAdd = vi.fn();
    render(<QueryClientProvider client={new QueryClient()}><Suggestions day={2} onAdd={onAdd} request={{ interests: [], children: 0, pace: "BALANCED", days: 2, startDate: null, start: null, placeIds: [], day: { number: 2, stops: [], from: null } }} /></QueryClientProvider>);
    expect(await screen.findByText("Waterfalls, 6 km from your last stop")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add Falls to day 2" }));
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ id: "f" }));
  });
});
