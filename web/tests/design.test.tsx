import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { formatVisit, inr } from "@/lib/format";
import { formatIndicativePrice, priceParts } from "@/lib/price";
import { HOME_CATEGORIES, tagLabel } from "@/lib/categories";
import { PlaceCard } from "@/components/PlaceCard";
import { ListingCard } from "@/components/ListingCard";
import { MediaCard } from "@/components/ui/MediaCard";
import { SearchCard } from "@/features/home/SearchCard";
import { CategoryRow } from "@/features/home/CategoryRow";
import { FeaturedCard } from "@/features/home/FeaturedCard";
import { tripBucket } from "@/features/trips/tripBuckets";
import { arrangeFavorites, groupOf, type FavRow } from "@/features/favorites/groupFavorites";
import { dateRange } from "@/features/enquiries/MyEnquiries";
import { profileFormSchema, profilePayload } from "@/schemas/profile";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: push }), usePathname: () => "/my-trips" }));
vi.mock("@/features/auth/useAuth", () => ({ useAuth: () => ({ user: null, isLoading: null }) }));

const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("format helpers", () => {
  it("formats visit lengths", () => {
    expect(formatVisit(45)).toBe("45 min");
    expect(formatVisit(60)).toBe("1 hour");
    expect(formatVisit(90)).toBe("1.5 hours");
    expect(formatVisit(120)).toBe("2 hours");
  });
  it("formats rupees and splits indicative prices", () => {
    expect(inr(12500)).toBe("₹12,500");
    expect(priceParts("2500.00", "PER_NIGHT")).toEqual({ amount: "From ₹2,500", basis: "per night" });
    expect(priceParts(null, null)).toBeNull();
    expect(priceParts("100", null)).toBeNull();
    expect(formatIndicativePrice("2500", "PER_NIGHT")).toBe("From ₹2,500 per night (indicative)");
  });
  it("labels interest tags", () => {
    expect(tagLabel("nature")).toBe("Nature & Hills");
    expect(tagLabel("unknown")).toBe("unknown");
    expect(HOME_CATEGORIES.map(tagLabel)).toContain("Temples");
  });
});

describe("cards only show data they are given", () => {
  const base = { slug: "falls", name: "Hebbe Falls", overview: null, area: null, visitMinutes: null, tags: [] as string[], imageUrl: null, imageAlt: null, featured: false };

  it("a bare place has no fabricated rating, duration, tag or badge", () => {
    wrap(<PlaceCard place={base} />);
    expect(screen.getByRole("link", { name: "Hebbe Falls" })).toHaveAttribute("href", "/places/falls");
    expect(screen.queryByText(/reviews|★|hours|min$/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Must Visit")).not.toBeInTheDocument();
  });
  it("shows stored duration, first tag, area and the featured badge", () => {
    wrap(<PlaceCard place={{ ...base, area: "Kemmangundi", visitMinutes: 150, tags: ["waterfalls", "nature"], featured: true, overview: "A waterfall inside a coffee estate. More text." }} />);
    expect(screen.getByText("2.5 hours")).toBeInTheDocument();
    expect(screen.getByText("Waterfalls")).toBeInTheDocument();
    expect(screen.getByText("Kemmangundi")).toBeInTheDocument();
    expect(screen.getByText("Must Visit")).toBeInTheDocument();
  });
  it("renders a real photo with alt text when set, and a placeholder otherwise", () => {
    const { rerender } = wrap(<MediaCard href="/x" title="X" imageUrl="https://img.example/a.jpg" imageAlt="A hill" />);
    expect(screen.getByAltText("A hill")).toHaveAttribute("src", "https://img.example/a.jpg");
    rerender(<QueryClientProvider client={new QueryClient()}><MediaCard href="/x" title="X" fallbackIcon={<span data-testid="ph" />} /></QueryClientProvider>);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByTestId("ph")).toBeInTheDocument();
  });
  it("a listing card shows the indicative price and verified badge only when true, and never a rating", () => {
    const listing = { slug: "hill-view", name: "Hill View", subtype: "Homestay", shortDescription: "Cosy", area: "Aldur", capacity: 4, priceFrom: "2500.00", priceBasis: "PER_NIGHT", currency: "INR", verifiedAt: null, imageUrl: null, imageAlt: null, category: { slug: "stays", name: "Stays" } };
    const { unmount } = wrap(<ListingCard listing={listing} />);
    expect(screen.getByText("From ₹2,500")).toBeInTheDocument();
    expect(screen.getByText(/per night \(indicative\)/)).toBeInTheDocument();
    expect(screen.getByText("Up to 4 guests")).toBeInTheDocument();
    expect(screen.queryByText("Verified")).not.toBeInTheDocument();
    expect(screen.queryByText(/reviews|★/)).not.toBeInTheDocument();
    unmount();
    wrap(<ListingCard listing={{ ...listing, verifiedAt: "2026-01-01", priceFrom: null, priceBasis: null }} />);
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.queryByText(/From ₹/)).not.toBeInTheDocument();
  });
});

