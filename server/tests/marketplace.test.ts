import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { Prisma } from "@prisma/client";

const m = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  destination: { findUnique: vi.fn() },
  business: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  listing: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
  listingModerationEvent: { create: vi.fn() },
  listingCategory: { findMany: vi.fn() },
  auditLog: { create: vi.fn() },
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
const { slugify, createWithUniqueSlug } = await import("../src/utils/slug.js");
const { nextStatus, adminRules, providerRules } = await import("../src/modules/listings/listing.transitions.js");

const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const LID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const CAT = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const as = async (roles: ("TRAVELER" | "PROVIDER" | "ADMIN")[]) => `access_token=${await signAccessToken(USER, roles)}`;
const app = createApp();

const complete = { id: LID, status: "DRAFT", shortDescription: "Cosy", description: "Long text", area: "Mullayanagiri", contactPhone: "+919876543210", whatsappPhone: null, latitude: null, longitude: null, priceFrom: null, priceBasis: null };
const collision = () => new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "x", meta: { target: ["slug"] } });

beforeEach(() => {
  vi.clearAllMocks();
  m.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(m) : Promise.all(arg as Promise<unknown>[])));
  // Provider routes require a verified email address.
  m.user.findUnique.mockResolvedValue({ emailVerifiedAt: new Date() });
});

describe("pure rules", () => {
  it("slugify", () => {
    expect(slugify("Hill View Homestay & Café!")).toBe("hill-view-homestay-cafe");
    expect(slugify("!!")).toBe("listing");
  });
  it("tries slug-2, slug-3 on collisions and rethrows other errors", async () => {
    const tried: string[] = [];
    const out = await createWithUniqueSlug("Hill View", async (s) => { tried.push(s); if (tried.length < 3) throw collision(); return s; });
    expect(out).toBe("hill-view-3");
    expect(tried).toEqual(["hill-view", "hill-view-2", "hill-view-3"]);
    await expect(createWithUniqueSlug("x y", async () => { throw new Error("boom"); })).rejects.toThrow("boom");
  });
  it("transition table", () => {
    expect(nextStatus(adminRules.APPROVE, "PENDING_REVIEW")).toBe("APPROVED");
    expect(() => nextStatus(adminRules.APPROVE, "DRAFT")).toThrow(/Cannot move/);
    expect(() => nextStatus(adminRules.REJECT, "PENDING_REVIEW", " ")).toThrow(/note/);
    expect(nextStatus(adminRules.REINSTATE, "SUSPENDED")).toBe("APPROVED");
    expect(() => nextStatus(providerRules.SUBMIT, "APPROVED")).toThrow();
    expect(() => nextStatus(providerRules.SUBMIT, "SUSPENDED")).toThrow();
  });
});

describe("public listings", () => {
  it("only ever queries approved, unpaused listings, with filters applied", async () => {
    m.listing.findMany.mockResolvedValue([]);
    m.listing.count.mockResolvedValue(0);
    const res = await request(app).get("/api/v1/listings?category=stays&q=hill&verified=true&sort=price_asc");
    expect(res.status).toBe(200);
    const args = m.listing.findMany.mock.calls[0]![0];
    expect(args.where).toMatchObject({ status: "APPROVED", pausedAt: null, category: { slug: "stays" }, verifiedAt: { not: null } });
    expect(args.where.OR).toHaveLength(3);
    expect(args.orderBy[0]).toEqual({ priceFrom: { sort: "asc", nulls: "last" } });
    expect(JSON.stringify(args.select)).not.toMatch(/ownerId|email/);
  });

  it("404s for a listing that is not publicly visible", async () => {
    m.listing.findFirst.mockResolvedValue(null);
    const res = await request(app).get("/api/v1/listings/secret");
    expect(res.status).toBe(404);
    expect(m.listing.findFirst.mock.calls[0]![0].where).toEqual({ slug: "secret", status: "APPROVED", pausedAt: null });
  });

  it("rejects unknown sort values and oversized pages", async () => {
    expect((await request(app).get("/api/v1/listings?sort=random")).status).toBe(400);
    expect((await request(app).get("/api/v1/listings?pageSize=999")).status).toBe(400);
  });
});

