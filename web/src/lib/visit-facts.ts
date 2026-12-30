import type { Place } from "@/lib/content-api";

const DAYS: Record<string, string> = { MON: "Monday", TUE: "Tuesday", WED: "Wednesday", THU: "Thursday", FRI: "Friday", SAT: "Saturday", SUN: "Sunday" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const EFFORT: Record<string, string> = { EASY: "Easy", MODERATE: "Moderate", HARD: "Hard" };

/** Only what is actually recorded. Unknown values produce no row. */
export function visitFacts(p: Partial<Pick<Place, "openingTime" | "closingTime" | "closedDays" | "bestMonths" | "effort" | "familyFriendly" | "visitNote">>) {
  const hours = p.openingTime && p.closingTime ? `${p.openingTime} to ${p.closingTime}` : p.openingTime ? `Opens ${p.openingTime}` : p.closingTime ? `Closes ${p.closingTime}` : "";
  return [
    ["Hours", hours],
    ["Closed on", (p.closedDays ?? []).map((d) => DAYS[d]).filter(Boolean).join(", ")],
    ["Best months", (p.bestMonths ?? []).map((m) => MONTHS[m - 1]).filter(Boolean).join(", ")],
    ["Effort", p.effort ? (EFFORT[p.effort] ?? "") : ""],
    ["Family friendly", p.familyFriendly == null ? "" : p.familyFriendly ? "Yes" : "No"],
    ["Parking and last walk", p.visitNote ?? ""],
  ].filter((row): row is [string, string] => row[1] !== "");
}
