import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import argon2 from "argon2";

const m = vi.hoisted(() => {
  const db = {
    user: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    verificationToken: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    passwordResetToken: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    refreshToken: { create: vi.fn(), updateMany: vi.fn() },
    notification: { create: vi.fn() },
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
const { setEmailSender, UnconfiguredEmailSender, ConsoleEmailSender } = await import("../src/integrations/email.js");

const ME = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const send = vi.fn();
const cookie = async () => `access_token=${await signAccessToken(ME, ["TRAVELER"])}`;
const tokenIn = (text: string) => decodeURIComponent(/token=([^\s&]+)/.exec(text)![1]!);
const GOOD = "correct-horse-battery";

beforeEach(() => {
  vi.clearAllMocks();
  m.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(m) : Promise.all(arg as Promise<unknown>[])));
  send.mockResolvedValue("sent");
  setEmailSender({ mode: "live", send });
});

describe("email modes", () => {
  it("the deployed default delivers nothing and says so; the dev sender only prints", async () => {
    expect(await new UnconfiguredEmailSender().send({ to: "a@example.com", subject: "s", text: "t" })).toBe("not_configured");
    expect(await new ConsoleEmailSender().send({ to: "a@example.com", subject: "s", text: "t" })).toBe("logged");
    expect(new UnconfiguredEmailSender().mode).toBe("none");
    expect(new ConsoleEmailSender().mode).toBe("console");
  });

  it("GET /features reports the real delivery mode", async () => {
    expect((await request(createApp()).get("/api/v1/features")).body).toEqual({ emailDelivery: "live" });
    setEmailSender(new UnconfiguredEmailSender());
    expect((await request(createApp()).get("/api/v1/features")).body).toEqual({ emailDelivery: "none" });
  });
});

describe("forgot password", () => {
  it("emails a one-time link for a real account and stores only the token hash", async () => {
    m.user.findUnique.mockResolvedValue({ id: ME, email: "a@example.com" });
    const res = await request(createApp()).post("/api/v1/auth/forgot-password").send({ email: "A@Example.com" });
    expect(res.status).toBe(202);
    expect(m.user.findUnique.mock.calls[0]![0].where).toEqual({ email: "a@example.com" });
    const mail = send.mock.calls[0]![0];
    expect(mail.to).toBe("a@example.com");
    const raw = tokenIn(mail.text);
    const stored = m.passwordResetToken.create.mock.calls[0]![0].data;
    expect(stored.tokenHash).toBe(hashToken(raw));
    expect(JSON.stringify(stored)).not.toContain(raw);
    expect(stored.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
    expect(m.passwordResetToken.updateMany.mock.calls[0]![0]).toMatchObject({ where: { userId: ME, consumedAt: null } }); // older links die
  });

  it("answers identically for an unknown email and sends nothing", async () => {
    m.user.findUnique.mockResolvedValue(null);
    const known = await request(createApp()).post("/api/v1/auth/forgot-password").send({ email: "nobody@example.com" });
    expect(known.status).toBe(202);
    expect(known.body).toEqual({ ok: true });
    expect(send).not.toHaveBeenCalled();
    expect(m.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it("validates input and is rate limited", async () => {
    expect((await request(createApp()).post("/api/v1/auth/forgot-password").send({ email: "nope" })).status).toBe(400);
    m.user.findUnique.mockResolvedValue(null);
    const app = createApp();
    let last = 0;
    for (let i = 0; i < 6; i++) last = (await request(app).post("/api/v1/auth/forgot-password").send({ email: "x@example.com" })).status;
    expect(last).toBe(429);
  });
});

describe("reset password", () => {
  const valid = (over = {}) => ({ id: "t1", userId: ME, consumedAt: null, expiresAt: new Date(Date.now() + 60_000), ...over });
  const TOKEN = "a".repeat(32);

  it("sets the new password hashed, consumes the link, signs out every session and clears cookies", async () => {
    m.passwordResetToken.findUnique.mockResolvedValue(valid());
    m.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
    m.user.findUnique.mockResolvedValue({ email: "a@example.com" });
    const res = await request(createApp()).post("/api/v1/auth/reset-password").send({ token: TOKEN, password: GOOD });
    expect(res.status).toBe(204);
    expect(m.passwordResetToken.findUnique.mock.calls[0]![0].where).toEqual({ tokenHash: hashToken(TOKEN) });
    const hash = m.user.update.mock.calls[0]![0].data.passwordHash as string;
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await argon2.verify(hash, GOOD)).toBe(true);
    expect(m.passwordResetToken.updateMany.mock.calls[0]![0]).toEqual({ where: { id: "t1", consumedAt: null }, data: { consumedAt: expect.any(Date) } });
    expect(m.refreshToken.updateMany.mock.calls[0]![0].where).toEqual({ userId: ME, revokedAt: null });
    expect(String((res.headers["set-cookie"] as unknown as string[])?.join(";"))).toMatch(/access_token=;/);
    expect(send.mock.calls[0]![0].subject).toMatch(/password was changed/i);
  });

  it("rejects unknown, expired, used and raced links with the same error, changing nothing", async () => {
    const post = () => request(createApp()).post("/api/v1/auth/reset-password").send({ token: TOKEN, password: GOOD });
    for (const row of [null, valid({ expiresAt: new Date(Date.now() - 1000) }), valid({ consumedAt: new Date() })]) {
      m.passwordResetToken.findUnique.mockResolvedValueOnce(row);
      const res = await post();
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("INVALID_TOKEN");
    }
    m.passwordResetToken.findUnique.mockResolvedValueOnce(valid());
    m.passwordResetToken.updateMany.mockResolvedValueOnce({ count: 0 }); // someone else used it first
    expect((await post()).status).toBe(400);
    expect(m.user.update).not.toHaveBeenCalled();
    expect(m.refreshToken.updateMany).not.toHaveBeenCalled();
  });

  it("enforces the password policy and token shape", async () => {
    const post = (b: object) => request(createApp()).post("/api/v1/auth/reset-password").send(b);
    expect((await post({ token: TOKEN, password: "short" })).status).toBe(400);
    expect((await post({ token: "x", password: GOOD })).status).toBe(400);
    expect((await post({ token: TOKEN, password: GOOD, email: "a@b.c" })).status).toBe(400);
    expect(m.passwordResetToken.findUnique).not.toHaveBeenCalled();
  });
});

describe("email verification", () => {
  const TOKEN = "b".repeat(32);

  it("registration sends a verification link but never fails because of email", async () => {
    m.user.create.mockResolvedValue({ id: ME, email: "a@example.com", name: "Asha", roles: [{ role: "TRAVELER" }] });
    m.refreshToken.create.mockResolvedValue({});
    const ok = await request(createApp()).post("/api/v1/auth/register").send({ email: "a@example.com", password: GOOD, name: "Asha" });
    expect(ok.status).toBe(201);
    expect(send.mock.calls[0]![0].text).toMatch(/verify-email\?token=/);
    expect(send.mock.calls[0]![0].to).toBe("a@example.com");
    send.mockRejectedValue(new Error("smtp down"));
    m.verificationToken.create.mockClear();
    const still = await request(createApp()).post("/api/v1/auth/register").send({ email: "b@example.com", password: GOOD, name: "Bo" });
    expect(still.status).toBe(201);
  });

  it("verifies once, marking the user's email verified", async () => {
    m.verificationToken.findUnique.mockResolvedValue({ id: "v1", userId: ME, consumedAt: null, expiresAt: new Date(Date.now() + 60_000) });
    m.verificationToken.updateMany.mockResolvedValue({ count: 1 });
    const res = await request(createApp()).post("/api/v1/auth/verify-email").send({ token: TOKEN });
    expect(res.status).toBe(204);
    expect(m.verificationToken.findUnique.mock.calls[0]![0].where).toEqual({ tokenHash: hashToken(TOKEN) });
    expect(m.user.updateMany.mock.calls[0]![0]).toMatchObject({ where: { id: ME, emailVerifiedAt: null }, data: { emailVerifiedAt: expect.any(Date) } });
  });

  it("rejects bad, expired, used and raced links without verifying anyone", async () => {
    const post = () => request(createApp()).post("/api/v1/auth/verify-email").send({ token: TOKEN });
    const row = (o = {}) => ({ id: "v1", userId: ME, consumedAt: null, expiresAt: new Date(Date.now() + 60_000), ...o });
    for (const r of [null, row({ expiresAt: new Date(Date.now() - 1) }), row({ consumedAt: new Date() })]) {
      m.verificationToken.findUnique.mockResolvedValueOnce(r);
      expect((await post()).status).toBe(400);
    }
    m.verificationToken.findUnique.mockResolvedValueOnce(row());
    m.verificationToken.updateMany.mockResolvedValueOnce({ count: 0 });
    expect((await post()).status).toBe(400);
    expect(m.user.updateMany).not.toHaveBeenCalled();
  });

  it("resend needs sign-in, skips verified accounts, and replaces the old link", async () => {
    expect((await request(createApp()).post("/api/v1/auth/resend-verification")).status).toBe(401);
    m.user.findUnique.mockResolvedValueOnce({ email: "a@example.com", emailVerifiedAt: new Date() });
    const done = await request(createApp()).post("/api/v1/auth/resend-verification").set("Cookie", await cookie());
    expect(done.body).toEqual({ alreadyVerified: true });
    expect(send).not.toHaveBeenCalled();
    m.user.findUnique.mockResolvedValueOnce({ email: "a@example.com", emailVerifiedAt: null });
    const res = await request(createApp()).post("/api/v1/auth/resend-verification").set("Cookie", await cookie());
    expect(res.body).toEqual({ alreadyVerified: false });
    expect(m.verificationToken.updateMany.mock.calls[0]![0]).toMatchObject({ where: { userId: ME, consumedAt: null } });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("limits resends to 3 an hour", async () => {
    m.user.findUnique.mockResolvedValue({ email: "a@example.com", emailVerifiedAt: null });
    const app = createApp();
    const c = await cookie();
    let last = 0;
    for (let i = 0; i < 4; i++) last = (await request(app).post("/api/v1/auth/resend-verification").set("Cookie", c)).status;
    expect(last).toBe(429);
  });
});

