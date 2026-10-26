import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";

const m = vi.hoisted(() => ({
  user: { update: vi.fn(), findUnique: vi.fn() },
  attraction: { findMany: vi.fn(), findFirst: vi.fn(), count: vi.fn() },
  listing: { findMany: vi.fn(), findFirst: vi.fn(), count: vi.fn() },
  travelGuide: { findMany: vi.fn(), count: vi.fn() },
  trip: { findMany: vi.fn() },
  business: { findUnique: vi.fn() },
  $transaction: vi.fn(),
  $queryRaw: vi.fn(),
}));
vi.mock("../src/database/prisma.js", () => ({ prisma: m }));

process.env.NODE_ENV = "test";
process.env.DATABASE_URL ??= "postgresql://x:x@localhost:5432/x";
process.env.FRONTEND_URL = "http://localhost:3000";
process.env.API_BASE_URL = "http://localhost:4000";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-123";

const { createApp } = await import("../src/app.js");
const { signAccessToken } = await import("../src/modules/auth/tokens.js");

const ME = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const cookie = async (roles: ("TRAVELER" | "PROVIDER" | "ADMIN")[] = ["TRAVELER"]) => `access_token=${await signAccessToken(ME, roles)}`;
const app = createApp();

beforeEach(() => {
  vi.clearAllMocks();
  m.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(m) : Promise.all(arg as Promise<unknown>[])));
});

