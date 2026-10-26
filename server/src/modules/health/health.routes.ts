import { Router } from "express";
import { prisma } from "../../database/prisma.js";

export const healthRouter = Router();

/** Liveness: process is up. */
healthRouter.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

/** Readiness: database reachable. */
healthRouter.get("/health/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});
