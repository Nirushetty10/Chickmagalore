import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { Prisma } from "@prisma/client";

const m = vi.hoisted(() => {
  const db = {
    attraction: { findMany: vi.fn(), findFirst: vi.fn(), count: vi.fn() },
    listing: { findMany: vi.fn(), findFirst: vi.fn(), count: vi.fn() },
    trip: { count: vi.fn(), create: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
    itineraryDay: { findFirst: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
    itineraryStop: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
    tripShare: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    favorite: { findFirst: vi.fn(), create: vi.fn(), deleteMany: vi.fn(), findMany: vi.fn() },
    enquiry: { findFirst: vi.fn(), create: vi.fn() },
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
  };
  return db;
});
vi.mock("../src/database/prisma.js", () => ({ prisma: m }));

process.env.NODE_ENV = "test";
process.env.DATABASE_URL ??= "postgresql://x:x@localhost:5432/x";
process.env.FRONTEND_URL = "http://localhost:3000";
process.env.API_BASE_URL = "http://localhost:4000";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-123";

const { createApp } = await import("../src/app.js");
const { signAccessToken, hashToken } = await import("../src/modules/auth/tokens.js");

const ME = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TRIP = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const STOP = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const PLACE = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const LISTING = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const cookie = async () => `access_token=${await signAccessToken(ME, ["TRAVELER"])}`;
const app = createApp();

beforeEach(() => {
  vi.clearAllMocks();
  m.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(m) : Promise.all(arg as Promise<unknown>[])));
});

const prefs = { days: 2, adults: 2, children: 0 };

describe("POST /trip-planner/generate", () => {
  it("works without an account and only loads public, non-excluded data", async () => {
    m.attraction.findMany.mockResolvedValue([{ id: PLACE, slug: "falls", name: "Falls", area: "Hill", latitude: { toString: () => "13.1" }, longitude: 75.2, visitMinutes: 90, tags: ["waterfalls"], accessNote: null }]);
    m.listing.findMany.mockResolvedValue([{ id: LISTING, slug: "stay", name: "Stay", subtype: "Homestay", area: "Hill", priceFrom: "2500.00", priceBasis: "PER_NIGHT", capacity: 4, verifiedAt: null, category: { slug: "stays" } }]);
    const res = await request(app).post("/api/v1/trip-planner/generate").send({ ...prefs, interests: ["waterfalls"] });
    expect(res.status).toBe(200);
    expect(res.body.days[0].stops[0].place.name).toBe("Falls");
    expect(res.body.estimate.lines[0].amount).toBe(2500);
    expect(res.body.assumptions[0]).toMatch(/not a reservation/);
    expect(m.attraction.findMany.mock.calls[0]![0].where).toEqual({ status: "PUBLISHED", excludeFromPlanner: false });
    expect(m.listing.findMany.mock.calls[0]![0].where).toMatchObject({ status: "APPROVED", pausedAt: null });
  });

  it("validates input", async () => {
    const post = (b: object) => request(app).post("/api/v1/trip-planner/generate").send(b);
    expect((await post({ ...prefs, days: 0 })).status).toBe(400);
    expect((await post({ ...prefs, days: 30 })).status).toBe(400);
    expect((await post({ ...prefs, interests: ["gambling"] })).status).toBe(400);
    expect((await post({ ...prefs, adults: 0 })).status).toBe(400);
    expect((await post({ ...prefs, hack: 1 })).status).toBe(400);
  });
});

