import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";
import { z } from "zod";
import { paginationQuery } from "../../utils/pagination.js";
import { getGuideBySlug, listGuideSlugs, listGuides } from "./guides.service.js";

export const guidesRouter = Router();

const guidesQuery = paginationQuery.extend({ q: z.string().trim().max(100).optional() });

guidesRouter.get(
  "/guides",
  asyncHandler(async (req, res) => {
    const parsed = guidesQuery.safeParse(req.query);
    if (!parsed.success) throw AppError.badRequest("Invalid query", parsed.error.flatten());
    const { q, ...pagination } = parsed.data;
    res.json(await listGuides(pagination, q || undefined));
  }),
);

guidesRouter.get(
  "/guides/slugs",
  asyncHandler(async (_req, res) => {
    res.json({ items: await listGuideSlugs() });
  }),
);

guidesRouter.get(
  "/guides/:slug",
  asyncHandler(async (req, res) => {
    const result = await getGuideBySlug(String(req.params.slug));
    if (result.kind === "redirect") return res.redirect(301, `/api/v1/guides/${encodeURIComponent(result.newSlug)}`);
    if (result.kind === "missing") throw AppError.notFound("Guide not found");
    res.json(result.guide);
  }),
);
