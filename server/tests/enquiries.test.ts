import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";

const m = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  listing: { findFirst: vi.fn() },
  enquiry: { findFirst: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
  enquiryMessage: { create: vi.fn() },
  enquiryStatusHistory: { create: vi.fn() },
  quote: { create: vi.fn(), count: vi.fn() },
  notification: { create: vi.fn(), findMany: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
  listingEvent: { create: vi.fn(), groupBy: vi.fn() },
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
const { signAccessToken, hashToken } = await import("../src/modules/auth/tokens.js");
const { canTransition } = await import("../src/modules/enquiries/enquiry.transitions.js");
const { setEmailSender } = await import("../src/integrations/email.js");

const PROVIDER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TRAVELER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const EID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const REF = "CHK-ABCD2345";
const as = async (id: string, roles: ("TRAVELER" | "PROVIDER" | "ADMIN")[]) => `access_token=${await signAccessToken(id, roles)}`;
const send = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  m.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(m) : Promise.all(arg as Promise<unknown>[])));
  // Provider routes require a verified email address.
  m.user.findUnique.mockResolvedValue({ emailVerifiedAt: new Date() });
  send.mockResolvedValue("sent");
  setEmailSender({ mode: "live", send });
});

const listing = { id: "l1", name: "Hill View", business: { ownerId: PROVIDER, owner: { email: "owner@example.com" } } };
const valid = { listingSlug: "hill-view", travelerName: "Asha", travelerEmail: "asha@example.com", message: "Two nights in December please", consent: true };
const futureDay = () => new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);

describe("transition table", () => {
  it("allows only the defined moves per actor", () => {
    expect(canTransition("PROVIDER", "NEW", "CONTACTED")).toBe(true);
    expect(canTransition("PROVIDER", "NEW", "ACCEPTED")).toBe(false); // a provider cannot accept on the traveler's behalf
    expect(canTransition("PROVIDER", "QUOTE_SENT", "QUOTE_SENT")).toBe(true);
    expect(canTransition("PROVIDER", "ACCEPTED", "COMPLETED")).toBe(true);
    expect(canTransition("PROVIDER", "QUOTE_SENT", "COMPLETED")).toBe(false);
    expect(canTransition("TRAVELER", "QUOTE_SENT", "ACCEPTED")).toBe(true);
    expect(canTransition("TRAVELER", "NEW", "ACCEPTED")).toBe(false); // nothing to accept before a quote
    expect(canTransition("TRAVELER", "ACCEPTED", "CANCELLED")).toBe(true);
    for (const t of ["DECLINED", "CANCELLED", "COMPLETED"] as const) {
      for (const to of ["NEW", "CONTACTED", "QUOTE_SENT", "ACCEPTED", "COMPLETED"] as const) {
        expect(canTransition("PROVIDER", t, to) || canTransition("TRAVELER", t, to) || canTransition("ADMIN", t, to)).toBe(false);
      }
    }
    expect(canTransition("ADMIN", "NEW", "ASSIGNED")).toBe(true);
  });
});

