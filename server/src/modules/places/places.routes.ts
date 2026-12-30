import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";
import { z } from "zod";
import { paginationQuery } from "../../utils/pagination.js";
import { INTERESTS } from "../admin/admin.schemas.js";
import { getPlaceBySlug, getPlaceNearby, listPlaceSlugs, listPlaces } from "./places.service.js";

import rateLimit from "express-rate-limit";

export const placesRouter = Router();

const placesQuery = paginationQuery.extend({
  featured: z.enum(["true"]).optional(),
  district: z.string().max(60).optional(),
  tag: z.enum(INTERESTS).optional(),
  q: z.string().trim().max(100).optional(),
});

placesRouter.get(
  "/places",
  asyncHandler(async (req, res) => {
    const parsed = placesQuery.safeParse(req.query);
    if (!parsed.success) throw AppError.badRequest("Invalid query", parsed.error.flatten());
    const { featured, tag, q, district, ...pagination } = parsed.data;
    res.json(await listPlaces(pagination, { featured: featured === "true", tag, q: q || undefined, district }));
  }),
);

placesRouter.get(
  "/places/slugs",
  asyncHandler(async (_req, res) => {
    res.json({ items: await listPlaceSlugs() });
  }),
);

placesRouter.get(
  "/places/:slug/nearby",
  // High limit: the web server fetches for all visitors from one address.
  rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }),
  asyncHandler(async (req, res) => {
    res.json(await getPlaceNearby(String(req.params.slug)));
  }),
);

placesRouter.get(
  "/places/:slug",
  asyncHandler(async (req, res) => {
    const result = await getPlaceBySlug(String(req.params.slug));
    if (result.kind === "redirect") return res.redirect(301, `/api/v1/places/${encodeURIComponent(result.newSlug)}`);
    if (result.kind === "missing") throw AppError.notFound("Place not found");
    res.json(result.place);
  }),
);