describe("PATCH /auth/me (profile)", () => {
  const row = { id: ME, email: "a@example.com", name: "Asha", phone: "+919876543210", createdAt: new Date("2026-01-01"), roles: [{ role: "TRAVELER" }] };

  it("updates only name and phone for the signed-in user and normalises the phone", async () => {
    m.user.update.mockResolvedValue(row);
    const res = await request(app).patch("/api/v1/auth/me").set("Cookie", await cookie()).send({ name: " Asha ", phone: "+91 98765-43210" });
    expect(res.status).toBe(200);
    expect(m.user.update.mock.calls[0]![0]).toMatchObject({ where: { id: ME }, data: { name: "Asha", phone: "+919876543210" } });
    expect(res.body.user).toMatchObject({ email: "a@example.com", phone: "+919876543210", roles: ["TRAVELER"] });
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  it("cannot change email or roles, rejects bad phones, and needs sign-in", async () => {
    const c = await cookie();
    for (const body of [{ email: "x@example.com" }, { roles: ["ADMIN"] }, { phone: "call me" }, { name: "" }]) {
      expect((await request(app).patch("/api/v1/auth/me").set("Cookie", c).send(body)).status).toBe(400);
    }
    expect((await request(app).patch("/api/v1/auth/me").send({ name: "x" })).status).toBe(401);
    expect(m.user.update).not.toHaveBeenCalled();
  });

  it("allows clearing the phone", async () => {
    m.user.update.mockResolvedValue({ ...row, phone: null });
    expect((await request(app).patch("/api/v1/auth/me").set("Cookie", await cookie()).send({ phone: null })).status).toBe(200);
    expect(m.user.update.mock.calls[0]![0].data).toEqual({ phone: null });
  });
});

describe("GET /trips counts", () => {
  it("summarises stops per kind without returning the stops themselves", async () => {
    m.trip.findMany.mockResolvedValue([{ id: "t1", title: "T", days: 2, adults: 2, children: 0, startDate: null, updatedAt: new Date(), _count: { enquiries: 1 }, itinerary: [{ stops: [{ kind: "PLACE" }, { kind: "PLACE" }, { kind: "STAY" }] }, { stops: [{ kind: "ACTIVITY" }, { kind: "TRANSPORT" }] }] }]);
    const res = await request(app).get("/api/v1/trips").set("Cookie", await cookie());
    expect(res.body.items[0].counts).toEqual({ places: 2, stays: 1, transport: 1, activities: 1 });
    expect(res.body.items[0].itinerary).toBeUndefined();
  });
});

describe("place filters", () => {
  it("applies featured, tag and keyword filters to published places only, featured first", async () => {
    m.attraction.findMany.mockResolvedValue([]);
    m.attraction.count.mockResolvedValue(0);
    const res = await request(app).get("/api/v1/places?featured=true&tag=waterfalls&q=hebbe");
    expect(res.status).toBe(200);
    const args = m.attraction.findMany.mock.calls[0]![0];
    expect(args.where).toMatchObject({ status: "PUBLISHED", featured: true, tags: { has: "waterfalls" } });
    expect(args.where.OR).toHaveLength(3);
    expect(args.orderBy).toEqual([{ featured: "desc" }, { name: "asc" }]);
  });
  it("rejects unknown tags and filter values", async () => {
    expect((await request(app).get("/api/v1/places?tag=gambling")).status).toBe(400);
    expect((await request(app).get("/api/v1/places?featured=maybe")).status).toBe(400);
  });
  it("filters guides by keyword among published ones", async () => {
    m.travelGuide.findMany.mockResolvedValue([]);
    m.travelGuide.count.mockResolvedValue(0);
    await request(app).get("/api/v1/guides?q=itinerary");
    const where = m.travelGuide.findMany.mock.calls[0]![0].where;
    expect(where.status).toBe("PUBLISHED");
    expect(where.OR).toHaveLength(2);
  });
});

describe("GET /places/:slug/nearby", () => {
  const near = (id: string, name: string, lat: number, lng: number) => ({ id, slug: id, name, latitude: lat, longitude: lng });

  it("returns the nearest other places by straight-line distance and same-area providers", async () => {
    m.attraction.findFirst.mockResolvedValue({ id: "self", area: "Hill", latitude: 13, longitude: 75 });
    m.attraction.findMany.mockResolvedValue([near("far", "Far", 13.5, 75), near("close", "Close", 13.01, 75), near("mid", "Mid", 13.1, 75)]);
    m.listing.findMany.mockResolvedValue([{ id: "l1", slug: "stay" }]);
    const res = await request(app).get("/api/v1/places/hill/nearby");
    expect(res.status).toBe(200);
    expect(res.body.places.map((p: { id: string }) => p.id)).toEqual(["close", "mid", "far"]);
    expect(res.body.places[0].distanceKm).toBeCloseTo(1.1, 1);
    expect(res.body.distanceNote).toMatch(/not road distance/);
    expect(m.attraction.findMany.mock.calls[0]![0].where).toMatchObject({ status: "PUBLISHED", id: { not: "self" }, latitude: { not: null } });
    expect(m.listing.findMany.mock.calls[0]![0].where).toMatchObject({ status: "APPROVED", pausedAt: null, area: { equals: "Hill", mode: "insensitive" } });
  });

  it("returns nothing for distance when the place has no coordinates, and 404s for hidden places", async () => {
    m.attraction.findFirst.mockResolvedValueOnce({ id: "self", area: null, latitude: null, longitude: null });
    const res = await request(app).get("/api/v1/places/hill/nearby");
    expect(res.body).toMatchObject({ places: [], listings: [] });
    expect(m.attraction.findMany).not.toHaveBeenCalled();
    m.attraction.findFirst.mockResolvedValueOnce(null);
    expect((await request(app).get("/api/v1/places/hidden/nearby")).status).toBe(404);
  });
});

describe("GET /listings/:slug/nearby", () => {
  it("uses the listing's coordinates when present; 404 when not public", async () => {
    m.listing.findFirst.mockResolvedValueOnce({ latitude: 13, longitude: 75 });
    m.attraction.findMany.mockResolvedValue([{ id: "p", slug: "p", name: "P", latitude: 13.02, longitude: 75 }]);
    const res = await request(app).get("/api/v1/listings/hill-view/nearby");
    expect(res.status).toBe(200);
    expect(res.body.places[0].id).toBe("p");
    expect(m.listing.findFirst.mock.calls[0]![0].where).toEqual({ slug: "hill-view", status: "APPROVED", pausedAt: null });
    m.listing.findFirst.mockResolvedValueOnce(null);
    expect((await request(app).get("/api/v1/listings/hidden/nearby")).status).toBe(404);
  });
});

describe("images need alt text", () => {
  it("rejects a listing image without alt text and non-https URLs", async () => {
    m.business.findUnique.mockResolvedValue({ id: "b" });
    const post = async (b: object) => request(app).post("/api/v1/provider/listings").set("Cookie", await cookie(["PROVIDER"])).send({ categoryId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", name: "Cosy Room", ...b });
    expect((await post({ imageUrl: "https://example.com/a.jpg" })).status).toBe(400);
    expect((await post({ imageUrl: "http://example.com/a.jpg", imageAlt: "Room" })).status).toBe(400);
  });
});