describe("home search card", () => {
  beforeEach(() => push.mockClear());

  it("hands the planner choices to /plan-your-trip and starts it", async () => {
    wrap(<SearchCard />);
    await userEvent.click(screen.getByRole("button", { name: /Show my weekend/ }));
    expect(push).toHaveBeenCalledWith("/plan-your-trip?days=2&adults=2&children=0&autostart=1");
  });
  it("is honest that the planner is rule-based, not AI", () => {
    wrap(<SearchCard />);
    expect(screen.getByText(/Rule-based itinerary/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/AI[- ]powered/i);
  });
  it("searches the chosen section with the keyword", async () => {
    wrap(<SearchCard />);
    await userEvent.click(screen.getByRole("tab", { name: "Stays" }));
    await userEvent.type(screen.getByLabelText("Stays"), "aldur homestay");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(push).toHaveBeenCalledWith("/stays?q=aldur%20homestay");
    push.mockClear();
    // The typed keyword is kept when switching sections...
    await userEvent.click(screen.getByRole("tab", { name: "Places" }));
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(push).toHaveBeenCalledWith("/places?q=aldur%20homestay");
    push.mockClear();
    // ...and an empty search simply opens the section.
    await userEvent.clear(screen.getByLabelText("Places"));
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(push).toHaveBeenCalledWith("/places");
  });
});

describe("category row and featured card", () => {
  it("links every circle to the places filter for the same tag the planner uses", () => {
    render(<CategoryRow />);
    const nav = screen.getByRole("navigation", { name: "Browse places by interest" });
    for (const c of HOME_CATEGORIES) expect(nav.querySelector(`a[href="/places?tag=${c}"]`)).toBeTruthy();
  });
  it("renders nothing without featured places", () => {
    const { container } = render(<FeaturedCard items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("switches between featured places with the dots", async () => {
    const item = (slug: string, name: string) => ({ slug, name, overview: null, area: "Hill", visitMinutes: 120, tags: ["nature"], imageUrl: null, imageAlt: null });
    render(<FeaturedCard items={[item("a", "Alpha"), item("b", "Beta")]} />);
    expect(screen.getByRole("heading", { name: "Alpha" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View Alpha" })).toHaveAttribute("href", "/places/a");
    await userEvent.click(screen.getByRole("button", { name: "Show Beta" }));
    expect(screen.getByRole("heading", { name: "Beta" })).toBeInTheDocument();
  });
});

describe("trip buckets", () => {
  const today = new Date("2026-10-23T10:00:00Z");
  it("classifies by start date", () => {
    expect(tripBucket("2026-11-15", today)).toBe("upcoming");
    expect(tripBucket("2026-10-23", today)).toBe("upcoming");
    expect(tripBucket("2026-08-22", today)).toBe("past");
    expect(tripBucket(null, today)).toBe("undated");
  });
});

describe("favorites grouping", () => {
  const place = (id: string, name: string): FavRow => ({ id, attraction: { slug: id, name, area: null, imageUrl: null, imageAlt: null, tags: [], visitMinutes: null }, listing: null });
  const listing = (id: string, name: string, cat: string): FavRow => ({ id, attraction: null, listing: { slug: id, name, area: null, imageUrl: null, imageAlt: null, subtype: null, priceFrom: null, priceBasis: null, currency: "INR", category: { slug: cat, name: cat } } });
  const rows = [place("1", "Zeta Falls"), listing("2", "Hill Stay", "stays"), listing("3", "Cab Co", "transport"), listing("4", "Coffee Tour", "activities"), place("5", "Alpha Hill")];

  it("groups places, stays, transport and experiences", () => {
    expect(rows.map(groupOf)).toEqual(["places", "stays", "transport", "experiences", "places"]);
    const g = arrangeFavorites(rows, { search: "", group: "all", sort: "recent" });
    expect(g.places.map((r) => r.id)).toEqual(["1", "5"]); // keeps recently-added order
    expect(g.stays).toHaveLength(1);
  });
  it("filters by group and text, and sorts by name", () => {
    expect(arrangeFavorites(rows, { search: "", group: "stays", sort: "recent" }).places).toHaveLength(0);
    expect(arrangeFavorites(rows, { search: "hill", group: "all", sort: "recent" }).places.map((r) => r.id)).toEqual(["5"]);
    expect(arrangeFavorites(rows, { search: "", group: "places", sort: "name" }).places.map((r) => r.id)).toEqual(["5", "1"]);
  });
});

describe("enquiry dates and profile form", () => {
  it("formats date ranges", () => {
    expect(dateRange(null, null)).toBeNull();
    expect(dateRange("2026-11-12", "2026-11-14")).toMatch(/12 Nov 2026 – 14 Nov 2026/);
    expect(dateRange("2026-11-12", "2026-11-12")).toBe("12 Nov 2026");
  });
  it("validates the profile form and nulls an empty phone", () => {
    expect(profileFormSchema.safeParse({ name: "", phone: "" }).success).toBe(false);
    expect(profileFormSchema.safeParse({ name: "Asha", phone: "call me" }).success).toBe(false);
    expect(profileFormSchema.safeParse({ name: "Asha", phone: "+91 98765 43210" }).success).toBe(true);
    expect(profilePayload({ name: " Asha ", phone: "" })).toEqual({ name: "Asha", phone: null });
  });
});
