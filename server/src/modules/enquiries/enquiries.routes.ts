import { Router } from "express";
import type { Request } from "express";
import { rateLimit } from "express-rate-limit";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";
import { parse } from "../../utils/parse.js";
import { paginationQuery } from "../../utils/pagination.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { idParam } from "../admin/admin.schemas.js";
import { analyticsQuery, enquiryCreate, listingEventBody, messageBody, providerEnquiryQuery, providerStatusBody, quoteBody, travelerStatusBody } from "./enquiry.schemas.js";
import * as svc from "./enquiry.service.js";

const limiter = (limit: number, windowMs: number) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, handler: (_req, _res, next) => next(new AppError(429, "RATE_LIMITED", "Too many requests. Please try again later.")) });

/** The private token travels in a header, so it never lands in API access logs. */
const access = (req: Request): svc.TravelerAccess => {
  const t = req.header("x-enquiry-token");
  return { token: t && t.length <= 200 ? t : undefined, userId: req.user?.id };
};
const reference = (req: Request) => {
  const ref = String(req.params.reference);
  if (!/^CHK-[A-Z0-9]{8}$/.test(ref)) throw AppError.notFound("Enquiry not found");
  return ref;
};

/** Public + traveler routes. Built per app so rate-limit state is per instance. */
export function createEnquiriesRouter() {
  const r = Router();

  r.post("/enquiries", limiter(5, 60 * 60 * 1000), asyncHandler(async (req, res) => {
    const out = await svc.createEnquiry(parse(enquiryCreate, req.body), req.user?.id);
    res.status(out.duplicate ? 200 : 201).json(out);
  }));
  r.get("/enquiries/:reference", asyncHandler(async (req, res) => { res.json(await svc.getEnquiryForTraveler(reference(req), access(req))); }));
  r.post("/enquiries/:reference/messages", limiter(30, 60 * 60 * 1000), asyncHandler(async (req, res) => {
    res.status(201).json(await svc.travelerMessage(reference(req), access(req), parse(messageBody, req.body).body));
  }));
  r.patch("/enquiries/:reference/status", asyncHandler(async (req, res) => {
    res.json(await svc.travelerSetStatus(reference(req), access(req), parse(travelerStatusBody, req.body).status));
  }));
  r.get("/my/enquiries", requireAuth, asyncHandler(async (req, res) => { res.json(await svc.listMyEnquiries(req.user!.id, parse(paginationQuery, req.query))); }));

  r.post("/listings/:slug/events", limiter(120, 60 * 1000), asyncHandler(async (req, res) => {
    await svc.recordListingEvent(String(req.params.slug), parse(listingEventBody, req.body).type);
    res.status(204).end();
  }));
  return r;
}

export function createProviderEnquiriesRouter() {
  const r = Router();
  r.use(requireRole("PROVIDER"));
  const uid = (req: Request) => req.user!.id;

  r.get("/enquiries", asyncHandler(async (req, res) => { res.json(await svc.listProviderEnquiries(uid(req), parse(providerEnquiryQuery, req.query))); }));
  r.get("/enquiries/:id", asyncHandler(async (req, res) => { res.json(await svc.getProviderEnquiry(uid(req), parse(idParam, req.params.id))); }));
  r.post("/enquiries/:id/messages", asyncHandler(async (req, res) => { res.status(201).json(await svc.providerMessage(uid(req), parse(idParam, req.params.id), parse(messageBody, req.body).body)); }));
  r.post("/enquiries/:id/quotes", asyncHandler(async (req, res) => { res.status(201).json(await svc.providerQuote(uid(req), parse(idParam, req.params.id), parse(quoteBody, req.body))); }));
  r.patch("/enquiries/:id/status", asyncHandler(async (req, res) => { res.json(await svc.providerSetStatus(uid(req), parse(idParam, req.params.id), parse(providerStatusBody, req.body).status)); }));
  r.get("/analytics", asyncHandler(async (req, res) => { res.json(await svc.providerAnalytics(uid(req), parse(analyticsQuery, req.query).days)); }));
  return r;
}
