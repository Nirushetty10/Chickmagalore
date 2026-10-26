import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

/** Attaches a correlation ID (honours a sane inbound X-Request-Id). */
export const requestId: RequestHandler = (req, res, next) => {
  const inbound = req.header("x-request-id");
  const id = inbound && /^[A-Za-z0-9-]{8,64}$/.test(inbound) ? inbound : randomUUID();
  req.id = id;
  res.setHeader("X-Request-Id", id);
  next();
};
