import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";

const m = vi.hoisted(() => ({
  attraction: { findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn() },
  travelGuide: { findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn() },
  slugRedirect: { findUnique: vi.fn() },
  $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
  $queryRaw: vi.fn(),
}));
vi.mock("../src/database/prisma.js", () => ({ prisma: m }));

process.env.NODE_ENV = "test";
process.env.DATABASE_URL ??= "postgresql://x:x@localhost:5432/x";
process.env.FRONTEND_URL = "http://localhost:3000";
process.env.API_BASE_URL = "http://localhost:4000";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-123";

const { createApp } = await import("../src/app.js");
const app = createApp();

beforeEach(() => vi.clearAllMocks());

describe("GET /places", () => {
  it("queries only PUBLISHED attractions and paginates", async () => {
    m.attraction.findMany.mockResolvedValue(Array.from({ length: 25 }, (_, i) => ({ slug: `p${i}`, name: `P${String(i).padStart(2, "0")}`, tags: [] })));
    const res = await request(app).get("/api/v1/places?page=2&pageSize=10");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 2, pageSize: 10, total: 25, totalPages: 3 });
    const args = m.attraction.findMany.mock.calls[0]![0];
    expect(args.where).toEqual({ status: "PUBLISHED" });
    expect(args.take).toBe(500);
    expect(res.body.items.map((p: { slug: string }) => p.slug)).toEqual(Array.from({ length: 10 }, (_, i) => `p${i + 10}`));
  });

  it("rejects an oversized page size", async () => {
    const res = await request(app).get("/api/v1/places?pageSize=500");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("BAD_REQUEST");
    expect(m.attraction.findMany).not.toHaveBeenCalled();
  });
});

describe("GET /places/:slug", () => {
  it("returns 404 when the place is missing or unpublished", async () => {
    m.attraction.findFirst.mockResolvedValue(null);
    m.slugRedirect.findUnique.mockResolvedValue(null);
    const res = await request(app).get("/api/v1/places/secret-draft");
    expect(res.status).toBe(404);
    expect(m.attraction.findFirst.mock.calls[0]![0].where).toEqual({ slug: "secret-draft", status: "PUBLISHED" });
  });

  it("301-redirects a renamed slug", async () => {
    m.attraction.findFirst.mockResolvedValue(null);
    m.slugRedirect.findUnique.mockResolvedValue({ newSlug: "new-name" });
    const res = await request(app).get("/api/v1/places/old-name").redirects(0);
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe("/api/v1/places/new-name");
  });
});

describe("guides", () => {
  it("only lists published guides whose publish date has passed", async () => {
    m.travelGuide.findMany.mockResolvedValue([]);
    m.travelGuide.count.mockResolvedValue(0);
    const res = await request(app).get("/api/v1/guides");
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
    const where = m.travelGuide.findMany.mock.calls[0]![0].where;
    expect(where.status).toBe("PUBLISHED");
    expect(where.publishedAt.lte).toBeInstanceOf(Date);
  });

  it("returns 404 for an unpublished guide", async () => {
    m.travelGuide.findFirst.mockResolvedValue(null);
    m.slugRedirect.findUnique.mockResolvedValue(null);
    expect((await request(app).get("/api/v1/guides/draft")).status).toBe(404);
  });
});