describe("provider access", () => {
  it("requires the PROVIDER role", async () => {
    expect((await request(app).get("/api/v1/provider/listings")).status).toBe(401);
    expect((await request(app).get("/api/v1/provider/listings").set("Cookie", await as(["TRAVELER"]))).status).toBe(403);
    expect((await request(app).get("/api/v1/provider/listings").set("Cookie", await as(["ADMIN"]))).status).toBe(403);
  });

  it("scopes every lookup to the owner, so another provider's listing is a 404", async () => {
    m.listing.findFirst.mockResolvedValue(null);
    const cookie = await as(["TRAVELER", "PROVIDER"]);
    for (const [method, path] of [["get", ""], ["patch", ""], ["post", "/submit"], ["post", "/archive"], ["post", "/pause"]] as const) {
      const res = await request(app)[method](`/api/v1/provider/listings/${LID}${path}`).set("Cookie", cookie).send(method === "patch" ? { name: "Hacked" } : {});
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    for (const call of m.listing.findFirst.mock.calls) expect(call[0].where).toMatchObject({ id: LID, business: { ownerId: USER } });
    expect(m.listing.update).not.toHaveBeenCalled();
  });
});

describe("business and listing creation", () => {
  it("creates a business with a generated slug and the caller as owner", async () => {
    m.business.create.mockResolvedValue({ id: "b1", slug: "hill-view" });
    const res = await request(app).post("/api/v1/provider/business").set("Cookie", await as(["PROVIDER"])).send({ name: "Hill View", phone: "+91 98765 43210" });
    expect(res.status).toBe(201);
    expect(m.business.create.mock.calls[0]![0].data).toMatchObject({ slug: "hill-view", ownerId: USER, phone: "+919876543210" });
  });

  it("refuses a second business for the same account", async () => {
    m.business.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "x", meta: { target: ["ownerId"] } }));
    const res = await request(app).post("/api/v1/provider/business").set("Cookie", await as(["PROVIDER"])).send({ name: "Another" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("BUSINESS_EXISTS");
  });

  it("requires a business before a listing, and validates cross-field rules", async () => {
    const cookie = await as(["PROVIDER"]);
    const body = { categoryId: CAT, name: "Cosy Room" };
    m.business.findUnique.mockResolvedValueOnce(null);
    expect((await request(app).post("/api/v1/provider/listings").set("Cookie", cookie).send(body)).body.error.code).toBe("BUSINESS_REQUIRED");
    expect((await request(app).post("/api/v1/provider/listings").set("Cookie", cookie).send({ ...body, priceFrom: 2500 })).status).toBe(400);
    expect((await request(app).post("/api/v1/provider/listings").set("Cookie", cookie).send({ ...body, whatsappPhone: "abc" })).status).toBe(400);
    expect((await request(app).post("/api/v1/provider/listings").set("Cookie", cookie).send({ ...body, status: "APPROVED" })).status).toBe(400);
    expect((await request(app).post("/api/v1/provider/listings").set("Cookie", cookie).send({ ...body, verifiedAt: "2026-01-01" })).status).toBe(400);
  });

  it("creates a DRAFT with a moderation event", async () => {
    m.business.findUnique.mockResolvedValue({ id: "b1" });
    m.listing.create.mockResolvedValue({ id: LID, slug: "cosy-room", status: "DRAFT" });
    const res = await request(app).post("/api/v1/provider/listings").set("Cookie", await as(["PROVIDER"])).send({ categoryId: CAT, name: "Cosy Room", priceFrom: 2500, priceBasis: "PER_NIGHT" });
    expect(res.status).toBe(201);
    expect(m.listing.create.mock.calls[0]![0].data).toMatchObject({ businessId: "b1", slug: "cosy-room", priceFrom: 2500, priceBasis: "PER_NIGHT" });
    expect(m.listing.create.mock.calls[0]![0].data.status).toBeUndefined();
    expect(m.listingModerationEvent.create.mock.calls[0]![0].data).toMatchObject({ toStatus: "DRAFT", actorId: USER });
  });
});