describe("POST /enquiries", () => {
  it("records the enquiry, returns the private token once and stores only its hash", async () => {
    m.listing.findFirst.mockResolvedValue(listing);
    m.enquiry.findFirst.mockResolvedValue(null);
    m.enquiry.create.mockImplementation(async ({ data }) => ({ id: EID, reference: data.reference }));
    const res = await request(createApp()).post("/api/v1/enquiries").send({ ...valid, startDate: futureDay(), travelerCount: 2 });
    expect(res.status).toBe(201);
    expect(res.body.reference).toMatch(/^CHK-[A-Z2-9]{8}$/);
    expect(res.body.accessToken).toBeTruthy();
    const data = m.enquiry.create.mock.calls[0]![0].data;
    expect(data.accessTokenHash).toBe(hashToken(res.body.accessToken));
    expect(JSON.stringify(data)).not.toContain(res.body.accessToken);
    expect(data).toMatchObject({ listingId: "l1", travelerName: "Asha", travelerCount: 2 });
    expect(data.consentAt).toBeInstanceOf(Date);
    expect(m.enquiryStatusHistory.create.mock.calls[0]![0].data).toMatchObject({ fromStatus: null, toStatus: "NEW" });
  });

  it("only targets publicly visible listings", async () => {
    m.listing.findFirst.mockResolvedValue(null);
    const res = await request(createApp()).post("/api/v1/enquiries").send(valid);
    expect(res.status).toBe(404);
    expect(m.listing.findFirst.mock.calls[0]![0].where).toEqual({ slug: "hill-view", status: "APPROVED", pausedAt: null });
    expect(m.enquiry.create).not.toHaveBeenCalled();
  });

  it("notifies the provider without leaking traveler contact details, and tells the truth about email", async () => {
    m.listing.findFirst.mockResolvedValue(listing);
    m.enquiry.findFirst.mockResolvedValue(null);
    m.enquiry.create.mockResolvedValue({ id: EID, reference: "CHK-ZZZZZZZZ" });
    await request(createApp()).post("/api/v1/enquiries").send({ ...valid, travelerPhone: "+91 98765 43210" });
    const toProvider = send.mock.calls.find((c) => c[0].to === "owner@example.com")![0];
    expect(toProvider.text + toProvider.subject).not.toMatch(/asha@example\.com|9876543210|December/);
    expect(m.notification.create.mock.calls[0]![0].data).toMatchObject({ userId: PROVIDER, kind: "enquiry.new" });
    const toTraveler = send.mock.calls.find((c) => c[0].to === "asha@example.com")![0];
    expect(toTraveler.text).toMatch(/not a booking/);
  });

  it("still succeeds when the email provider fails or is not configured", async () => {
    m.listing.findFirst.mockResolvedValue(listing);
    m.enquiry.findFirst.mockResolvedValue(null);
    m.enquiry.create.mockResolvedValue({ id: EID, reference: "CHK-ZZZZZZZZ" });
    send.mockRejectedValue(new Error("smtp down"));
    expect((await request(createApp()).post("/api/v1/enquiries").send(valid)).status).toBe(201);
  });

  it("silently ignores honeypot submissions without storing anything", async () => {
    const res = await request(createApp()).post("/api/v1/enquiries").send({ ...valid, website: "http://spam.example" });
    expect(res.status).toBe(201);
    expect(m.enquiry.create).not.toHaveBeenCalled();
    expect(m.listing.findFirst).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("returns the existing reference (without a token) for a duplicate within 10 minutes", async () => {
    m.listing.findFirst.mockResolvedValue(listing);
    m.enquiry.findFirst.mockResolvedValue({ reference: "CHK-EXISTING2" });
    const res = await request(createApp()).post("/api/v1/enquiries").send(valid);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reference: "CHK-EXISTING2", duplicate: true });
    expect(m.enquiry.create).not.toHaveBeenCalled();
  });

  it("validates server-side: consent, contact, dates, unknown fields", async () => {
    // Fresh app per request so the per-IP rate limit (tested separately) does not interfere.
    const post = (b: object) => request(createApp()).post("/api/v1/enquiries").send(b);
    expect((await post({ ...valid, consent: false })).status).toBe(400);
    expect((await post({ ...valid, travelerEmail: undefined })).status).toBe(400);
    expect((await post({ ...valid, startDate: "2020-01-01" })).status).toBe(400);
    expect((await post({ ...valid, startDate: futureDay(), endDate: "2020-01-01" })).status).toBe(400);
    expect((await post({ ...valid, status: "ACCEPTED" })).status).toBe(400);
    expect((await post({ ...valid, message: "hi" })).status).toBe(400);
    expect(m.enquiry.create).not.toHaveBeenCalled();
  });

  it("rate limits submissions per client", async () => {
    m.listing.findFirst.mockResolvedValue(null);
    const app = createApp();
    let last = 0;
    for (let i = 0; i < 6; i++) last = (await request(app).post("/api/v1/enquiries").send(valid)).status;
    expect(last).toBe(429);
  });
});

