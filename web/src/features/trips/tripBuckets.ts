export type Bucket = "upcoming" | "past" | "undated";

/** Upcoming = starts today or later, Past = start date already gone by, Undated = no start date set. */
export function tripBucket(startDate: string | null, today: Date = new Date()): Bucket {
  if (!startDate) return "undated";
  return startDate.slice(0, 10) >= today.toISOString().slice(0, 10) ? "upcoming" : "past";
}

export const BUCKET_LABEL: Record<Bucket, string> = { upcoming: "Upcoming", past: "Past", undated: "No date set" };
