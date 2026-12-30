import { prisma } from "../../database/prisma.js";
import { roadDistances } from "../distance/index.js";
import { haversineKm } from "./planner.js";
import { ASSUMED_VISIT, DAY_END, DAY_START, MAX_DRIVE, dateOf, hhmm } from "./schedule.js";
import type { TimelineBody } from "./trips.schemas.js";

/** Times a day-by-day order the visitor chose. Unlike the generator it never reorders or drops a stop: problems become warnings. */
type Point = { lat: number; lng: number };
const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const clock = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const time = (m: number) => (m >= 24 * 60 ? "after midnight" : hhmm(m));

/** `planning` is used for the clock; `driveMinutes` is only set when it came from road data. */
async function leg(from: Point | null, to: Point | null) {
  if (!from || !to) return { km: null, driveMinutes: null, straightLine: false, planning: 0 };
  const [road] = await roadDistances(from, [to]);
  const planning = road!.minutes ?? Math.round((haversineKm(from, to) * 1.3 * 60) / 40);
  return { km: road!.km, driveMinutes: road!.minutes, straightLine: road!.straightLine, planning };
}

const point = (x: { latitude: unknown; longitude: unknown }): Point | null =>
  x.latitude === null || x.longitude === null ? null : { lat: Number(x.latitude), lng: Number(x.longitude) };

export async function timeline(input: TimelineBody) {
  const ids = [...new Set(input.days.flat())];
  const [places, stayRows] = await Promise.all([
    prisma.attraction.findMany({
      where: { id: { in: ids }, status: "PUBLISHED" },
      select: { id: true, slug: true, name: true, latitude: true, longitude: true, visitMinutes: true, openingTime: true, closingTime: true, closedDays: true, accessNote: true, excludeFromPlanner: true },
    }),
    input.days.length > 1
      ? prisma.listing.findMany({ where: { status: "APPROVED", pausedAt: null, category: { slug: "stays" } }, select: { slug: true, name: true, latitude: true, longitude: true }, take: 500 })
      : [],
  ]);
  const byId = new Map(places.map((p) => [p.id, p]));
  const stays = stayRows.flatMap((s) => { const at = point(s); return at ? [{ slug: s.slug, name: s.name, at }] : []; });

  let here: Point | null = input.start;
  const days = [];
  for (const [index, dayIds] of input.days.entries()) {
    const date = dateOf(input.startDate, index + 1);
    const weekday = date ? DAY_CODES[new Date(`${date}T00:00:00Z`).getUTCDay()]! : null;
    let now = DAY_START;
    let driven = 0;
    let last: Point | null = null;
    const stops = [];
    for (const placeId of dayIds) {
      const p = byId.get(placeId);
      if (!p) {
        stops.push({ placeId, slug: null, name: null, lat: null, lng: null, arrival: null, visitMinutes: null, assumedVisit: false, km: null, driveMinutes: null, straightLine: false, warnings: ["This place is no longer available, so it is not timed."] });
        continue;
      }
      const at = point(p);
      const drive = await leg(here, at);
      const reached = now + drive.planning;
      const arrival = p.openingTime ? Math.max(reached, clock(p.openingTime)) : reached;
      const visitMinutes = p.visitMinutes ?? ASSUMED_VISIT;
      const leave = arrival + visitMinutes;
      driven += drive.planning;

      const warnings: string[] = [];
      if (weekday && p.closedDays.includes(weekday)) warnings.push("Closed on this day of the week.");
      if (p.openingTime && reached < clock(p.openingTime)) warnings.push(`Opens at ${p.openingTime}, so you would need to wait.`);
      if (p.closingTime && arrival >= clock(p.closingTime)) warnings.push(`You would arrive after it closes at ${p.closingTime}.`);
      else if (p.closingTime && leave > clock(p.closingTime)) warnings.push(`It closes at ${p.closingTime}, before your visit would end.`);
      if (leave > DAY_END) warnings.push("This runs past 7 pm.");
      if (drive.planning > 0 && driven > MAX_DRIVE) warnings.push("This takes the day past 4 hours of driving.");
      if (!at) warnings.push("No map location is stored, so the drive is not counted.");
      if (p.excludeFromPlanner) warnings.push("This place has a known restriction. Check before you go.");
      if (p.accessNote) warnings.push(p.accessNote);

      stops.push({ placeId, slug: p.slug, name: p.name, lat: at?.lat ?? null, lng: at?.lng ?? null, arrival: time(arrival), visitMinutes, assumedVisit: p.visitMinutes === null, km: drive.km, driveMinutes: drive.driveMinutes, straightLine: drive.straightLine, warnings });
      now = leave;
      if (at) { here = at; last = at; }
    }

    const isLast = index === input.days.length - 1;
    const dayWarnings: string[] = [];
    let home = null;
    if (isLast && input.start && here && here !== input.start) {
      const drive = await leg(here, input.start);
      const arrival = now + drive.planning;
      home = { arrival: time(arrival), km: drive.km, driveMinutes: drive.driveMinutes, straightLine: drive.straightLine };
      if (arrival > DAY_END) dayWarnings.push("The drive back gets you in after 7 pm.");
      if (driven + drive.planning > MAX_DRIVE) dayWarnings.push("With the drive back, this day is over 4 hours of driving.");
    }

    let stay = null;
    if (!isLast && last && stays.length) {
      const end = last;
      const nearest = stays.map((s) => ({ ...s, straight: haversineKm(end, s.at) })).sort((a, b) => a.straight - b.straight || a.name.localeCompare(b.name))[0]!;
      const drive = await leg(end, nearest.at);
      stay = { slug: nearest.slug, name: nearest.name, km: drive.km, driveMinutes: drive.driveMinutes, straightLine: drive.straightLine };
    }
    days.push({ date, stops, home, stay, warnings: dayWarnings });
  }
  return { days };
}
