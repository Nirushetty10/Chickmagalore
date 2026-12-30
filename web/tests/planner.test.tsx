import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { plannerFormSchema, plannerPayload, type PlannerFormValues } from "@/schemas/planner";
import { planToTripPayload, stashPlan, takeStashedPlan } from "@/features/planner/saveTrip";
import { PlanView } from "@/features/planner/PlanView";
import { Planner, defaultsFromParams } from "@/features/planner/Planner";
import { quotedTotal } from "@/features/trips/tripTypes";
import { TripDays } from "@/features/trips/TripDays";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import type { Plan } from "@/features/planner/types";

const net = vi.hoisted(() => ({ calls: [] as { method: string; args: unknown[] }[], impl: (async () => ({ data: {} })) as (m: string, ...a: unknown[]) => Promise<unknown> }));
vi.mock("@/services/api", async (orig) => ({
  ...(await orig<typeof import("@/services/api")>()),
  api: Object.fromEntries(["get", "post", "put", "patch", "delete"].map((m) => [m, (...a: unknown[]) => { net.calls.push({ method: m, args: a }); return net.impl(m, ...a); }])),
}));
const push = vi.fn();
const query = vi.hoisted(() => ({ value: "" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: push }), useSearchParams: () => new URLSearchParams(query.value) }));
vi.mock("next/link", () => ({ default: ({ href, children, onClick, ...p }: { href: string; children: React.ReactNode; onClick?: () => void }) => <a href={href} onClick={onClick} {...p}>{children}</a> }));
const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("@/features/auth/useAuth", () => ({ useAuth: () => ({ user: auth.user, isLoading: null }) }));

const form: PlannerFormValues = { days: "2", adults: "2", children: "1", budget: "", travelStyle: "COMFORTABLE", pace: "BALANCED", interests: ["nature"], accommodationType: "", transportPreference: "", startLocation: "" };
const place = (id: string, name: string, over = {}) => ({ id, slug: id, name, area: "Hill", visitMinutes: 90, accessNote: null, ...over });
const svc = (id: string, name: string, over = {}) => ({ id, slug: id, name, subtype: "Homestay", area: "Hill", priceFrom: 2500, priceBasis: "PER_NIGHT", verified: false, ...over });
const plan: Plan = {
  days: [
    { dayNumber: 1, stops: [{ place: place("p1", "Falls"), distanceFromPreviousKm: null }, { place: place("p2", "Viewpoint", { accessNote: "Permit required", visitMinutes: null }), distanceFromPreviousKm: 4.2 }], knownMinutes: 90, unknownDurationCount: 1, activities: [svc("a1", "Guided trek", { priceBasis: "PER_PERSON" })] },
    { dayNumber: 2, stops: [], knownMinutes: 0, unknownDurationCount: 0, activities: [] },
  ],
  stays: [svc("s1", "Hill View")], transport: [svc("t1", "Cab Co", { priceBasis: "PER_DAY" })], selectedStayId: "s1", selectedTransportId: "t1",
  estimate: { currency: "INR", lines: [{ label: "Hill View: 1 night × 1 unit", amount: 2500, basis: "PER_NIGHT", listingId: "s1" }], knownTotal: 2500, unknowns: ["Meals", "Entry fees and permits"], budget: { amount: 2000, status: "over_known_costs", difference: -500 } },
  assumptions: ["This is a suggested itinerary, not a reservation. Nothing is booked or held for you."],
  warnings: ["Some places have access notes (permits, restrictions or weather dependence). Check them before you go."],
};

describe("plannerFormSchema / payload", () => {
  it("validates ranges", () => {
    expect(plannerFormSchema.safeParse(form).success).toBe(true);
    expect(plannerFormSchema.safeParse({ ...form, days: "0" }).success).toBe(false);
    expect(plannerFormSchema.safeParse({ ...form, days: "15" }).success).toBe(false);
    expect(plannerFormSchema.safeParse({ ...form, adults: "0" }).success).toBe(false);
    expect(plannerFormSchema.safeParse({ ...form, budget: "-1" }).success).toBe(false);
    expect(plannerFormSchema.safeParse({ ...form, interests: ["gambling"] as never }).success).toBe(false);
  });
  it("builds a clean payload", () => {
    expect(plannerPayload({ ...form, budget: "30000", transportPreference: "OWN_VEHICLE", accommodationType: " homestay " })).toMatchObject({ days: 2, adults: 2, children: 1, budget: 30000, transportPreference: "OWN_VEHICLE", accommodationType: "homestay", interests: ["nature"] });
    expect(plannerPayload(form)).toMatchObject({ budget: null, transportPreference: null, accommodationType: null, startLocation: null });
  });
});

