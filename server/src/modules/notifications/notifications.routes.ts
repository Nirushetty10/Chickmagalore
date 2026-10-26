import { Router } from "express";
import { prisma } from "../../database/prisma.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { parse } from "../../utils/parse.js";
import { paginated, paginationQuery } from "../../utils/pagination.js";
import { requireAuth } from "../../middleware/auth.js";

export function createNotificationsRouter() {
  const r = Router();
  r.use(requireAuth);

  r.get("/", asyncHandler(async (req, res) => {
    const q = parse(paginationQuery, req.query);
    const where = { userId: req.user!.id };
    const [items, total, unread] = await prisma.$transaction([
      prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { ...where, readAt: null } }),
    ]);
    res.json({ ...paginated(items, total, q), unread });
  }));

  r.post("/read-all", asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({ where: { userId: req.user!.id, readAt: null }, data: { readAt: new Date() } });
    res.status(204).end();
  }));

  return r;
}
