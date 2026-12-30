import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { Prisma } from "@prisma/client";

const m = vi.hoisted(() => {
  const model = () => ({ findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() });
  const db = {
    attraction: model(),
    travelGuide: model(),
    editorialAuthor: model(),
    destination: { findMany: vi.fn() },
    slugRedirect: { deleteMany: vi.fn(), updateMany: vi.fn(), upsert: vi.fn() },
    auditLog: { create: vi.fn(), findMany: vi.fn(), count: vi.fn() },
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
const { signAccessToken } = await import("../src/modules/auth/tokens.js");

const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const DEST_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const AUTHOR_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PLACE_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const as = async (roles: ("TRAVELER" | "PROVIDER" | "ADMIN")[]) => `access_token=${await signAccessToken(ADMIN_ID, roles)}`;
const app = createApp();

beforeEach(() => {
  vi.clearAllMocks();
  m.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(m) : Promise.all(arg as Promise<unknown>[])));
});

const validPlace = { destinationId: DEST_ID, slug: "mullayanagiri", name: "Mullayanagiri" };

describe("authorization", () => {
  it("401 for anonymous, 403 for traveler and provider, 200 for admin", async () => {
    m.attraction.findMany.mockResolvedValue([]);
    m.attraction.count.mockResolvedValue(0);
    expect((await request(app).get("/api/v1/admin/places")).status).toBe(401);
    expect((await request(app).get("/api/v1/admin/places").set("Cookie", await as(["TRAVELER"]))).status).toBe(403);
    expect((await request(app).get("/api/v1/admin/places").set("Cookie", await as(["TRAVELER", "PROVIDER"]))).status).toBe(403);
    expect((await request(app).get("/api/v1/admin/places").set("Cookie", await as(["ADMIN"]))).status).toBe(200);
  });

  it("blocks every admin write for non-admins before touching the database", async () => {
    const cookie = await as(["PROVIDER"]);
    const calls = [
      request(app).post("/api/v1/admin/places").send(validPlace),
      request(app).patch(`/api/v1/admin/places/${PLACE_ID}`).send({ name: "x" }),
      request(app).post("/api/v1/admin/guides").send({}),
      request(app).post("/api/v1/admin/authors").send({ name: "x" }),
      request(app).get("/api/v1/admin/audit-logs"),
    ];
    for (const c of calls) expect((await c.set("Cookie", cookie)).status).toBe(403);
    expect(m.$transaction).not.toHaveBeenCalled();
    expect(m.attraction.create).not.toHaveBeenCalled();
  });
});

describe("places", () => {
  it("creates a draft place and writes an audit entry in the same transaction", async () => {
    m.attraction.create.mockResolvedValue({ id: PLACE_ID, slug: "mullayanagiri", status: "DRAFT" });
    const res = await request(app).post("/api/v1/admin/places").set("Cookie", await as(["ADMIN"])).send(validPlace);
    expect(res.status).toBe(201);
    expect(m.attraction.create.mock.calls[0]![0].data).toMatchObject({ slug: "mullayanagiri", status: "DRAFT", overview: null });
    expect(m.auditLog.create.mock.calls[0]![0].data).toMatchObject({ actorId: ADMIN_ID, action: "place.create", entityType: "Attraction", entityId: PLACE_ID });
    expect(m.$transaction).toHaveBeenCalledTimes(1);
  });

  it("validates slug format, unknown fields and coordinate pairing", async () => {
    const cookie = await as(["ADMIN"]);
    const post = (body: object) => request(app).post("/api/v1/admin/places").set("Cookie", cookie).send(body);
    expect((await post({ ...validPlace, slug: "Not A Slug" })).status).toBe(400);
    expect((await post({ ...validPlace, status: "DRAFT", id: "x" })).status).toBe(400);
    expect((await post({ ...validPlace, latitude: 13.39 })).status).toBe(400);
    expect((await post({ ...validPlace, latitude: 95, longitude: 75 })).status).toBe(400);
    expect(m.attraction.create).not.toHaveBeenCalled();
  });

  it("refuses to publish a place without an overview", async () => {
    const res = await request(app).post("/api/v1/admin/places").set("Cookie", await as(["ADMIN"])).send({ ...validPlace, latitude: 13, longitude: 75, status: "PUBLISHED" });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/overview/);
    expect(m.attraction.create).not.toHaveBeenCalled();
  });

  it("returns 409 for a duplicate slug", async () => {
    m.attraction.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "x" }));
    const res = await request(app).post("/api/v1/admin/places").set("Cookie", await as(["ADMIN"])).send(validPlace);
    expect(res.status).toBe(409);
  });

  it("renaming a slug records a redirect, repoints old redirects and audits the change", async () => {
    m.attraction.findUnique.mockResolvedValue({ id: PLACE_ID, slug: "old-name", status: "PUBLISHED", overview: "Text", latitude: 13, longitude: 75 });
    m.attraction.update.mockResolvedValue({ id: PLACE_ID, slug: "new-name" });
    const res = await request(app).patch(`/api/v1/admin/places/${PLACE_ID}`).set("Cookie", await as(["ADMIN"])).send({ slug: "new-name" });
    expect(res.status).toBe(200);
    expect(m.slugRedirect.deleteMany.mock.calls[0]![0].where).toMatchObject({ kind: "PLACE", oldSlug: "new-name" });
    expect(m.slugRedirect.updateMany.mock.calls[0]![0]).toMatchObject({ where: { kind: "PLACE", newSlug: "old-name" }, data: { newSlug: "new-name" } });
    expect(m.slugRedirect.upsert.mock.calls[0]![0].create).toEqual({ kind: "PLACE", oldSlug: "old-name", newSlug: "new-name" });
    expect(m.auditLog.create.mock.calls[0]![0].data.metadata).toMatchObject({ slugFrom: "old-name", slugTo: "new-name" });
  });

  it("validates publish rules against the merged record on update", async () => {
    m.attraction.findUnique.mockResolvedValue({ id: PLACE_ID, slug: "a", status: "DRAFT", overview: null, latitude: null, longitude: null });
    const res = await request(app).patch(`/api/v1/admin/places/${PLACE_ID}`).set("Cookie", await as(["ADMIN"])).send({ status: "PUBLISHED" });
    expect(res.status).toBe(400);
    expect(m.attraction.update).not.toHaveBeenCalled();
  });

  it("404 for an unknown place and 400 for a malformed id", async () => {
    const cookie = await as(["ADMIN"]);
    m.attraction.findUnique.mockResolvedValue(null);
    expect((await request(app).patch(`/api/v1/admin/places/${PLACE_ID}`).set("Cookie", cookie).send({ name: "x" })).status).toBe(404);
    expect((await request(app).get("/api/v1/admin/places/not-a-uuid").set("Cookie", cookie)).status).toBe(400);
  });
});

