import { ContentKind, Prisma } from "@prisma/client";
import { AppError } from "../../utils/AppError.js";

export type Tx = Prisma.TransactionClient;

export function mapUniqueViolation(err: unknown, what: string): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    throw new AppError(409, "CONFLICT", `${what} with this slug already exists`);
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
    throw AppError.badRequest("Referenced record does not exist");
  }
  throw err;
}

export function audit(tx: Tx, actorId: string, action: string, entityType: string, entityId: string, metadata?: Prisma.InputJsonValue) {
  return tx.auditLog.create({ data: { actorId, action, entityType, entityId, metadata } });
}

/**
 * Keeps old URLs alive after a rename: old -> new, anything that pointed at old now points at new,
 * and a redirect whose source equals the new slug is removed so no loop can form.
 */
export async function recordSlugChange(tx: Tx, kind: ContentKind, oldSlug: string, newSlug: string) {
  if (oldSlug === newSlug) return;
  await tx.slugRedirect.deleteMany({ where: { kind, oldSlug: newSlug } });
  await tx.slugRedirect.updateMany({ where: { kind, newSlug: oldSlug }, data: { newSlug } });
  await tx.slugRedirect.upsert({
    where: { kind_oldSlug: { kind, oldSlug } },
    create: { kind, oldSlug, newSlug },
    update: { newSlug },
  });
}

export const toDate = (v: string | null | undefined) => (v === undefined ? undefined : v === null ? null : new Date(v));