describe("planToTripPayload", () => {
  it("maps places and activities per day and puts the chosen stay and vehicle on day 1", () => {
    const p = planToTripPayload(plannerPayload(form), plan);
    expect(p.title).toBe("2-day Karnataka trip");
    expect(p.itinerary[0]!.stops).toEqual([
      { kind: "PLACE", attractionId: "p1" }, { kind: "PLACE", attractionId: "p2" }, { kind: "ACTIVITY", listingId: "a1" }, { kind: "STAY", listingId: "s1" }, { kind: "TRANSPORT", listingId: "t1" },
    ]);
    expect(p.itinerary[1]!.stops).toEqual([]);
  });
  it("omits stay and transport when none was selected", () => {
    const p = planToTripPayload(plannerPayload(form), { ...plan, selectedStayId: null, selectedTransportId: null });
    expect(p.itinerary[0]!.stops.map((s) => s.kind)).toEqual(["PLACE", "PLACE", "ACTIVITY"]);
  });
  it("keeps a plan across the sign-in redirect exactly once", () => {
    stashPlan(plannerPayload(form), plan);
    expect(takeStashedPlan()?.plan.days).toHaveLength(2);
    expect(takeStashedPlan()).toBeNull();
  });
});

describe("PlanView", () => {
  it("shows assumptions, warnings, what is not included and never claims a booking", async () => {
    render(<PlanView plan={plan} />);
    expect(screen.getByText(/not a reservation/)).toBeInTheDocument();
    expect(screen.getByText(/access notes/)).toBeInTheDocument();
    expect(screen.getByText(/Not included:/).parentElement).toHaveTextContent("Meals; Entry fees and permits");
    expect(screen.getByText(/already ₹500 over your ₹2,000 budget/)).toBeInTheDocument();
    expect(screen.getByText(/4.2 km in a straight line/)).toBeInTheDocument();
    expect(screen.getByText(/visit time not stated/)).toBeInTheDocument();
    expect(screen.getByText(/Permit required/)).toBeInTheDocument();
    expect(screen.queryByText("Nothing scheduled: a free day.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Day 2" }));
    expect(screen.getByText("Nothing scheduled: a free day.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hill View" })).toHaveAttribute("href", "/listings/s1");
    expect(screen.getByText("Trip summary")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/booking confirmed|you are booked/i);
  });
  it("says so when nothing could be priced", () => {
    render(<PlanView plan={{ ...plan, estimate: { ...plan.estimate, lines: [], knownTotal: 0, budget: { amount: null, status: "no_budget", difference: null } } }} />);
    expect(screen.getByText(/nothing could be estimated/)).toBeInTheDocument();
  });
});

const renderPlanner = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}><Planner /></QueryClientProvider>);

describe("defaultsFromParams", () => {
  const sp = (q: string) => new URLSearchParams(q);
  it("takes valid values from the home search and ignores everything else", () => {
    expect(defaultsFromParams(sp("days=5&adults=3&interests=nature,coffee,bogus"))).toMatchObject({ days: "5", adults: "3", interests: ["nature", "coffee"] });
    expect(defaultsFromParams(sp("days=99&adults=0&interests="))).toMatchObject({ days: "2", adults: "2", interests: [] });
    expect(defaultsFromParams(sp("days=abc"))).toMatchObject({ days: "2" });
  });
});

