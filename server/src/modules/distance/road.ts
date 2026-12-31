import { haversineKm } from "../trip-planner/planner.js";

export interface Point { lat: number; lng: number }
/** `straightLine` means the routing service was not available: there is then no drive time. */
export interface Distance { km: number; minutes: number | null; straightLine: boolean }
export interface CacheRow { toKey: string; km: number; minutes: number }
export interface Deps {
  apiKey: string | undefined;
  fetcher: typeof fetch;
  read: (fromKey: string, toKeys: string[]) => Promise<CacheRow[]>;
  write: (fromKey: string, rows: CacheRow[]) => Promise<void>;
  /** Says why road figures are missing. */
  warn?: (message: string) => void;
}

export const pointKey = (p: Point) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
const round = (km: number) => Math.round(km * 10) / 10;
const URL = "https://api.heigit.org/openrouteservice/v2/matrix/driving-car";

export function createRoadDistances(deps: Deps) {
  let pausedUntil = 0; // set after the daily or per-minute limit is hit

  return async function roadDistances(from: Point, tos: Point[]): Promise<Distance[]> {
    const fromKey = pointKey(from);
    const keys = tos.map(pointKey);
    const known = new Map<string, CacheRow>();
    try {
      for (const row of await deps.read(fromKey, keys)) known.set(row.toKey, row);
    } catch { /* a cache failure must not break the page */ }

    const missing = [...new Map(tos.map((p, i) => [keys[i]!, p])).entries()].filter(([k]) => !known.has(k));
    if (missing.length && !deps.apiKey) deps.warn?.("Road distances are off: ORS_API_KEY is not set");
    if (missing.length && deps.apiKey && Date.now() >= pausedUntil) {
      try {
        const res = await deps.fetcher(URL, {
          method: "POST",
          headers: { Authorization: deps.apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            locations: [from, ...missing.map(([, p]) => p)].map((p) => [p.lng, p.lat]),
            sources: [0],
            destinations: missing.map((_, i) => i + 1),
            metrics: ["distance", "duration"],
            units: "km",
          }),
          signal: AbortSignal.timeout(5000),
        });
        if (res.status === 429 || res.status === 403) pausedUntil = Date.now() + 10 * 60_000;
        if (!res.ok) deps.warn?.(`Routing service answered ${res.status}`);
        if (res.ok) {
          const data = (await res.json()) as { distances?: (number | null)[][]; durations?: (number | null)[][] };
          const rows = missing.flatMap(([toKey], i) => {
            const km = data.distances?.[0]?.[i];
            const seconds = data.durations?.[0]?.[i];
            return typeof km === "number" && typeof seconds === "number" ? [{ toKey, km: round(km), minutes: Math.round(seconds / 60) }] : [];
          });
          if (rows.length < missing.length) deps.warn?.(`No road route for ${missing.length - rows.length} of ${missing.length} points from ${fromKey}`);
          rows.forEach((r) => known.set(r.toKey, r));
          await deps.write(fromKey, rows).catch(() => {});
        }
      } catch (error) {
        deps.warn?.(`Routing request failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    return tos.map((p, i) => {
      const hit = known.get(keys[i]!);
      return hit ? { km: hit.km, minutes: hit.minutes, straightLine: false } : { km: round(haversineKm(from, p)), minutes: null, straightLine: true };
    });
  };
}
