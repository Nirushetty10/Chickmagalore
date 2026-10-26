import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { listingFormSchema, listingPayload, businessFormSchema, type ListingFormValues } from "@/schemas/provider";
import { actionsFor, MyListings } from "@/features/provider/MyListings";
import { decisionsFor } from "@/features/admin/ModerationQueue";

const CAT = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const base: ListingFormValues = { categoryId: CAT, name: "Cosy Room", subtype: "", shortDescription: "", description: "", address: "", area: "", imageUrl: "", imageAlt: "", latitude: "", longitude: "", contactPhone: "", whatsappPhone: "", priceFrom: "", priceBasis: "", capacity: "" };

describe("listingFormSchema", () => {
  it("accepts a minimal draft", () => expect(listingFormSchema.safeParse(base).success).toBe(true));
  it("requires price and basis together", () => {
    expect(listingFormSchema.safeParse({ ...base, priceFrom: "2500" }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, priceBasis: "PER_NIGHT" }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, priceFrom: "2500", priceBasis: "PER_NIGHT" }).success).toBe(true);
    expect(listingFormSchema.safeParse({ ...base, priceFrom: "-5", priceBasis: "PER_NIGHT" }).success).toBe(false);
  });
  it("validates phone numbers, capacity and coordinates", () => {
    expect(listingFormSchema.safeParse({ ...base, whatsappPhone: "+91 98765 43210" }).success).toBe(true);
    expect(listingFormSchema.safeParse({ ...base, whatsappPhone: "call me" }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, capacity: "0" }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, capacity: "2.5" }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, latitude: "13" }).success).toBe(false);
  });
  it("needs an https photo URL with a description", () => {
    expect(listingFormSchema.safeParse({ ...base, imageUrl: "http://x.com/a.jpg", imageAlt: "Room" }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, imageUrl: "https://x.com/a.jpg" }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, imageUrl: "https://x.com/a.jpg", imageAlt: "A room" }).success).toBe(true);
  });
  it("maps blanks to null and numbers to numbers", () => {
    expect(listingPayload({ ...base, priceFrom: "2500", priceBasis: "PER_NIGHT", capacity: "4", subtype: " " })).toMatchObject({ priceFrom: 2500, priceBasis: "PER_NIGHT", capacity: 4, subtype: null, description: null, latitude: null });
  });
});

describe("businessFormSchema", () => {
  it("requires a name and valid optional numbers", () => {
    expect(businessFormSchema.safeParse({ name: "H", description: "", phone: "", whatsappPhone: "" }).success).toBe(false);
    expect(businessFormSchema.safeParse({ name: "Hill View", description: "", phone: "", whatsappPhone: "" }).success).toBe(true);
    expect(businessFormSchema.safeParse({ name: "Hill View", description: "", phone: "x", whatsappPhone: "" }).success).toBe(false);
  });
});

describe("action availability", () => {
  it("offers only actions that make sense for each status", () => {
    expect(actionsFor({ status: "DRAFT", pausedAt: null })).toMatchObject({ edit: true, submit: true, pause: false, archive: true });
    expect(actionsFor({ status: "PENDING_REVIEW", pausedAt: null })).toMatchObject({ edit: true, submit: false });
    expect(actionsFor({ status: "APPROVED", pausedAt: null })).toMatchObject({ pause: true, resume: false, submit: false });
    expect(actionsFor({ status: "APPROVED", pausedAt: "2026-01-01" })).toMatchObject({ pause: false, resume: true });
    expect(actionsFor({ status: "SUSPENDED", pausedAt: null })).toEqual({ edit: false, submit: false, pause: false, resume: false, archive: false });
  });
  it("moderators get the right decisions, and notes where required", () => {
    expect(decisionsFor("PENDING_REVIEW").map((d) => d.decision)).toEqual(["APPROVE", "REQUEST_CHANGES", "REJECT"]);
    expect(decisionsFor("PENDING_REVIEW").filter((d) => d.needsNote).map((d) => d.decision)).toEqual(["REQUEST_CHANGES", "REJECT"]);
    expect(decisionsFor("APPROVED").map((d) => d.decision)).toEqual(["SUSPEND"]);
    expect(decisionsFor("SUSPENDED").map((d) => d.decision)).toEqual(["REINSTATE"]);
    expect(decisionsFor("DRAFT")).toEqual([]);
  });
});

const state = vi.hoisted(() => ({ business: { data: {} as unknown, isPending: false }, listings: { data: [] as unknown[], isPending: false, error: null as unknown }, mutate: vi.fn() }));
vi.mock("@/features/provider/providerApi", () => ({
  useMyBusiness: () => state.business,
  useMyListings: () => state.listings,
  useListingAction: () => ({ mutate: state.mutate, isPending: false, isError: false, error: null }),
}));
vi.mock("next/link", () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));

describe("MyListings", () => {
  beforeEach(() => state.mutate.mockClear());

  it("prompts for a business profile first", () => {
    state.business = { data: null, isPending: false };
    render(<MyListings />);
    expect(screen.getByText(/creating your business profile/i)).toBeInTheDocument();
  });

  it("shows an empty state, then submits a draft for review", async () => {
    state.business = { data: { id: "b" }, isPending: false };
    state.listings = { data: [], isPending: false, error: null };
    const { unmount } = render(<MyListings />);
    expect(screen.getByText("No listings yet")).toBeInTheDocument();
    unmount();

    state.listings = { data: [{ id: "l1", slug: "cosy", name: "Cosy Room", status: "DRAFT", pausedAt: null, verifiedAt: null, updatedAt: "2026-01-01", category: { slug: "stays", name: "Stays" } }], isPending: false, error: null };
    render(<MyListings />);
    await userEvent.click(screen.getByRole("button", { name: "Submit for review" }));
    expect(state.mutate).toHaveBeenCalledWith({ id: "l1", action: "submit" });
  });

  it("labels a paused approved listing as hidden and hides the public link", () => {
    state.business = { data: { id: "b" }, isPending: false };
    state.listings = { data: [{ id: "l1", slug: "cosy", name: "Cosy Room", status: "APPROVED", pausedAt: "2026-02-01", verifiedAt: null, updatedAt: "2026-01-01", category: { slug: "stays", name: "Stays" } }], isPending: false, error: null };
    render(<MyListings />);
    expect(screen.getByText("Paused (hidden)")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View public page" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  });
});
