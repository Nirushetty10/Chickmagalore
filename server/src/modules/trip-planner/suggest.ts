import { DAY_END, DAY_START, MAX_DRIVE } from "./schedule.js";

/** Suggestion scoring, out of 100. Pure. Unknown data earns nothing for its factor. */
export const POINTS = { interest: 40, firstInterest: 30, extraInterest: 5, route: 30, family: 7, pace: 6, season: 7, verified: 10, sameType: 10 };
/** Route fit falls evenly to zero at this much added driving. */
export const FAR_MINUTES = 60;

export interface Candidate {
  id: string; name: string; featured: boolean; tags: string[]; closedDays: string[]; familyFriendly: boolean | null;
  effort: string | null; visitMinutes: number | null; bestMonths: number[]; lastVerifiedAt: Date | null;
}
export interface Wishes { interests: string[]; children: number; pace: "RELAXED" | "BALANCED" | "PACKED"; startDate: string | null; days: number; today: Date }

const suitsPace = (p: Candidate, pace: Wishes["pace"]) =>
  pace === "PACKED" ? p.visitMinutes !== null && p.visitMinutes <= 90 : pace === "RELAXED" ? p.effort === "EASY" : p.effort === "EASY" || p.effort === "MODERATE";

export function score(p: Candidate, w: Wishes, extraMinutes: number | null): number {
  let total = 0;
  const matches = w.interests.filter((i) => p.tags.includes(i)).length;
  if (matches) total += Math.min(POINTS.interest, POINTS.firstInterest + POINTS.extraInterest * (matches - 1));
  if (extraMinutes !== null) total += POINTS.route * Math.min(1, Math.max(0, 1 - extraMinutes / FAR_MINUTES));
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

/** Picks one at a time, marking down types already picked so the list is not all of one kind. */
export function diversify<T extends { score: number; featured: boolean; name: string; type: string | null }>(items: T[], count: number): T[] {
  const left = [...items];
  const picked: T[] = [];
  while (left.length && picked.length < count) {
    const adjusted = (x: T) => x.score - (x.type ? POINTS.sameType * picked.filter((p) => p.type === x.type).length : 0);
    const best = rank(left.map((x) => ({ item: x, score: adjusted(x), featured: x.featured, name: x.name })))[0]!.item;
    picked.push(best);
    left.splice(left.indexOf(best), 1);
  }
  return picked;
}

export interface Visit<P> { at: P | null; open: number | null; close: number | null; visit: number }

/** Times one day in order, the same way the timeline does. */
export function walk<P>(visits: Visit<P>[], from: P | null, end: P | null, minutes: (a: P, b: P) => number, start: P | null = null) {
  let limited = 0;
  let now = DAY_START;
  let driven = 0;
  let here = from;
  const move = (to: P | null) => {
    const m = here !== null && to !== null ? minutes(here, to) : 0;
    now += m;
    driven += m;
    if (start === null || (here !== start && to !== start)) limited += m;
    if (to !== null) here = to;
  };
  const late = visits.map((v) => {
    move(v.at);
    now = Math.max(now, v.open ?? now) + v.visit;
    return v.close !== null && now > v.close;
  });
  move(end);
  return { late, finish: now, driven, limited };
}

/** The cheapest slot where the new visit fits, or null. "extra" is null when it can't be measured. */
export function bestSlot<P>(day: Visit<P>[], add: Visit<P>, from: P | null, end: P | null, minutes: (a: P, b: P) => number, start: P | null = null) {
  const before = walk(day, from, end, minutes, start);
  let best: { position: number; extra: number | null; drive: number } | null = null;
  for (let position = 0; position <= day.length; position++) {
    const next = [...day.slice(0, position), add, ...day.slice(position)];
    const after = walk(next, from, end, minutes, start);
    const closesInTime = next.every((v, i) => !after.late[i] || (v !== add && before.late[i < position ? i : i - 1]));
    if (!closesInTime || after.finish > DAY_END || after.limited > MAX_DRIVE) continue;
    const drive = after.driven - before.driven;
    if (!best || drive < best.drive) {
      const measurable = add.at !== null && (from !== null || end !== null || day.some((v) => v.at !== null));
      best = { position, drive, extra: measurable ? Math.max(0, drive) : null };
    }
  }
  return best;
}
