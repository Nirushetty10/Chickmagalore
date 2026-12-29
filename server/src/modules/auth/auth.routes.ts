import { prisma } from "../../database/prisma.js";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";
import { validateBody } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/auth.js";
import { forgotSchema, loginSchema, profilePatch, registerSchema, resetSchema, verifySchema } from "./auth.schemas.js";
import { clearSessionCookies, REFRESH_COOKIE, setSessionCookies } from "./auth.cookies.js";
import * as auth from "./auth.service.js";

const limiter = (limit: number, windowMs: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, "RATE_LIMITED", "Too many attempts. Please try again later.")),
  });

/** Built per app instance so limiter state is not shared between instances/tests. */
export function createAuthRouter() {
  const router = Router();

  router.post(
    "/register",
    limiter(10, 60 * 60 * 1000),
    validateBody(registerSchema),
    asyncHandler(async (req, res) => {
      const { user, session } = await auth.register(req.body);
      setSessionCookies(res, session);
      res.status(201).json({ user });
    }),
  );

  router.post(
    "/login",
    limiter(10, 15 * 60 * 1000),
    validateBody(loginSchema),
    asyncHandler(async (req, res) => {
      const { user, session } = await auth.login(req.body);
      setSessionCookies(res, session);
      res.json({ user });
    }),
  );

  router.post(
    "/refresh",
    limiter(60, 15 * 60 * 1000),
    asyncHandler(async (req, res) => {
      const presented = req.cookies?.[REFRESH_COOKIE];
      if (typeof presented !== "string") throw AppError.unauthorized();
      try {
        const { user, session } = await auth.refresh(presented);
        setSessionCookies(res, session);
        res.json({ user });
      } catch (err) {
        clearSessionCookies(res);
        throw err;
      }
    }),
  );

  router.post(
    "/logout",
    asyncHandler(async (req, res) => {
      const presented = req.cookies?.[REFRESH_COOKIE];
      await auth.logout(typeof presented === "string" ? presented : undefined);
      clearSessionCookies(res);
      res.status(204).end();
    }),
  );

  router.get(
    "/me",
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ user: await auth.getMe(req.user!.id) });
    }),
  );

  // Same response whether or not the email exists.
  router.post(
    "/forgot-password",
    limiter(5, 60 * 60 * 1000),
    validateBody(forgotSchema),
    asyncHandler(async (req, res) => {
      await auth.requestPasswordReset(req.body.email);
      res.status(202).json({ ok: true });
    }),
  );

  router.post(
    "/reset-password",
    limiter(10, 60 * 60 * 1000),
    validateBody(resetSchema),
    asyncHandler(async (req, res) => {
      await auth.resetPassword(req.body.token, req.body.password);
      clearSessionCookies(res);
      res.status(204).end();
    }),
  );

  router.post(
    "/verify-email",
    limiter(20, 60 * 60 * 1000),
    validateBody(verifySchema),
    asyncHandler(async (req, res) => {
      await auth.verifyEmail(req.body.token);
      res.status(204).end();
    }),
  );

  // Temporary shortcut while email is not set up. Needs NODE_ENV=development set explicitly, not defaulted.
  if (process.env.NODE_ENV === "development") {
    router.post(
      "/dev-verify",
      requireAuth,
      asyncHandler(async (req, res) => {
        await prisma.user.update({ where: { id: req.user!.id }, data: { emailVerifiedAt: new Date() } });
        res.json({ verified: true });
      }),
    );
  }

  router.post(
    "/resend-verification",
    requireAuth,
    limiter(3, 60 * 60 * 1000),
    asyncHandler(async (req, res) => {
      res.json(await auth.resendVerification(req.user!.id));
    }),
  );

  router.patch(
    "/me",
    requireAuth,
    validateBody(profilePatch),
    asyncHandler(async (req, res) => {
      res.json({ user: await auth.updateProfile(req.user!.id, req.body) });
    }),
  );

  return router;
}
