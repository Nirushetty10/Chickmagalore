import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import request from "supertest";
import argon2 from "argon2";
import { Prisma } from "@prisma/client";

const m = vi.hoisted(() => {
  const db = {
    user: { create: vi.fn(), findUnique: vi.fn() },
    refreshToken: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
  };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : Promise.all(arg as Promise<unknown>[])));
  return db;
});
vi.mock("../src/database/prisma.js", () => ({ prisma: m }));

process.env.NODE_ENV = "test";
process.env.DATABASE_URL ??= "postgresql://x:x@localhost:5432/x";
process.env.FRONTEND_URL = "http://localhost:3000";
process.env.API_BASE_URL = "http://localhost:4000";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-123";

const { createApp } = await import("../src/app.js");
const { requireRole } = await import("../src/middleware/auth.js");
const { hashToken } = await import("../src/modules/auth/tokens.js");

const PASSWORD = "correct-horse-battery";
const userRow = { id: "11111111-1111-1111-1111-111111111111", email: "a@example.com", name: "Asha", roles: [{ role: "TRAVELER" }] };
let passwordHash: string;
beforeAll(async () => {
  passwordHash = await argon2.hash(PASSWORD, { type: argon2.argon2id });
});
beforeEach(() => {
  vi.clearAllMocks();
  m.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(m) : Promise.all(arg as Promise<unknown>[])));
  m.refreshToken.create.mockResolvedValue({});
});

const cookieHeader = (res: request.Response) => (res.headers["set-cookie"] as unknown as string[]) ?? [];
const cookie = (res: request.Response, name: string) => cookieHeader(res).find((c) => c.startsWith(`${name}=`));
const cookieValue = (res: request.Response, name: string) => cookie(res, name)!.split(";")[0]!.split("=")[1]!;

describe("register", () => {
  it("creates a TRAVELER, hashes the password and sets httpOnly cookies", async () => {
    m.user.create.mockResolvedValue(userRow);
    const res = await request(createApp()).post("/api/v1/auth/register").send({ email: "A@Example.com", password: PASSWORD, name: "Asha" });
    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({ id: userRow.id, email: "a@example.com", name: "Asha", roles: ["TRAVELER"] });
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
    const data = m.user.create.mock.calls[0]![0].data;
    expect(data.email).toBe("a@example.com");
    expect(data.passwordHash).toMatch(/^\$argon2id\$/);
    expect(data.passwordHash).not.toContain(PASSWORD);
    expect(cookie(res, "access_token")).toMatch(/HttpOnly/i);
    expect(cookie(res, "refresh_token")).toMatch(/HttpOnly/i);
    expect(cookie(res, "refresh_token")).toMatch(/Path=\/api\/v1\/auth/);
  });

  it("rejects short passwords and attempts to self-assign ADMIN", async () => {
    const app = createApp();
    expect((await request(app).post("/api/v1/auth/register").send({ email: "a@example.com", password: "short", name: "A" })).status).toBe(400);
    expect((await request(app).post("/api/v1/auth/register").send({ email: "a@example.com", password: PASSWORD, name: "A", accountType: "ADMIN" })).status).toBe(400);
    expect((await request(app).post("/api/v1/auth/register").send({ email: "a@example.com", password: PASSWORD, name: "A", roles: ["ADMIN"] })).status).toBe(400);
    expect(m.user.create).not.toHaveBeenCalled();
  });

  it("returns 409 for a duplicate email", async () => {
    m.user.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "x" }));
    const res = await request(createApp()).post("/api/v1/auth/register").send({ email: "a@example.com", password: PASSWORD, name: "A" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });
});

describe("login", () => {
  it("signs in with correct credentials", async () => {
    m.user.findUnique.mockResolvedValue({ ...userRow, passwordHash });
    const res = await request(createApp()).post("/api/v1/auth/login").send({ email: "a@example.com", password: PASSWORD });
    expect(res.status).toBe(200);
    expect(cookie(res, "access_token")).toBeTruthy();
  });

  it("gives the same generic error for a wrong password and an unknown email", async () => {
    const app = createApp();
    m.user.findUnique.mockResolvedValueOnce({ ...userRow, passwordHash });
    const wrongPw = await request(app).post("/api/v1/auth/login").send({ email: "a@example.com", password: "wrong-password" });
    m.user.findUnique.mockResolvedValueOnce(null);
    const unknown = await request(app).post("/api/v1/auth/login").send({ email: "nobody@example.com", password: "whatever-password" });
    expect(wrongPw.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPw.body.error.message).toBe(unknown.body.error.message);
    expect(cookieHeader(wrongPw)).toEqual([]);
  });

  it("rate limits repeated attempts", async () => {
    m.user.findUnique.mockResolvedValue(null);
    const app = createApp();
    let last = 0;
    for (let i = 0; i < 11; i++) {
      last = (await request(app).post("/api/v1/auth/login").send({ email: "x@example.com", password: "whatever-password" })).status;
    }
    expect(last).toBe(429);
  });
});

