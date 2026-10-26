import "dotenv/config";
import { PrismaClient, Role } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

/**
 * Dev seed. Intentionally seeds NO attractions: the spec forbids unverified
 * access rules, hours, fees or distances. Add attractions via admin tooling
 * (Phase 2) once facts are sourced.
 * NEEDS_CONFIRMATION: final category list.
 */
async function main() {
  const destination = await prisma.destination.upsert({
    where: { slug: "chikmagalur" },
    update: {},
    create: {
      slug: "chikmagalur",
      name: "Chikmagalur",
      state: "Karnataka",
      aliases: { create: [{ alias: "Chikkamagaluru" }, { alias: "Chikmagalur" }] },
    },
  });

  const categories = [
    ["stays", "Stays"],
    ["transport", "Transport"],
    ["activities", "Activities & Guides"],
  ] as const;
  for (const [i, [slug, name]] of categories.entries()) {
    await prisma.listingCategory.upsert({ where: { slug }, update: { name, sortOrder: i }, create: { slug, name, sortOrder: i } });
  }

  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (email && password) {
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, passwordHash, name: "Admin", emailVerifiedAt: new Date(), roles: { create: [{ role: Role.ADMIN }] } },
    });
  }
  console.log(`Seeded destination ${destination.slug}`);
}

main().finally(() => prisma.$disconnect());
