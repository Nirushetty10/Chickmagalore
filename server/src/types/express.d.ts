import type { Role } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      id: string;
      /** Set by the authenticate middleware when a valid access cookie is present. */
      user?: { id: string; roles: Role[] };
    }
  }
}
export {};
