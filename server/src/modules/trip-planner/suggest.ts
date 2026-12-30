import { dateOf } from "./schedule.js";

/** Suggestion scoring, out of 100. Pure. Unknown data earns nothing for its factor. */
export const POINTS = { interest: 40, closeness: 30, family: 7, pace: 6, season: 7, verified: 10 };
/** Closeness falls evenly to zero at this distance. */
export const FAR_KM = 60;
const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export interface Candidate {
  id: string; name: string; featured: boolean; tags: string[]; closedDays: string[]; familyFriendly: boolean | null;
  effort: string | null; visitMinutes: number | null; bestMonths: number[]; lastVerifiedAt: Date | null;
}
export interface Wishes { interests: string[]; children: number; pace: "RELAXED" | "BALANCED" | "PACKED"; startDate: string | null; days: number; today: Date }

/** True only when the dates are known and the place is shut on every one of them. */
export const closedThroughout = (p: Pick<Candidate, "closedDays">, startDate: string | null, days: number) =>
  !!startDate && Array.from({ length: days }, (_, i) => new Date(`${dateOf(startDate, i + 1)}T00:00:00Z`).getUTCDay()).every((d) => p.closedDays.includes(DAY_CODES[d]!));

const suitsPace = (p: Candidate, pace: Wishes["pace"]) =>
  pace === "PACKED" ? p.visitMinutes !== null && p.visitMinutes <= 90 : pace === "RELAXED" ? p.effort === "EASY" : p.effort === "EASY" || p.effort === "MODERATE";

export function score(p: Candidate, w: Wishes, km: number | null): number {
  let total = 0;
  if (w.interests.length) total += (POINTS.interest * w.interests.filter((i) => p.tags.includes(i)).length) / w.interests.length;
  if (km !== null) total += POINTS.closeness * Math.max(0, 1 - km / FAR_KM);
  if (w.children > 0 && p.familyFriendly === true) total += POINTS.family;
  if (suitsPace(p, w.pace)) total += POINTS.pace;
  if (w.startDate && p.bestMonths.includes(Number(w.startDate.slice(5, 7)))) total += POINTS.season;
  if (p.lastVerifiedAt) {
    const limit = new Date(w.today);
    limit.setUTCMonth(limit.getUTCMonth() - 6);
    if (p.lastVerifiedAt >= limit && p.lastVerifiedAt <= w.today) total += POINTS.verified;
  }
  return Math.round(total);
}

export const rank = <T extends { score: number; featured: boolean; name: string }>(items: T[]) =>
  [...items].sort((a, b) => b.score - a.score || Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name));