describe("provider lifecycle", () => {
  const cookieP = () => as(["PROVIDER"]);

  it("blocks submitting an incomplete listing and lists what is missing", async () => {
    m.listing.findFirst.mockResolvedValue({ ...complete, description: null, contactPhone: null });
    const res = await request(app).post(`/api/v1/provider/listings/${LID}/submit`).set("Cookie", await cookieP());
    expect(res.status).toBe(400);
    expect(res.body.error.details.missing).toEqual(["description", "a contact or WhatsApp number"]);
    expect(m.listing.update).not.toHaveBeenCalled();
  });

  it("submits a complete draft for review and records the event", async () => {
    m.listing.findFirst.mockResolvedValue(complete);
    m.listing.update.mockResolvedValue({ ...complete, status: "PENDING_REVIEW" });
    const res = await request(app).post(`/api/v1/provider/listings/${LID}/submit`).set("Cookie", await cookieP());
    expect(res.status).toBe(200);
    expect(m.listing.update.mock.calls[0]![0].data).toEqual({ status: "PENDING_REVIEW" });
    expect(m.listingModerationEvent.create.mock.calls[0]![0].data).toMatchObject({ fromStatus: "DRAFT", toStatus: "PENDING_REVIEW" });
  });

  it("will not resubmit an approved or suspended listing", async () => {
    for (const status of ["APPROVED", "SUSPENDED", "PENDING_REVIEW"]) {
      m.listing.findFirst.mockResolvedValue({ ...complete, status });
      expect((await request(app).post(`/api/v1/provider/listings/${LID}/submit`).set("Cookie", await cookieP())).status).toBe(409);
    }
  });

  it("sends an edited APPROVED listing back to review and unpauses it", async () => {
    m.listing.findFirst.mockResolvedValue({ ...complete, status: "APPROVED" });
    m.listing.update.mockResolvedValue({});
    const res = await request(app).patch(`/api/v1/provider/listings/${LID}`).set("Cookie", await cookieP()).send({ description: "New text" });
    expect(res.status).toBe(200);
    expect(m.listing.update.mock.calls[0]![0].data).toMatchObject({ description: "New text", status: "PENDING_REVIEW", pausedAt: null });
    expect(m.listingModerationEvent.create.mock.calls[0]![0].data).toMatchObject({ fromStatus: "APPROVED", toStatus: "PENDING_REVIEW" });
  });

  it("does not let providers edit suspended or archived listings", async () => {
    for (const status of ["SUSPENDED", "ARCHIVED"]) {
      m.listing.findFirst.mockResolvedValue({ ...complete, status });
      expect((await request(app).patch(`/api/v1/provider/listings/${LID}`).set("Cookie", await cookieP()).send({ name: "x1" })).status).toBe(409);
    }
  });

  it("pauses only approved listings", async () => {
    m.listing.findFirst.mockResolvedValue({ ...complete, status: "DRAFT" });
    expect((await request(app).post(`/api/v1/provider/listings/${LID}/pause`).set("Cookie", await cookieP())).status).toBe(409);
    m.listing.findFirst.mockResolvedValue({ ...complete, status: "APPROVED" });
    m.listing.update.mockResolvedValue({});
    expect((await request(app).post(`/api/v1/provider/listings/${LID}/pause`).set("Cookie", await cookieP())).status).toBe(200);
    expect(m.listing.update.mock.calls[0]![0].data.pausedAt).toBeInstanceOf(Date);
  });
});

describe("admin moderation", () => {
  const url = `/api/v1/admin/listings/${LID}/moderation`;
  const admin = () => as(["ADMIN"]);

  it("is admin-only", async () => {
    expect((await request(app).post(url).set("Cookie", await as(["PROVIDER"])).send({ decision: "APPROVE" })).status).toBe(403);
    expect(m.listing.update).not.toHaveBeenCalled();
  });

  it("approves a pending listing with an event and audit entry, without verifying it", async () => {
    m.listing.findUnique.mockResolvedValue({ id: LID, status: "PENDING_REVIEW" });
    m.listing.update.mockResolvedValue({ id: LID, status: "APPROVED" });
    const res = await request(app).post(url).set("Cookie", await admin()).send({ decision: "APPROVE" });
    expect(res.status).toBe(200);
    expect(m.listing.update.mock.calls[0]![0].data).toEqual({ status: "APPROVED" });
    expect(m.listingModerationEvent.create.mock.calls[0]![0].data).toMatchObject({ actorId: USER, fromStatus: "PENDING_REVIEW", toStatus: "APPROVED" });
    expect(m.auditLog.create.mock.calls[0]![0].data).toMatchObject({ action: "listing.approve", entityId: LID });
  });

  it("requires a note to reject, request changes or suspend", async () => {
    m.listing.findUnique.mockResolvedValue({ id: LID, status: "PENDING_REVIEW" });
    expect((await request(app).post(url).set("Cookie", await admin()).send({ decision: "REJECT" })).status).toBe(400);
    expect((await request(app).post(url).set("Cookie", await admin()).send({ decision: "REQUEST_CHANGES", note: "  " })).status).toBe(400);
    expect(m.listing.update).not.toHaveBeenCalled();
    m.listing.update.mockResolvedValue({});
    expect((await request(app).post(url).set("Cookie", await admin()).send({ decision: "REJECT", note: "Photos missing" })).status).toBe(200);
  });

  it("rejects invalid transitions with 409", async () => {
    m.listing.findUnique.mockResolvedValue({ id: LID, status: "DRAFT" });
    const res = await request(app).post(url).set("Cookie", await admin()).send({ decision: "APPROVE" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("INVALID_TRANSITION");
  });

  it("suspending also clears any provider pause flag; verification is a separate audited action", async () => {
    m.listing.findUnique.mockResolvedValue({ id: LID, status: "APPROVED" });
    m.listing.update.mockResolvedValue({});
    await request(app).post(url).set("Cookie", await admin()).send({ decision: "SUSPEND", note: "Complaints" });
    expect(m.listing.update.mock.calls[0]![0].data).toEqual({ status: "SUSPENDED", pausedAt: null });
    const v = await request(app).patch(`/api/v1/admin/listings/${LID}/verification`).set("Cookie", await admin()).send({ verified: true });
    expect(v.status).toBe(200);
    expect(m.listing.update.mock.calls[1]![0].data.verifiedAt).toBeInstanceOf(Date);
    expect(m.auditLog.create.mock.calls.at(-1)![0].data.action).toBe("listing.verify");
  });
});
