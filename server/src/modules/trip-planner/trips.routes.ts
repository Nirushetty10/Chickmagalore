import { Router } from "express";
import type { Request } from "express";
import { rateLimit } from "express-rate-limit";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";
import { parse } from "../../utils/parse.js";
import { requireAuth } from "../../middleware/auth.js";
import { idParam } from "../admin/admin.schemas.js";
import { favoriteBody, generateBody, shareBody, stopAdd, stopPatch, suggestBody, timelineBody, tripCreate, tripPatch } from "./trips.schemas.js";
import { generate } from "./planner.service.js";
import { timeline } from "./timeline.js";
import { suggest } from "./suggest.service.js";
import { listReadyPlans } from "./ready.service.js";
import * as trips from "./trips.service.js";

const limiter = (limit: number, windowMs: number) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, handler: (_req, _res, next) => next(new AppError(429, "RATE_LIMITED", "Too many requests. Please try again later.")) });

/** Public: the planner works without an account. Nothing is stored. */
export function createPlannerRouter() {
  const r = Router();
  r.post("/trip-planner/generate", limiter(60, 60 * 60 * 1000), asyncHandler(async (req, res) => { res.json(await generate(parse(generateBody, req.body))); }));
  r.post("/trip-planner/timeline", limiter(600, 60 * 60 * 1000), asyncHandler(async (req, res) => { res.json(await timeline(parse(timelineBody, req.body))); }));
  r.post("/trip-planner/suggestions", limiter(600, 60 * 60 * 1000), asyncHandler(async (req, res) => { res.json(await suggest(parse(suggestBody, req.body))); }));
  r.get("/ready-plans", limiter(300, 60 * 1000), asyncHandler(async (_req, res) => { res.json({ items: await listReadyPlans() }); }));
  r.get("/shared-trips/:token", limiter(120, 60 * 1000), asyncHandler(async (req, res) => {
    const token = String(req.params.token);
    if (token.length > 200) throw AppError.notFound("This shared trip is not available");
    res.json(await trips.getSharedTrip(token));
  }));
  return r;
}

export function createTripsRouter() {
  const r = Router();
  r.use(requireAuth);
  const uid = (req: Request) => req.user!.id;
  const id = (req: Request) => parse(idParam, req.params.id);
  const stopId = (req: Request) => parse(idParam, req.params.stopId);

  r.get("/", asyncHandler(async (req, res) => { res.json({ items: await trips.listTrips(uid(req)) }); }));
  r.post("/", asyncHandler(async (req, res) => { res.status(201).json(await trips.createTrip(uid(req), parse(tripCreate, req.body))); }));
  r.get("/:id", asyncHandler(async (req, res) => { res.json(await trips.getTrip(uid(req), id(req))); }));
  r.patch("/:id", asyncHandler(async (req, res) => { res.json(await trips.updateTrip(uid(req), id(req), parse(tripPatch, req.body))); }));
  r.delete("/:id", asyncHandler(async (req, res) => { await trips.deleteTrip(uid(req), id(req)); res.status(204).end(); }));
  r.post("/:id/duplicate", asyncHandler(async (req, res) => { res.status(201).json(await trips.duplicateTrip(uid(req), id(req))); }));

  r.post("/:id/itinerary-stops", asyncHandler(async (req, res) => { res.status(201).json(await trips.addStop(uid(req), id(req), parse(stopAdd, req.body))); }));
  r.patch("/:id/itinerary-stops/:stopId", asyncHandler(async (req, res) => { res.json(await trips.updateStop(uid(req), id(req), stopId(req), parse(stopPatch, req.body))); }));
  r.delete("/:id/itinerary-stops/:stopId", asyncHandler(async (req, res) => { await trips.deleteStop(uid(req), id(req), stopId(req)); res.status(204).end(); }));

  r.post("/:id/share", asyncHandler(async (req, res) => { res.status(201).json(await trips.createShare(uid(req), id(req), parse(shareBody, req.body ?? {}).expiresInDays)); }));
  r.delete("/:id/share", asyncHandler(async (req, res) => { await trips.revokeShares(uid(req), id(req)); res.status(204).end(); }));
  return r;
}

export function createFavoritesRouter() {
  const r = Router();
  r.use(requireAuth);
  r.get("/", asyncHandler(async (req, res) => { res.json({ items: await trips.listFavorites(req.user!.id) }); }));
  r.put("/", asyncHandler(async (req, res) => { await trips.addFavorite(req.user!.id, parse(favoriteBody, req.body)); res.status(204).end(); }));
  r.delete("/", asyncHandler(async (req, res) => { await trips.removeFavorite(req.user!.id, parse(favoriteBody, req.body)); res.status(204).end(); }));
  return r;
}