describe("traveler access", () => {
  const row = { id: EID, status: "QUOTE_SENT", travelerId: TRAVELER, accessTokenHash: hashToken("good-token"), listing: { name: "Hill View", business: { ownerId: PROVIDER } } };

  it("needs the private token or the signed-in owner; everything else is a 404", async () => {
    m.enquiry.findUnique.mockResolvedValue(row);
    m.enquiry.findUniqueOrThrow.mockResolvedValue({ reference: REF });
    const app = createApp();
    expect((await request(app).get(`/api/v1/enquiries/${REF}`)).status).toBe(404);
    expect((await request(app).get(`/api/v1/enquiries/${REF}`).set("X-Enquiry-Token", "wrong")).status).toBe(404);
    expect((await request(app).get(`/api/v1/enquiries/${REF}`).set("Cookie", await as("dddddddd-dddd-4ddd-8ddd-dddddddddddd", ["TRAVELER"]))).status).toBe(404);
    expect((await request(app).get(`/api/v1/enquiries/${REF}`).set("Cookie", await as(PROVIDER, ["PROVIDER"]))).status).toBe(404);
    expect((await request(app).get(`/api/v1/enquiries/${REF}`).set("X-Enquiry-Token", "good-token")).status).toBe(200);
    expect((await request(app).get(`/api/v1/enquiries/${REF}`).set("Cookie", await as(TRAVELER, ["TRAVELER"]))).status).toBe(200);
  });

  it("never selects contact details or the token hash for the traveler view", async () => {
    m.enquiry.findUnique.mockResolvedValue(row);
    m.enquiry.findUniqueOrThrow.mockResolvedValue({});
    await request(createApp()).get(`/api/v1/enquiries/${REF}`).set("X-Enquiry-Token", "good-token");
    const select = m.enquiry.findUniqueOrThrow.mock.calls[0]![0].select;
    expect(select.accessTokenHash).toBeUndefined();
    expect(select.travelerEmail).toBeUndefined();
    expect(select.travelerPhone).toBeUndefined();
  });

  it("rejects malformed references without a database lookup", async () => {
    expect((await request(createApp()).get("/api/v1/enquiries/not-a-ref").set("X-Enquiry-Token", "x")).status).toBe(404);
    expect(m.enquiry.findUnique).not.toHaveBeenCalled();
  });

  it("lets the traveler accept a quote, which notifies the provider", async () => {
    m.enquiry.findUnique.mockResolvedValue(row);
    m.enquiry.update.mockResolvedValue({ status: "ACCEPTED" });
    const res = await request(createApp()).patch(`/api/v1/enquiries/${REF}/status`).set("X-Enquiry-Token", "good-token").send({ status: "ACCEPTED" });
    expect(res.status).toBe(200);
    expect(m.enquiryStatusHistory.create.mock.calls[0]![0].data).toMatchObject({ fromStatus: "QUOTE_SENT", toStatus: "ACCEPTED", actorType: "TRAVELER" });
    expect(m.notification.create.mock.calls[0]![0].data.userId).toBe(PROVIDER);
  });

  it("refuses to accept before there is a quote, and refuses statuses a traveler cannot set", async () => {
    m.enquiry.findUnique.mockResolvedValue({ ...row, status: "NEW" });
    const app = createApp();
    expect((await request(app).patch(`/api/v1/enquiries/${REF}/status`).set("X-Enquiry-Token", "good-token").send({ status: "ACCEPTED" })).status).toBe(409);
    expect((await request(app).patch(`/api/v1/enquiries/${REF}/status`).set("X-Enquiry-Token", "good-token").send({ status: "COMPLETED" })).status).toBe(400);
    expect(m.enquiry.update).not.toHaveBeenCalled();
  });

  it("blocks messages on closed enquiries", async () => {
    m.enquiry.findUnique.mockResolvedValue({ ...row, status: "CANCELLED" });
    const res = await request(createApp()).post(`/api/v1/enquiries/${REF}/messages`).set("X-Enquiry-Token", "good-token").send({ body: "Hello?" });
    expect(res.status).toBe(409);
    expect(m.enquiryMessage.create).not.toHaveBeenCalled();
  });
});

