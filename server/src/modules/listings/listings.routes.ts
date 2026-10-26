import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { parse } from "../../utils/parse.js";
import { requireRole } from "../../middleware/auth.js";
import { businessCreate, businessPatch, listingCreate, listingPatch, publicListQuery } from "./listing.schemas.js";
import { idParam } from "../admin/admin.schemas.js";
import * as pub from "./public.service.js";
import * as prov from "./provider.service.js";

export const publicListingsRouter = Router();

publicListingsRouter.get("/categories", asyncHandler(async (_req, res) => { res.json({ items: await pub.listCategories() }); }));
publicListingsRouter.get("/listings", asyncHandler(async (req, res) => { res.json(await pub.listPublic(parse(publicListQuery, req.query))); }));
publicListingsRouter.get("/listings/slugs", asyncHandler(async (_req, res) => { res.json({ items: await pub.listPublicSlugs() }); }));
publicListingsRouter.get("/listings/:slug/nearby", asyncHandler(async (req, res) => { res.json(await pub.getListingNearby(String(req.params.slug))); }));
publicListingsRouter.get("/listings/:slug", asyncHandler(async (req, res) => { res.json(await pub.getPublicBySlug(String(req.params.slug))); }));

/** Provider area: PROVIDER role, and every query is scoped to the caller's own business. */
export function createProviderRouter() {
  const r = Router();
  r.use(requireRole("PROVIDER"));
  const uid = (req: { user?: { id: string } }) => req.user!.id;

  r.get("/business", asyncHandler(async (req, res) => { res.json(await prov.getBusiness(uid(req))); }));
  r.post("/business", asyncHandler(async (req, res) => { res.status(201).json(await prov.createBusiness(uid(req), parse(businessCreate, req.body))); }));
  r.patch("/business", asyncHandler(async (req, res) => { res.json(await prov.updateBusiness(uid(req), parse(businessPatch, req.body))); }));

  r.get("/listings", asyncHandler(async (req, res) => { res.json({ items: await prov.listMyListings(uid(req)) }); }));
  r.post("/listings", asyncHandler(async (req, res) => { res.status(201).json(await prov.createListing(uid(req), parse(listingCreate, req.body))); }));
  r.get("/listings/:id", asyncHandler(async (req, res) => { res.json(await prov.getMyListing(uid(req), parse(idParam, req.params.id))); }));
  r.patch("/listings/:id", asyncHandler(async (req, res) => { res.json(await prov.updateMyListing(uid(req), parse(idParam, req.params.id), parse(listingPatch, req.body))); }));
  r.post("/listings/:id/submit", asyncHandler(async (req, res) => { res.json(await prov.submitListing(uid(req), parse(idParam, req.params.id))); }));
  r.post("/listings/:id/archive", asyncHandler(async (req, res) => { res.json(await prov.archiveListing(uid(req), parse(idParam, req.params.id))); }));
  r.post("/listings/:id/pause", asyncHandler(async (req, res) => { res.json(await prov.setPaused(uid(req), parse(idParam, req.params.id), true)); }));
  r.post("/listings/:id/resume", asyncHandler(async (req, res) => { res.json(await prov.setPaused(uid(req), parse(idParam, req.params.id), false)); }));
  return r;
}