describe("guides", () => {
  const validGuide = { slug: "chikmagalur-3-day-itinerary", title: "3 days", summary: "Plan", authorId: AUTHOR_ID };

  it("publishing without a date publishes now", async () => {
    m.travelGuide.create.mockResolvedValue({ id: "g1", slug: validGuide.slug, status: "PUBLISHED" });
    const res = await request(app).post("/api/v1/admin/guides").set("Cookie", await as(["ADMIN"])).send({ ...validGuide, body: "Content", status: "PUBLISHED" });
    expect(res.status).toBe(201);
    expect(m.travelGuide.create.mock.calls[0]![0].data.publishedAt).toBeInstanceOf(Date);
  });

  it("requires body to publish and alt text for a hero image", async () => {
    const cookie = await as(["ADMIN"]);
    const post = (b: object) => request(app).post("/api/v1/admin/guides").set("Cookie", cookie).send({ ...validGuide, ...b });
    expect((await post({ status: "PUBLISHED", body: "" })).status).toBe(400);
    expect((await post({ heroImageUrl: "https://example.com/a.jpg" })).status).toBe(400);
    expect(m.travelGuide.create).not.toHaveBeenCalled();
  });

  it("keeps an existing publish date when a published guide is edited", async () => {
    const original = new Date("2026-01-01T00:00:00Z");
    m.travelGuide.findUnique.mockResolvedValue({ id: "g1", slug: "s", status: "PUBLISHED", body: "x", heroImageUrl: null, heroImageAlt: null, publishedAt: original });
    m.travelGuide.update.mockResolvedValue({ id: "g1" });
    const res = await request(app).patch("/api/v1/admin/guides/11111111-1111-4111-8111-111111111111").set("Cookie", await as(["ADMIN"])).send({ title: "New title" });
    expect(res.status).toBe(200);
    expect(m.travelGuide.update.mock.calls[0]![0].data.publishedAt).toBeUndefined();
  });
});

describe("audit logs", () => {
  it("lists entries newest first with pagination", async () => {
    m.auditLog.findMany.mockResolvedValue([{ id: "1", action: "place.create" }]);
    m.auditLog.count.mockResolvedValue(1);
    const res = await request(app).get("/api/v1/admin/audit-logs").set("Cookie", await as(["ADMIN"]));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(m.auditLog.findMany.mock.calls[0]![0].orderBy).toEqual({ createdAt: "desc" });
  });
});
