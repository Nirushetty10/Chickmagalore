/** Turns places into timed days. Pure and deterministic: travel times come from the caller. */
export const DAY_START = 8 * 60;
export const DAY_END = 19 * 60;
/** Driving between places in one day. The drive from and back to the start point is not counted. */
export const MAX_DRIVE = 4 * 60;
export const ASSUMED_VISIT = 60;
const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export interface Spot { id: string; name: string; lat: number | null; lng: number | null }
export interface SchedulePlace extends Spot {
  visitMinutes: number | null;
  openingTime?: string | null;
  closingTime?: string | null;
  closedDays?: string[];
}
/** `minutes` is used for planning; `known` is false when it is only an estimate. */
export type Travel = (from: Spot, to: Spot) => { km: number | null; minutes: number; known: boolean };
export interface Visit<P> { place: P; arrival: number; visitMinutes: number; assumedVisit: boolean; km: number | null; driveMinutes: number | null }
export interface Options<P> { days: number; perDay: number; start: Spot | null; startDate: string | null; required: P[]; optional: P[]; travel: Travel }

const clock = (t: string | null | undefined, fallback: number) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : fallback);
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.round(m % 60)).padStart(2, "0")}`;
export const dateOf = (startDate: string | null, day: number) => (startDate ? new Date(Date.parse(`${startDate}T00:00:00Z`) + (day - 1) * 86_400_000).toISOString().slice(0, 10) : null);
const closedOn = (p: SchedulePlace, date: string | null) => !!date && !!p.closedDays?.includes(DAY_CODES[new Date(`${date}T00:00:00Z`).getUTCDay()]!);

/**
 * Spreads places evenly over the days first. If an added place is then left out, it tries again
 * filling each day up to the pace limit.
 */
export function schedule<P extends SchedulePlace>(o: Options<P>) {
  const even = Math.min(o.perDay, Math.max(1, Math.ceil((o.required.length + o.optional.length) / o.days)));
  const first = fill(o, even);
  return first.unplaced.length && even < o.perDay ? fill(o, o.perDay) : first;
}

function fill<P extends SchedulePlace>(o: Options<P>, perDay: number) {
  const byName = (a: P, b: P) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  let required = [...o.required].sort(byName);
  let optional = [...o.optional]; // already in preference order
  let here: Spot | null = o.start;
  const days: { date: string | null; visits: Visit<P>[]; driveMinutes: number; returnMinutes: number | null }[] = [];

  for (let d = 1; d <= o.days; d++) {
    const date = dateOf(o.startDate, d);
    const last = d === o.days;
    const visits: Visit<P>[] = [];
    let now = DAY_START;
    let driven = 0;

    const attempt = (p: P) => {
      if (closedOn(p, date)) return null;
      const leg = here ? o.travel(here, p) : { km: null, minutes: 0, known: false };
      const counted = here === o.start ? 0 : leg.minutes;
      const arrival = Math.max(now + leg.minutes, clock(p.openingTime, DAY_START));
      const visitMinutes = p.visitMinutes ?? ASSUMED_VISIT;
      const leave = arrival + visitMinutes;
      if (leave > Math.min(DAY_END, clock(p.closingTime, DAY_END)) || driven + counted > MAX_DRIVE) return null;
      if (o.start) {
        // The way home must still be possible: today on the last day, otherwise on the days left.
        const home = o.travel(p, o.start).minutes;
        if (last ? leave + home > DAY_END : home > DAY_END - DAY_START) return null;
      }
      return { leg, counted, arrival, visitMinutes, leave };
    };

    // Places without coordinates cannot be ranked by distance, so they come last.
    const closeness = (x: { p: P; a: ReturnType<typeof attempt> }) => (x.p.lat === null ? Number.MAX_SAFE_INTEGER : x.a!.leg.minutes);

    while (visits.length < perDay) {
      // Added places come first; suggestions only fill the room that is left.
      const pick = (pool: P[]) => pool.map((p, i) => ({ p, i, a: attempt(p) })).filter((x) => x.a).sort((x, y) => closeness(x) - closeness(y) || x.i - y.i)[0];
      const next = pick(required) ?? pick(optional);
      if (!next) break;
      const { p, a } = next;
      visits.push({ place: p, arrival: a!.arrival, visitMinutes: a!.visitMinutes, assumedVisit: p.visitMinutes === null, km: a!.leg.km, driveMinutes: a!.leg.known ? a!.leg.minutes : null });
      now = a!.leave;
      driven += a!.counted;
      here = p;
      required = required.filter((x) => x !== p);
      optional = optional.filter((x) => x !== p);
    }

    let returnMinutes: number | null = null;
    if (last && o.start && here && here !== o.start) {
      returnMinutes = o.travel(here, o.start).minutes;
    }
    days.push({ date, visits, driveMinutes: visits.reduce((sum, v) => sum + (v.driveMinutes ?? 0), returnMinutes ?? 0), returnMinutes });
  }

  const dates = days.map((x) => x.date);
  const unplaced = required.map((p) => {
    const there = o.start ? o.travel(o.start, p).minutes : 0;
    const open = clock(p.closingTime, DAY_END) - clock(p.openingTime, DAY_START);
    const reason = dates.every((x) => closedOn(p, x)) ? "It is closed on every day of this trip."
      : there > DAY_END - DAY_START || (o.days === 1 && there * 2 + (p.visitMinutes ?? ASSUMED_VISIT) > DAY_END - DAY_START) ? "It is too far from your start point to fit between 8 am and 7 pm."
      : (p.visitMinutes ?? ASSUMED_VISIT) > open ? "The visit is longer than its opening hours."
      : "There is no room left. Add a day or choose a faster pace.";
    return { id: p.id, name: p.name, reason };
  });
  return { days, unplaced };
}
