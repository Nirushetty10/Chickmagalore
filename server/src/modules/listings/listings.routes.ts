import { providerUploadsRouter } from "../admin/uploads.js";
import { z } from "zod";
import { prisma } from "../../database/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { parse } from "../../utils/parse.js";
import { requireRole } from "../../middleware/auth.js";
import { businessCreate, businessPatch, listingCreate, listingPatch, publicListQuery } from "./listing.schemas.js";
import { idParam } from "../admin/admin.schemas.js";
import * as pub from "./public.service.js";
import * as prov from "./provider.service.js";

export const publicListingsRouter = Router();

publicListingsRouter.get("/destinations", asyncHandler(async (_req, res) => { res.json({ items: await prisma.destination.findMany({ select: { slug: true, name: true }, orderBy: { name: "asc" } }) }); }));
publicListingsRouter.get("/categories", asyncHandler(async (_req, res) => { res.json({ items: await pub.listCategories() }); }));
publicListingsRouter.get("/listings", asyncHandler(async (req, res) => { res.json(await pub.listPublic(parse(publicListQuery, req.query))); }));
publicListingsRouter.get("/listings/slugs", asyncHandler(async (_req, res) => { res.json({ items: await pub.listPublicSlugs() }); }));
publicListingsRouter.get("/listings/:slug/nearby", asyncHandler(async (req, res) => { res.json(await pub.getListingNearby(String(req.params.slug))); }));
publicListingsRouter.get("/listings/:slug", asyncHandler(async (req, res) => { res.json(await pub.getPublicBySlug(String(req.params.slug))); }));

const availabilityBody = z.object({ priceFrom: z.number().nonnegative().max(10_000_000).nullable(), roomsAvailable: z.number().int().min(0).max(500).nullable() }).strict();

/** Provider area: PROVIDER role, and every query is scoped to the caller's own business. */
export function createProviderRouter() {
  const r = Router();
  r.use(requireRole("PROVIDER"));
  // The business area opens only after the email address is confirmed.
  r.use(asyncHandler(async (req, _res, next) => {
    const u = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { emailVerifiedAt: true } });
    if (!u?.emailVerifiedAt) throw new AppError(403, "EMAIL_NOT_VERIFIED", "Verify your email address to use the business dashboard.");
    next();
  }));
  r.use(providerUploadsRouter);
  r.get("/destinations", asyncHandler(async (_req, res) => { res.json({ items: await prisma.destination.findMany({ select: { id: true, slug: true, name: true }, orderBy: { name: "asc" } }) }); }));
  const uid = (req: { user?: { id: string } }) => req.user!.id;

  r.get("/business", asyncHandler(async (req, res) => { res.json(await prov.getBusiness(uid(req))); }));
  r.post("/business", asyncHandler(async (req, res) => { res.status(201).json(await prov.createBusiness(uid(req), parse(businessCreate, req.body))); }));
  r.patch("/business", asyncHandler(async (req, res) => { res.json(await prov.updateBusiness(uid(req), parse(businessPatch, req.body))); }));

  r.get("/listings", asyncHandler(async (req, res) => { res.json({ items: await prov.listMyListings(uid(req)) }); }));
  r.post("/listings", asyncHandler(async (req, res) => { res.status(201).json(await prov.createListing(uid(req), parse(listingCreate, req.body))); }));
  r.get("/listings/:id", asyncHandler(async (req, res) => { res.json(await prov.getMyListing(uid(req), parse(idParam, req.params.id))); }));
  r.patch("/listings/:id", asyncHandler(async (req, res) => { res.json(await prov.updateMyListing(uid(req), parse(idParam, req.params.id), parse(listingPatch, req.body))); }));
  r.patch("/listings/:id/availability", asyncHandler(async (req, res) => { res.json(await prov.updateAvailability(uid(req), parse(idParam, req.params.id), parse(availabilityBody, req.body))); }));
  r.post("/listings/:id/submit", asyncHandler(async (req, res) => { res.json(await prov.submitListing(uid(req), parse(idParam, req.params.id))); }));
  r.post("/listings/:id/restore", asyncHandler(async (req, res) => { res.json(await prov.restoreListing(uid(req), parse(idParam, req.params.id))); }));
  r.post("/listings/:id/archive", asyncHandler(async (req, res) => { res.json(await prov.archiveListing(uid(req), parse(idParam, req.params.id))); }));
  r.post("/listings/:id/pause", asyncHandler(async (req, res) => { res.json(await prov.setPaused(uid(req), parse(idParam, req.params.id), true)); }));
  r.post("/listings/:id/resume", asyncHandler(async (req, res) => { res.json(await prov.setPaused(uid(req), parse(idParam, req.params.id), false)); }));
  return r;
}
