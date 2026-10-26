import { z } from "zod";

/** Shared pagination contract: ?page=1&pageSize=12 (max 50). */
export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});
export type Pagination = z.infer<typeof paginationQuery>;

export function paginated<T>(items: T[], total: number, { page, pageSize }: Pagination) {
  return { items, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