describe("provider side", () => {
  const owned = { id: EID, reference: REF, status: "NEW", travelerId: TRAVELER, travelerEmail: "asha@example.com", listing: { name: "Hill View" } };
  const cookie = () => as(PROVIDER, ["PROVIDER"]);

  it("requires the PROVIDER role", async () => {
    expect((await request(createApp()).get("/api/v1/provider/enquiries")).status).toBe(401);
    expect((await request(createApp()).get("/api/v1/provider/enquiries").set("Cookie", await as(TRAVELER, ["TRAVELER"]))).status).toBe(403);
  });

  it("only reaches enquiries on the provider's own listings (another provider's id is a 404)", async () => {
    m.enquiry.findFirst.mockResolvedValue(null);
    const app = createApp();
    for (const [method, path, body] of [["get", "", undefined], ["post", "/messages", { body: "hi" }], ["post", "/quotes", { amount: 100 }], ["patch", "/status", { status: "DECLINED" }]] as const) {
      const res = await request(app)[method](`/api/v1/provider/enquiries/${EID}${path}`).set("Cookie", await cookie()).send(body);
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    for (const call of m.enquiry.findFirst.mock.calls) expect(call[0].where).toMatchObject({ id: EID, listing: { business: { ownerId: PROVIDER } } });
    expect(m.quote.create).not.toHaveBeenCalled();
    expect(m.enquiryMessage.create).not.toHaveBeenCalled();
  });

  it("a quote moves the enquiry to QUOTE_SENT, records history and tells the traveler it is not a booking", async () => {
    m.enquiry.findFirst.mockResolvedValue(owned);
    m.quote.create.mockResolvedValue({ id: "q1" });
    const res = await request(createApp()).post(`/api/v1/provider/enquiries/${EID}/quotes`).set("Cookie", await cookie()).send({ amount: 5400, basis: "PER_TRIP", note: "Incl. breakfast" });
    expect(res.status).toBe(201);
    expect(m.quote.create.mock.calls[0]![0].data).toMatchObject({ enquiryId: EID, amount: 5400, basis: "PER_TRIP" });
    expect(m.enquiryStatusHistory.create.mock.calls[0]![0].data).toMatchObject({ fromStatus: "NEW", toStatus: "QUOTE_SENT", actorType: "PROVIDER" });
    expect(send.mock.calls[0]![0].text).toMatch(/not a confirmed booking/);
    expect(m.notification.create.mock.calls[0]![0].data).toMatchObject({ userId: TRAVELER, kind: "enquiry.quote" });
  });

  it("a revised quote does not add a duplicate status change", async () => {
    m.enquiry.findFirst.mockResolvedValue({ ...owned, status: "QUOTE_SENT" });
    m.quote.create.mockResolvedValue({ id: "q2" });
    expect((await request(createApp()).post(`/api/v1/provider/enquiries/${EID}/quotes`).set("Cookie", await cookie()).send({ amount: 5000 })).status).toBe(201);
    expect(m.enquiryStatusHistory.create).not.toHaveBeenCalled();
  });

  it("validates quotes and refuses them once accepted or closed", async () => {
    const app = createApp();
    expect((await request(app).post(`/api/v1/provider/enquiries/${EID}/quotes`).set("Cookie", await cookie()).send({ amount: -5 })).status).toBe(400);
    expect((await request(app).post(`/api/v1/provider/enquiries/${EID}/quotes`).set("Cookie", await cookie()).send({ amount: 100, validUntil: "2020-01-01T00:00:00Z" })).status).toBe(400);
    for (const status of ["ACCEPTED", "CANCELLED"]) {
      m.enquiry.findFirst.mockResolvedValue({ ...owned, status });
      expect((await request(app).post(`/api/v1/provider/enquiries/${EID}/quotes`).set("Cookie", await cookie()).send({ amount: 100 })).status).toBe(409);
    }
    expect(m.quote.create).not.toHaveBeenCalled();
  });

  it("a first reply marks the enquiry CONTACTED", async () => {
    m.enquiry.findFirst.mockResolvedValue(owned);
    m.enquiryMessage.create.mockResolvedValue({ id: "m1" });
    expect((await request(createApp()).post(`/api/v1/provider/enquiries/${EID}/messages`).set("Cookie", await cookie()).send({ body: "Happy to help" })).status).toBe(201);
    expect(m.enquiryStatusHistory.create.mock.calls[0]![0].data).toMatchObject({ toStatus: "CONTACTED" });
  });

  it("enforces provider status rules (no accepting on behalf of the traveler, complete only after acceptance)", async () => {
    const app = createApp();
    m.enquiry.findFirst.mockResolvedValue({ ...owned, status: "QUOTE_SENT" });
    expect((await request(app).patch(`/api/v1/provider/enquiries/${EID}/status`).set("Cookie", await cookie()).send({ status: "ACCEPTED" })).status).toBe(400);
    expect((await request(app).patch(`/api/v1/provider/enquiries/${EID}/status`).set("Cookie", await cookie()).send({ status: "COMPLETED" })).status).toBe(409);
    m.enquiry.findFirst.mockResolvedValue({ ...owned, status: "ACCEPTED" });
    m.enquiry.update.mockResolvedValue({ status: "COMPLETED" });
    expect((await request(app).patch(`/api/v1/provider/enquiries/${EID}/status`).set("Cookie", await cookie()).send({ status: "COMPLETED" })).status).toBe(200);
  });
});

describe("events and analytics", () => {
  it("records anonymous click events for public listings only, rate limited", async () => {
    m.listing.findFirst.mockResolvedValueOnce({ id: "l1" });
    const ok = await request(createApp()).post("/api/v1/listings/hill-view/events").send({ type: "WHATSAPP_CLICK" });
    expect(ok.status).toBe(204);
    expect(m.listingEvent.create.mock.calls[0]![0].data).toEqual({ listingId: "l1", type: "WHATSAPP_CLICK" });
    m.listing.findFirst.mockResolvedValueOnce(null);
    expect((await request(createApp()).post("/api/v1/listings/hidden/events").send({ type: "VIEW" })).status).toBe(404);
    expect((await request(createApp()).post("/api/v1/listings/hill-view/events").send({ type: "HACK" })).status).toBe(400);
  });

  it("provider analytics are scoped to the caller and aggregated by real queries", async () => {
    m.listingEvent.groupBy.mockResolvedValue([{ type: "VIEW", _count: { _all: 40 } }, { type: "WHATSAPP_CLICK", _count: { _all: 6 } }]);
    m.enquiry.groupBy.mockResolvedValue([{ status: "NEW", _count: { _all: 2 } }, { status: "QUOTE_SENT", _count: { _all: 1 } }]);
    m.quote.count.mockResolvedValue(3);
    const res = await request(createApp()).get("/api/v1/provider/analytics?days=7").set("Cookie", await as(PROVIDER, ["PROVIDER"]));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ days: 7, pageViews: 40, whatsappClicks: 6, callClicks: 0, enquiriesReceived: 3, enquiriesByStatus: { NEW: 2, QUOTE_SENT: 1 }, quotesSent: 3 });
    expect(m.listingEvent.groupBy.mock.calls[0]![0].where.listing).toEqual({ business: { ownerId: PROVIDER } });
    expect((await request(createApp()).get("/api/v1/provider/analytics?days=9999").set("Cookie", await as(PROVIDER, ["PROVIDER"]))).status).toBe(400);
  });
});

describe("notifications", () => {
  it("lists only the caller's notifications with an unread count and marks them read", async () => {
    m.notification.findMany.mockResolvedValue([{ id: "n1" }]);
    m.notification.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1);
    const app = createApp();
    const res = await request(app).get("/api/v1/notifications").set("Cookie", await as(TRAVELER, ["TRAVELER"]));
    expect(res.status).toBe(200);
    expect(res.body.unread).toBe(1);
    expect(m.notification.findMany.mock.calls[0]![0].where).toEqual({ userId: TRAVELER });
    m.notification.updateMany.mockResolvedValue({ count: 1 });
    expect((await request(app).post("/api/v1/notifications/read-all").set("Cookie", await as(TRAVELER, ["TRAVELER"]))).status).toBe(204);
    expect(m.notification.updateMany.mock.calls[0]![0].where).toEqual({ userId: TRAVELER, readAt: null });
    expect((await request(app).get("/api/v1/notifications")).status).toBe(401);
  });
});
