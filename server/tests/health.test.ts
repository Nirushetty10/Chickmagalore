import { describe, it, expect, vi } from "vitest";
import request from "supertest";

// Liveness tests need no database; readiness is covered by integration tests (needs Postgres).
vi.mock("../src/database/prisma.js", () => ({ prisma: { $queryRaw: vi.fn() } }));

process.env.NODE_ENV = "test";
process.env.DATABASE_URL ??= "postgresql://x:x@localhost:5432/x";
process.env.FRONTEND_URL = "http://localhost:3000";
process.env.API_BASE_URL = "http://localhost:4000";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-123";

const { createApp } = await import("../src/app.js");

describe("API foundation", () => {
  const app = createApp();

  it("GET /api/v1/health returns ok with a request id", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(res.headers["x-request-id"]).toBeTruthy();
  });

  it("returns a structured 404 for unknown routes", async () => {
    const res = await request(app).get("/api/v1/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(res.body.error.requestId).toBeTruthy();
  });

  it("serves the OpenAPI document", async () => {
    const res = await request(app).get("/api/v1/docs.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\./);
    expect(res.body.paths["/health"]).toBeDefined();
  });
});