describe("trips: access control", () => {
  it("requires sign-in for every trips and favorites route", async () => {
    for (const [method, path] of [["get", "/trips"], ["post", "/trips"], ["get", `/trips/${TRIP}`], ["delete", `/trips/${TRIP}`], ["post", `/trips/${TRIP}/share`], ["get", "/favorites"]] as const) {
      expect((await request(app)[method](`/api/v1${path}`)).status, `${method} ${path}`).toBe(401);
    }
  });

  it("someone else's trip is a 404 on every operation", async () => {
    m.trip.findFirst.mockResolvedValue(null);
    m.trip.deleteMany.mockResolvedValue({ count: 0 });
    m.itineraryStop.findFirst.mockResolvedValue(null);
    const c = await cookie();
    const calls = [
      request(app).get(`/api/v1/trips/${TRIP}`),
      request(app).patch(`/api/v1/trips/${TRIP}`).send({ title: "x" }),
      request(app).delete(`/api/v1/trips/${TRIP}`),
      request(app).post(`/api/v1/trips/${TRIP}/duplicate`),
      request(app).post(`/api/v1/trips/${TRIP}/itinerary-stops`).send({ dayNumber: 1, kind: "PLACE", attractionId: PLACE }),
      request(app).patch(`/api/v1/trips/${TRIP}/itinerary-stops/${STOP}`).send({ note: "x" }),
      request(app).delete(`/api/v1/trips/${TRIP}/itinerary-stops/${STOP}`),
      request(app).post(`/api/v1/trips/${TRIP}/share`).send({}),
      request(app).delete(`/api/v1/trips/${TRIP}/share`),
    ];
    for (const call of calls) expect((await call.set("Cookie", c)).status).toBe(404);
    for (const call of m.trip.findFirst.mock.calls) expect(call[0].where).toMatchObject({ id: TRIP, userId: ME });
    expect(m.itineraryStop.findFirst.mock.calls[0]![0].where).toEqual({ id: STOP, day: { tripId: TRIP, trip: { userId: ME } } });
    expect(m.itineraryStop.update).not.toHaveBeenCalled();
    expect(m.itineraryStop.delete).not.toHaveBeenCalled();
    expect(m.tripShare.create).not.toHaveBeenCalled();
  });

  it("lists only the caller's trips", async () => {
    m.trip.findMany.mockResolvedValue([]);
    await request(app).get("/api/v1/trips").set("Cookie", await cookie());
    expect(m.trip.findMany.mock.calls[0]![0].where).toEqual({ userId: ME });
  });
});

describe("saving trips", () => {
  const body = { title: "Weekend", ...prefs, itinerary: [{ dayNumber: 1, stops: [{ kind: "PLACE", attractionId: PLACE }, { kind: "STAY", listingId: LISTING }] }] };

  it("creates the trip with every day and ordered stops after verifying the referenced items", async () => {
    m.trip.count.mockResolvedValue(0);
    m.attraction.count.mockResolvedValue(1);
    m.listing.count.mockResolvedValue(1);
    m.trip.create.mockResolvedValue({ id: TRIP });
    const res = await request(app).post("/api/v1/trips").set("Cookie", await cookie()).send(body);
    expect(res.status).toBe(201);
    const data = m.trip.create.mock.calls[0]![0].data;
    expect(data.userId).toBe(ME);
    expect(data.itinerary.create.map((d: { dayNumber: number }) => d.dayNumber)).toEqual([1, 2]);
    expect(data.itinerary.create[0].stops.create.map((s: { position: number; kind: string }) => [s.position, s.kind])).toEqual([[0, "PLACE"], [1, "STAY"]]);
    expect(m.attraction.count.mock.calls[0]![0].where).toEqual({ id: { in: [PLACE] }, status: "PUBLISHED" });
    expect(m.listing.count.mock.calls[0]![0].where).toMatchObject({ status: "APPROVED", pausedAt: null, category: { slug: "stays" } });
  });

  it("rejects hidden or wrong-kind items, malformed stops and out-of-range days", async () => {
    m.trip.count.mockResolvedValue(0);
    m.attraction.count.mockResolvedValue(0); // place not published
    const c = await cookie();
    expect((await request(app).post("/api/v1/trips").set("Cookie", c).send(body)).status).toBe(400);
    expect(m.trip.create).not.toHaveBeenCalled();
    expect((await request(app).post("/api/v1/trips").set("Cookie", c).send({ ...body, itinerary: [{ dayNumber: 1, stops: [{ kind: "PLACE", listingId: LISTING }] }] })).status).toBe(400);
    expect((await request(app).post("/api/v1/trips").set("Cookie", c).send({ ...body, itinerary: [{ dayNumber: 5, stops: [] }] })).status).toBe(400);
    expect((await request(app).post("/api/v1/trips").set("Cookie", c).send({ ...body, itinerary: [{ dayNumber: 1, stops: [] }, { dayNumber: 1, stops: [] }] })).status).toBe(400);
  });

  it("enforces the per-user trip cap", async () => {
    m.trip.count.mockResolvedValue(50);
    const res = await request(app).post("/api/v1/trips").set("Cookie", await cookie()).send(body);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("TRIP_LIMIT");
  });

  it("marks stops whose target is no longer public instead of silently showing them", async () => {
    m.trip.findFirst.mockResolvedValue({
      id: TRIP, title: "T", enquiries: [],
      itinerary: [{ id: "d1", dayNumber: 1, stops: [
        { id: "s1", attraction: { status: "PUBLISHED" }, listing: null },
        { id: "s2", attraction: { status: "DRAFT" }, listing: null },
        { id: "s3", attraction: null, listing: { status: "APPROVED", pausedAt: new Date() } },
      ] }],
    });
    const res = await request(app).get(`/api/v1/trips/${TRIP}`).set("Cookie", await cookie());
    expect(res.body.itinerary[0].stops.map((s: { available: boolean }) => s.available)).toEqual([true, false, false]);
  });
});

