import { Prisma } from "@prisma/client";

export function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return base.length >= 2 ? base : "listing";
}

export const isSlugCollision = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError &&
  err.code === "P2002" &&
  (Array.isArray(err.meta?.target) ? (err.meta.target as string[]).includes("slug") : String(err.meta?.target ?? "").includes("slug"));

/**
 * Runs `create` with slug candidates base, base-2, base-3... until one is free.
 * Relies on the database unique constraint, so it is safe under concurrency.
 */
export async function createWithUniqueSlug<T>(name: string, create: (slug: string) => Promise<T>, attempts = 6): Promise<T> {
  const base = slugify(name);
  for (let i = 1; i <= attempts; i++) {
    try {
      return await create(i === 1 ? base : `${base}-${i}`);
    } catch (err) {
      if (!isSlugCollision(err) || i === attempts) throw err;
    }
  }
  throw new Error("unreachable");
}
