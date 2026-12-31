import { prisma } from "../../database/prisma.js";
import { createRoadDistances, pointKey, type Point } from "./road.js";

/** The key is read here, on the server only. Without it every distance is a labelled straight line. */
export const roadDistances = createRoadDistances({
  apiKey: process.env.ORS_API_KEY,
  fetcher: (...args) => fetch(...args),
  warn: (message) => console.warn(message),
  read: (fromKey, toKeys) => prisma.routeDistance.findMany({ where: { fromKey, toKey: { in: toKeys } } }),
  write: async (fromKey, rows) => { await prisma.routeDistance.createMany({ data: rows.map((r) => ({ fromKey, ...r })), skipDuplicates: true }); },
});

/** Drops cached routes for a location that has moved. */
export async function clearDistances(old: Point) {
  const key = pointKey(old);
  await prisma.routeDistance.deleteMany({ where: { OR: [{ fromKey: key }, { toKey: key }] } });
}
