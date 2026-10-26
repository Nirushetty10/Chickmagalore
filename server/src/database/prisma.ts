import { PrismaClient } from "@prisma/client";

/** Single shared client; Prisma manages the connection pool. */
export const prisma = new PrismaClient();
