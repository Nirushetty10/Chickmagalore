import type { PlannerPayload } from "@/schemas/planner";
import type { Plan } from "./types";

/** Turns a generated plan into the payload for POST /trips. The server re-verifies every id. */
export function planToTripPayload(prefs: PlannerPayload, plan: Plan, title?: string) {
  const itinerary = plan.days.map((d) => ({
    dayNumber: d.dayNumber,
    stops: [
      ...d.stops.map((s) => ({ kind: "PLACE" as const, attractionId: s.place.id })),
      ...d.activities.map((a) => ({ kind: "ACTIVITY" as const, listingId: a.id })),
      // The stay and vehicle the estimate was based on go on day 1.
      ...(d.dayNumber === 1 && plan.selectedStayId ? [{ kind: "STAY" as const, listingId: plan.selectedStayId }] : []),
      ...(d.dayNumber === 1 && plan.selectedTransportId ? [{ kind: "TRANSPORT" as const, listingId: plan.selectedTransportId }] : []),
    ],
  }));
  // `districts` guides generation only; the trip endpoint does not accept it.
  const { districts: _chosen, start, ...saved } = prefs;
  const where = plan.districts?.join(" & ") || "Karnataka";
  return { title: title ?? `${prefs.days}-day ${where} trip`.slice(0, 120), ...saved, startDate: saved.startDate ?? null, startLat: start?.lat ?? null, startLng: start?.lng ?? null, itinerary };
}

const KEY = "pendingPlan";
/** Keeps a generated plan across the sign-in redirect so an anonymous visitor does not lose it. */
export const stashPlan = (prefs: PlannerPayload, plan: Plan) => {
  try { sessionStorage.setItem(KEY, JSON.stringify({ prefs, plan })); } catch { /* storage unavailable */ }
};
export const takeStashedPlan = (): { prefs: PlannerPayload; plan: Plan } | null => {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    return JSON.parse(raw);
  } catch { return null; }
};
