/** Recommendation scores, each out of 100. Only stored facts earn points; there are no ratings or tracking. */
const RECENT_MS = 183 * 24 * 60 * 60 * 1000;
export const NEAR_KM = 30;

interface PlaceFacts { featured?: boolean; lastVerifiedAt?: Date | null; imageUrl?: string | null; gallery?: string[]; visitMinutes?: number | null; openingTime?: string | null; tags: string[] }
interface StayFacts { verifiedAt?: Date | null; imageUrl?: string | null; gallery?: string[]; priceFrom?: unknown; description?: string | null; latitude?: unknown }

const hasPhoto = (x: { imageUrl?: string | null; gallery?: string[] }) => !!x.imageUrl || !!x.gallery?.length;
const closeness = (km: number | null) => (km === null ? 0 : Math.max(0, 1 - km / NEAR_KM));

export const placeQuality = (p: PlaceFacts, now = Date.now()) =>
  (p.featured ? 40 : 0) + (p.lastVerifiedAt && now - p.lastVerifiedAt.getTime() <= RECENT_MS ? 25 : 0) + (hasPhoto(p) ? 15 : 0) + (p.visitMinutes ? 10 : 0) + (p.openingTime ? 10 : 0);

export const stayQuality = (s: StayFacts) =>
  (s.verifiedAt ? 40 : 0) + (hasPhoto(s) ? 25 : 0) + (s.priceFrom != null ? 15 : 0) + (s.description ? 10 : 0) + (s.latitude != null ? 10 : 0);

/** Likeness 40, closeness 30, quality 30. Zero means unrelated and far, so it is not suggested on likeness grounds. */
export function similarPlaceScore(current: { tags: string[] }, other: PlaceFacts, km: number | null) {
  const shared = current.tags.filter((t) => other.tags.includes(t)).length;
  const like = current.tags.length ? shared / current.tags.length : 0;
  return Math.round(40 * like + 30 * closeness(km) + 0.3 * placeQuality(other));
}

/** Closeness 60, quality 40. */
export const stayNearScore = (s: StayFacts, km: number) => Math.round(60 * closeness(km) + 0.4 * stayQuality(s));

export const byScore = <T extends { name: string }>(items: T[], score: (x: T) => number) =>
  items.map((x) => ({ x, s: score(x) })).sort((a, b) => b.s - a.s || a.x.name.localeCompare(b.x.name)).map((r) => r.x);