describe("Planner", () => {
  beforeEach(() => { net.calls = []; query.value = ""; push.mockClear(); auth.user = null; sessionStorage.clear(); net.impl = async (m, path) => (path === "/trip-planner/timeline" ? { data: { days: [] } } : m === "post" ? { data: plan } : { data: {} }); });

  it("generates a plan without an account and offers sign-in to save (stashing the plan)", async () => {
    renderPlanner();
    await userEvent.click(screen.getByRole("button", { name: "Generate Itinerary" }));
    expect(await screen.findByText("Your suggested itinerary")).toBeInTheDocument();
    expect(net.calls[0]!.args[0]).toBe("/trip-planner/generate");
    expect(net.calls[0]!.args[1]).toMatchObject({ days: 2, adults: 2, children: 0, pace: "BALANCED", interests: [] });
    expect(screen.queryByRole("button", { name: "Save this trip" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Sign in to save" }));
    expect(takeStashedPlan()).not.toBeNull();
  });

  it("saves the trip for a signed-in user and opens it", async () => {
    auth.user = { id: "u1", roles: ["TRAVELER"] };
    net.impl = async (m, path) => ({ data: m === "post" && path === "/trips" ? { id: "trip-9" } : path === "/trip-planner/timeline" ? { days: [] } : plan });
    renderPlanner();
    await userEvent.click(screen.getByRole("button", { name: "Generate Itinerary" }));
    await userEvent.click(await screen.findByRole("button", { name: "Save this trip" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/my-trips/trip-9"));
    const saveCall = net.calls.find((c) => c.args[0] === "/trips")!;
    expect((saveCall.args[1] as { itinerary: unknown[] }).itinerary).toHaveLength(2);
  });

  it("shows validation errors and does not call the API", async () => {
    renderPlanner();
    await userEvent.clear(screen.getByLabelText("Days"));
    await userEvent.type(screen.getByLabelText("Days"), "99");
    await userEvent.click(screen.getByRole("button", { name: "Generate Itinerary" }));
    expect(await screen.findByText("Choose 1 to 14 days")).toBeInTheDocument();
    expect(net.calls).toHaveLength(0);
  });

  it("starts straight away with the home-page search values", async () => {
    query.value = "days=3&adults=4&interests=nature,coffee&autostart=1";
    renderPlanner();
    expect(await screen.findByText("Your suggested itinerary")).toBeInTheDocument();
    expect(net.calls[0]!.args[1]).toMatchObject({ days: 3, adults: 4, interests: ["nature", "coffee"] });
  });

  it("does not start by itself without the autostart flag", async () => {
    query.value = "days=3&adults=4";
    renderPlanner();
    expect(screen.getByLabelText("Days")).toHaveValue("3");
    expect(screen.queryByText("Your suggested itinerary")).not.toBeInTheDocument();
    expect(net.calls).toHaveLength(0);
  });

  it("restores a stashed plan after returning from sign-in", async () => {
    stashPlan(plannerPayload(form), plan);
    renderPlanner();
    expect(await screen.findByText("Your suggested itinerary")).toBeInTheDocument();
  });
});

describe("trip helpers", () => {
  it("totals only the latest quote of live enquiries", () => {
    const e = (status: string, amount?: string) => ({ reference: "r", status, createdAt: "", listing: { slug: "s", name: "n" }, quotes: amount ? [{ amount, currency: "INR" }] : [] });
    expect(quotedTotal([e("QUOTE_SENT", "5000.00"), e("ACCEPTED", "3000"), e("DECLINED", "9999"), e("CANCELLED", "100"), e("NEW")])).toEqual({ total: 8000, count: 2 });
  });
  it("flags stops that are no longer available instead of linking them", () => {
    render(<TripDays days={[{ id: "d", dayNumber: 1, stops: [
      { id: "1", position: 0, kind: "PLACE", note: null, available: true, attraction: { slug: "falls", name: "Falls", area: null, visitMinutes: null, accessNote: null }, listing: null },
      { id: "2", position: 1, kind: "PLACE", note: null, available: false, attraction: { slug: "gone", name: "Gone", area: null, visitMinutes: null, accessNote: null }, listing: null },
    ] }]} />);
    expect(screen.getByRole("link", { name: "Falls" })).toHaveAttribute("href", "/places/falls");
    expect(screen.queryByRole("link", { name: "Gone" })).not.toBeInTheDocument();
    expect(screen.getByText("No longer available")).toBeInTheDocument();
  });
});

describe("FavoriteButton", () => {
  const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
  beforeEach(() => { net.calls = []; });

  it("prompts visitors to sign in instead of showing a dead button", () => {
    auth.user = null;
    wrap(<FavoriteButton listingSlug="hill-view" redirectTo="/listings/hill-view" />);
    expect(screen.getByRole("link", { name: "Sign in to save" })).toHaveAttribute("href", "/login?next=%2Flistings%2Fhill-view");
  });

  it("saves and then reflects the saved state", async () => {
    auth.user = { id: "u1", roles: ["TRAVELER"] };
    let saved = false;
    net.impl = async (m) => (m === "get" ? { data: { items: saved ? [{ id: "f", attraction: null, listing: { slug: "hill-view" } }] : [] } } : (saved = true, { data: {} }));
    wrap(<FavoriteButton listingSlug="hill-view" redirectTo="/x" />);
    await userEvent.click(await screen.findByRole("button", { name: "Save" }));
    expect(net.calls.some((c) => c.method === "put" && JSON.stringify(c.args[1]) === JSON.stringify({ listingSlug: "hill-view" }))).toBe(true);
    expect(await screen.findByRole("button", { name: "Saved" })).toHaveAttribute("aria-pressed", "true");
  });
});