describe("editing stops", () => {
  const owned = () => m.trip.findFirst.mockResolvedValue({ id: TRIP, days: 2, title: "T" });

  it("adds a stop at a position and rewrites positions in order", async () => {
    owned();
    m.itineraryDay.findFirst.mockResolvedValue({ id: "day1" });
    m.attraction.count.mockResolvedValue(1);
    m.itineraryStop.findMany.mockResolvedValue([{ id: "a" }, { id: "b" }]);
    m.itineraryStop.create.mockResolvedValue({ id: "new" });
    const res = await request(app).post(`/api/v1/trips/${TRIP}/itinerary-stops`).set("Cookie", await cookie()).send({ dayNumber: 1, kind: "PLACE", attractionId: PLACE, position: 1 });
    expect(res.status).toBe(201);
    const order = m.itineraryStop.update.mock.calls.map((c) => [c[0].where.id, c[0].data.position]);
    expect(order).toEqual([["a", 0], ["new", 1], ["b", 2]]);
  });

  it("refuses a 13th item on a day and unavailable references", async () => {
    owned();
    m.itineraryDay.findFirst.mockResolvedValue({ id: "day1" });
    m.attraction.count.mockResolvedValue(1);
    m.itineraryStop.findMany.mockResolvedValue(Array.from({ length: 12 }, (_, i) => ({ id: `s${i}` })));
    const c = await cookie();
    const full = await request(app).post(`/api/v1/trips/${TRIP}/itinerary-stops`).set("Cookie", c).send({ dayNumber: 1, kind: "PLACE", attractionId: PLACE });
    expect(full.status).toBe(409);
    expect(full.body.error.code).toBe("DAY_FULL");
    m.attraction.count.mockResolvedValue(0);
    expect((await request(app).post(`/api/v1/trips/${TRIP}/itinerary-stops`).set("Cookie", c).send({ dayNumber: 1, kind: "PLACE", attractionId: PLACE })).status).toBe(400);
  });

  it("moves a stop to another day at a position and closes the gap on the old day", async () => {
    m.itineraryStop.findFirst.mockResolvedValue({ id: STOP, dayId: "day1" });
    m.itineraryDay.findFirst.mockResolvedValue({ id: "day2" });
    m.itineraryStop.findMany
      .mockResolvedValueOnce([{ id: "x" }, { id: "y" }]) // other stops on day 2
      .mockResolvedValueOnce([{ id: "p" }, { id: "q" }]); // old day after the move
    const res = await request(app).patch(`/api/v1/trips/${TRIP}/itinerary-stops/${STOP}`).set("Cookie", await cookie()).send({ dayNumber: 2, position: 0 });
    expect(res.status).toBe(200);
    const updates = m.itineraryStop.update.mock.calls.map((c) => ({ id: c[0].where.id, ...c[0].data }));
    expect(updates.slice(0, 3)).toEqual([{ id: STOP, position: 0, dayId: "day2" }, { id: "x", position: 1 }, { id: "y", position: 2 }]);
    expect(updates.slice(3)).toEqual([{ id: "p", position: 0 }, { id: "q", position: 1 }]);
  });

  it("deletes a stop and renumbers the day", async () => {
    m.itineraryStop.findFirst.mockResolvedValue({ id: STOP, dayId: "day1" });
    m.itineraryStop.findMany.mockResolvedValue([{ id: "a" }, { id: "b" }]);
    expect((await request(app).delete(`/api/v1/trips/${TRIP}/itinerary-stops/${STOP}`).set("Cookie", await cookie())).status).toBe(204);
    expect(m.itineraryStop.delete.mock.calls[0]![0].where).toEqual({ id: STOP });
    expect(m.itineraryStop.update.mock.calls.map((c) => c[0].data.position)).toEqual([0, 1]);
  });

  it("will not shorten a trip while stops remain on the days being cut", async () => {
    owned();
    m.itineraryStop.count.mockResolvedValue(2);
    const res = await request(app).patch(`/api/v1/trips/${TRIP}`).set("Cookie", await cookie()).send({ days: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("DAYS_IN_USE");
    expect(m.itineraryDay.deleteMany).not.toHaveBeenCalled();
  });
});

describe("duplicate and share", () => {
  it("duplicates without copying enquiries and with a fresh owner-scoped copy", async () => {
    m.trip.count.mockResolvedValue(1);
    m.trip.findFirst.mockResolvedValue({ id: TRIP, title: "Weekend", days: 1, adults: 2, children: 0, budget: null, startDate: null, startLocation: null, travelStyle: "BUDGET", pace: "BALANCED", interests: [], accommodationType: null, transportPreference: null, itinerary: [{ dayNumber: 1, stops: [{ position: 0, kind: "PLACE", attractionId: PLACE, listingId: null, note: null }] }] });
    m.trip.create.mockResolvedValue({ id: "copy" });
    const res = await request(app).post(`/api/v1/trips/${TRIP}/duplicate`).set("Cookie", await cookie());
    expect(res.status).toBe(201);
    const data = m.trip.create.mock.calls[0]![0].data;
    expect(data).toMatchObject({ userId: ME, title: "Copy of Weekend" });
    expect(data.enquiries).toBeUndefined();
  });

  it("creates an expiring share link, returns the raw token once and stores only its hash", async () => {
    m.trip.findFirst.mockResolvedValue({ id: TRIP, days: 1, title: "T" });
    m.tripShare.create.mockResolvedValue({});
    const res = await request(app).post(`/api/v1/trips/${TRIP}/share`).set("Cookie", await cookie()).send({ expiresInDays: 7 });
    expect(res.status).toBe(201);
    const stored = m.tripShare.create.mock.calls[0]![0].data;
    expect(stored.tokenHash).toBe(hashToken(res.body.token));
    expect(JSON.stringify(stored)).not.toContain(res.body.token);
    expect(stored.expiresAt.getTime() - Date.now()).toBeGreaterThan(6.9 * 86_400_000);
  });

  it("revokes all active share links", async () => {
    m.trip.findFirst.mockResolvedValue({ id: TRIP, days: 1, title: "T" });
    expect((await request(app).delete(`/api/v1/trips/${TRIP}/share`).set("Cookie", await cookie())).status).toBe(204);
    expect(m.tripShare.updateMany.mock.calls[0]![0]).toMatchObject({ where: { tripId: TRIP, revokedAt: null } });
  });

  it("serves a shared trip read-only, without owner or enquiry data", async () => {
    m.tripShare.findUnique.mockResolvedValue({ tripId: TRIP, revokedAt: null, expiresAt: new Date(Date.now() + 1000) });
    m.trip.findUnique.mockResolvedValue({ title: "Shared", itinerary: [] });
    const res = await request(app).get("/api/v1/shared-trips/sometoken");
    expect(res.status).toBe(200);
    expect(m.tripShare.findUnique.mock.calls[0]![0].where).toEqual({ tokenHash: hashToken("sometoken") });
    const select = m.trip.findUnique.mock.calls[0]![0].select;
    expect(select.userId).toBeUndefined();
    expect(select.enquiries).toBeUndefined();
    expect(select.budget).toBeUndefined();
  });

  it("returns 404 for unknown, revoked and expired links alike", async () => {
    m.tripShare.findUnique.mockResolvedValueOnce(null);
    expect((await request(app).get("/api/v1/shared-trips/nope")).status).toBe(404);
    m.tripShare.findUnique.mockResolvedValueOnce({ tripId: TRIP, revokedAt: new Date(), expiresAt: null });
    expect((await request(app).get("/api/v1/shared-trips/revoked")).status).toBe(404);
    m.tripShare.findUnique.mockResolvedValueOnce({ tripId: TRIP, revokedAt: null, expiresAt: new Date(Date.now() - 1000) });
    expect((await request(app).get("/api/v1/shared-trips/expired")).status).toBe(404);
  });
});

describe("favorites", () => {
  it("saves public items idempotently and refuses hidden ones", async () => {
    m.attraction.findFirst.mockResolvedValue({ id: PLACE });
    m.favorite.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "f1" });
    const c = await cookie();
    expect((await request(app).put("/api/v1/favorites").set("Cookie", c).send({ attractionSlug: "falls" })).status).toBe(204);
    expect(m.favorite.create).toHaveBeenCalledTimes(1);
    expect((await request(app).put("/api/v1/favorites").set("Cookie", c).send({ attractionSlug: "falls" })).status).toBe(204);
    expect(m.favorite.create).toHaveBeenCalledTimes(1);
    m.listing.findFirst.mockResolvedValue(null);
    expect((await request(app).put("/api/v1/favorites").set("Cookie", c).send({ listingSlug: "hidden" })).status).toBe(404);
    expect((await request(app).put("/api/v1/favorites").set("Cookie", c).send({ attractionSlug: "a", listingSlug: "b" })).status).toBe(400);
  });

  it("treats a concurrent duplicate insert as success", async () => {
    m.attraction.findFirst.mockResolvedValue({ id: PLACE });
    m.favorite.findFirst.mockResolvedValue(null);
    m.favorite.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "x" }));
    expect((await request(app).put("/api/v1/favorites").set("Cookie", await cookie()).send({ attractionSlug: "falls" })).status).toBe(204);
  });

  it("removes only the caller's favorite and hides items that are no longer public", async () => {
    m.favorite.deleteMany.mockResolvedValue({ count: 1 });
    await request(app).delete("/api/v1/favorites").set("Cookie", await cookie()).send({ attractionSlug: "falls" });
    expect(m.favorite.deleteMany.mock.calls[0]![0].where).toMatchObject({ userId: ME, attraction: { slug: "falls" } });
    m.favorite.findMany.mockResolvedValue([
      { id: "1", attraction: { slug: "a", status: "PUBLISHED" }, listing: null },
      { id: "2", attraction: { slug: "b", status: "DRAFT" }, listing: null },
      { id: "3", attraction: null, listing: { status: "APPROVED", pausedAt: null } },
      { id: "4", attraction: null, listing: { status: "SUSPENDED", pausedAt: null } },
    ]);
    const res = await request(app).get("/api/v1/favorites").set("Cookie", await cookie());
    expect(res.body.items.map((i: { id: string }) => i.id)).toEqual(["1", "3"]);
  });
});

describe("enquiries linked to trips", () => {
  const send = { listingSlug: "hill-view", travelerName: "Asha", travelerEmail: "a@example.com", message: "Two nights please", consent: true, tripId: TRIP };

  it("requires sign-in, and the trip must belong to the caller", async () => {
    m.listing.findFirst.mockResolvedValue({ id: "l1", name: "Hill View", business: { ownerId: "p", owner: { email: "o@example.com" } } });
    expect((await request(createApp()).post("/api/v1/enquiries").send(send)).status).toBe(400);
    m.trip.findFirst.mockResolvedValue(null);
    const res = await request(createApp()).post("/api/v1/enquiries").set("Cookie", await cookie()).send(send);
    expect(res.status).toBe(404);
    expect(m.trip.findFirst.mock.calls[0]![0].where).toEqual({ id: TRIP, userId: ME });
    expect(m.enquiry.create).not.toHaveBeenCalled();
  });
});