describe("/me and sessions", () => {
  it("requires authentication", async () => {
    expect((await request(createApp()).get("/api/v1/auth/me")).status).toBe(401);
  });

  it("returns the current user when the access cookie is valid", async () => {
    const app = createApp();
    m.user.findUnique.mockResolvedValueOnce({ ...userRow, passwordHash });
    const login = await request(app).post("/api/v1/auth/login").send({ email: "a@example.com", password: PASSWORD });
    m.user.findUnique.mockResolvedValueOnce(userRow);
    const me = await request(app).get("/api/v1/auth/me").set("Cookie", `access_token=${cookieValue(login, "access_token")}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("a@example.com");
  });

  it("rejects a tampered access token", async () => {
    const res = await request(createApp()).get("/api/v1/auth/me").set("Cookie", "access_token=not.a.jwt");
    expect(res.status).toBe(401);
  });
});

describe("refresh rotation", () => {
  const active = { id: "r1", familyId: "fam-1", revokedAt: null, expiresAt: new Date(Date.now() + 60_000), user: userRow };

  it("revokes the old token and issues a new one in the same family", async () => {
    m.refreshToken.findUnique.mockResolvedValue(active);
    m.refreshToken.updateMany.mockResolvedValue({ count: 1 });
    const res = await request(createApp()).post("/api/v1/auth/refresh").set("Cookie", "refresh_token=old-token");
    expect(res.status).toBe(200);
    expect(m.refreshToken.findUnique.mock.calls[0]![0].where.tokenHash).toBe(hashToken("old-token"));
    expect(m.refreshToken.create.mock.calls[0]![0].data.familyId).toBe("fam-1");
    expect(cookieValue(res, "refresh_token")).not.toBe("old-token");
  });

  it("treats reuse of a revoked token as theft: revokes the family and clears cookies", async () => {
    m.refreshToken.findUnique.mockResolvedValue({ ...active, revokedAt: new Date() });
    m.refreshToken.updateMany.mockResolvedValue({ count: 3 });
    const res = await request(createApp()).post("/api/v1/auth/refresh").set("Cookie", "refresh_token=stolen");
    expect(res.status).toBe(401);
    expect(m.refreshToken.create).not.toHaveBeenCalled();
    expect(m.refreshToken.updateMany.mock.calls[0]![0].where).toEqual({ familyId: "fam-1", revokedAt: null });
    expect(cookie(res, "refresh_token")).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it("rejects expired and unknown tokens", async () => {
    const app = createApp();
    m.refreshToken.findUnique.mockResolvedValueOnce({ ...active, expiresAt: new Date(Date.now() - 1000) });
    expect((await request(app).post("/api/v1/auth/refresh").set("Cookie", "refresh_token=a")).status).toBe(401);
    m.refreshToken.findUnique.mockResolvedValueOnce(null);
    expect((await request(app).post("/api/v1/auth/refresh").set("Cookie", "refresh_token=b")).status).toBe(401);
    expect((await request(app).post("/api/v1/auth/refresh")).status).toBe(401);
  });
});

describe("logout", () => {
  it("revokes the session family and clears cookies", async () => {
    m.refreshToken.findUnique.mockResolvedValue({ familyId: "fam-9" });
    m.refreshToken.updateMany.mockResolvedValue({ count: 2 });
    const res = await request(createApp()).post("/api/v1/auth/logout").set("Cookie", "refresh_token=tok");
    expect(res.status).toBe(204);
    expect(m.refreshToken.updateMany.mock.calls[0]![0].where).toEqual({ familyId: "fam-9", revokedAt: null });
  });
});

describe("CSRF origin check", () => {
  it("blocks unsafe requests from another origin and allows the frontend origin", async () => {
    const app = createApp();
    const evil = await request(app).post("/api/v1/auth/logout").set("Origin", "https://evil.example");
    expect(evil.status).toBe(403);
    expect(evil.body.error.code).toBe("BAD_ORIGIN");
    const ok = await request(app).post("/api/v1/auth/logout").set("Origin", "http://localhost:3000");
    expect(ok.status).toBe(204);
  });
});

describe("requireRole", () => {
  const run = (user: { id: string; roles: ("TRAVELER" | "PROVIDER" | "ADMIN")[] } | undefined) => {
    const next = vi.fn();
    requireRole("ADMIN")({ user } as never, {} as never, next);
    return next.mock.calls[0]![0] as { statusCode?: number } | undefined;
  };
  it("401 without a user, 403 without the role, passes with the role", () => {
    expect(run(undefined)?.statusCode).toBe(401);
    expect(run({ id: "1", roles: ["TRAVELER", "PROVIDER"] })?.statusCode).toBe(403);
    expect(run({ id: "1", roles: ["ADMIN"] })).toBeUndefined();
  });
});
