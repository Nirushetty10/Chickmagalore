import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import express, { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Where place photos are saved. The default assumes the server runs from server/ next to web/.
 * NEEDS_CONFIRMATION: production hosting (object storage); `next start` may not serve files added after the build.
 */
const DIR = path.resolve(process.env.PLACE_UPLOAD_DIR ?? "../web/public/images/places");

/** Detects the type from the file's first bytes, not from what the browser claims. */
function extensionOf(b: Buffer): "jpg" | "png" | "webp" | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

/** Mounted inside the admin router, so only admins reach it. */
export const uploadsRouter = Router();

uploadsRouter.post(
  "/uploads/places",
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }),
  asyncHandler(async (req, res) => {
    const ext = Buffer.isBuffer(req.body) ? extensionOf(req.body) : null;
    if (!ext) throw AppError.badRequest("Upload a JPG, PNG or WebP image");
    // One folder per place. The strict pattern blocks path traversal.
    const folder = String(req.query.folder ?? "");
    if (folder.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(folder)) throw AppError.badRequest("A valid place slug is required");
    const dir = path.join(DIR, folder);
    const name = `${randomUUID()}.${ext}`; // never use the client's file name
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), req.body as Buffer);
    res.status(201).json({ url: `/images/places/${folder}/${name}` });
  }),
);
