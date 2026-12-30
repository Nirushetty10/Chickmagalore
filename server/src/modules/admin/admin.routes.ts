import { Router } from "express";
import type { Request } from "express";
import { prisma } from "../../database/prisma.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { paginated, paginationQuery } from "../../utils/pagination.js";
import { requireRole } from "../../middleware/auth.js";
import { adminListQuery, authorCreate, guideCreate, guidePatch, idParam, placeCreate, placePatch } from "./admin.schemas.js";
import * as places from "./places.admin.service.js";
import * as guides from "./guides.admin.service.js";
import * as moderation from "../listings/moderation.service.js";
import { adminListingQuery, moderationBody, verificationBody } from "../listings/listing.schemas.js";
import { parse } from "../../utils/parse.js";
import { adminStaysRouter } from "../listings/adminStays.js";
import { listOwnForReady, setReady } from "../trip-planner/ready.service.js";
import { z } from "zod";
import { uploadsRouter } from "./uploads.js";

const id = (req: Request) => parse(idParam, req.params.id);
const actor = (req: Request) => req.user!.id;

/** Every route requires the ADMIN role; authorization is enforced here, not in the UI. */
export function createAdminRouter() {
  const r = Router();
  r.use(requireRole("ADMIN"));
  r.use(uploadsRouter);
  r.use(adminStaysRouter);

  r.get("/destinations", asyncHandler(async (_req, res) => {
    res.json({ items: await prisma.destination.findMany({ select: { id: true, slug: true, name: true }, orderBy: { name: "asc" } }) });
  }));

  r.get("/places", asyncHandler(async (req, res) => { res.json(await places.listPlaces(parse(adminListQuery, req.query))); }));
  r.get("/places/:id", asyncHandler(async (req, res) => { res.json(await places.getPlace(id(req))); }));
  r.post("/places", asyncHandler(async (req, res) => { res.status(201).json(await places.createPlace(actor(req), parse(placeCreate, req.body))); }));
  r.patch("/places/:id", asyncHandler(async (req, res) => { res.json(await places.updatePlace(actor(req), id(req), parse(placePatch, req.body))); }));

  r.get("/guides", asyncHandler(async (req, res) => { res.json(await guides.listGuides(parse(adminListQuery, req.query))); }));
  r.get("/guides/:id", asyncHandler(async (req, res) => { res.json(await guides.getGuide(id(req))); }));
  r.post("/guides", asyncHandler(async (req, res) => { res.status(201).json(await guides.createGuide(actor(req), parse(guideCreate, req.body))); }));
  r.patch("/guides/:id", asyncHandler(async (req, res) => { res.json(await guides.updateGuide(actor(req), id(req), parse(guidePatch, req.body))); }));

  r.get("/listings", asyncHandler(async (req, res) => { res.json(await moderation.listForModeration(parse(adminListingQuery, req.query))); }));
  r.get("/listings/:id", asyncHandler(async (req, res) => { res.json(await moderation.getForModeration(id(req))); }));
  r.post("/listings/:id/moderation", asyncHandler(async (req, res) => { res.json(await moderation.decide(actor(req), id(req), parse(moderationBody, req.body))); }));
  r.patch("/listings/:id/verification", asyncHandler(async (req, res) => { res.json(await moderation.setVerified(actor(req), id(req), parse(verificationBody, req.body).verified)); }));

  r.get("/ready-plans", asyncHandler(async (req, res) => { res.json({ items: await listOwnForReady(actor(req)) }); }));
  r.put("/ready-plans/:id", asyncHandler(async (req, res) => { await setReady(actor(req), id(req), parse(z.object({ featured: z.boolean() }).strict(), req.body).featured); res.status(204).end(); }));

  r.get("/authors", asyncHandler(async (_req, res) => { res.json({ items: await guides.listAuthors() }); }));
  r.post("/authors", asyncHandler(async (req, res) => { res.status(201).json(await guides.createAuthor(actor(req), parse(authorCreate, req.body))); }));

  r.get("/audit-logs", asyncHandler(async (req, res) => {
    const q = parse(paginationQuery, req.query);
    const [items, total] = await prisma.$transaction([
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { actor: { select: { name: true, email: true } } } }),
      prisma.auditLog.count(),
    ]);
    res.json(paginated(items, total, q));
  }));

  return r;
}
