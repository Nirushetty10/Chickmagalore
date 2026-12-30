import type { PlaceLite, Plan } from "./types";

export interface ReadyPlan { id: string; title: string; days: number; itinerary: { dayNumber: number; places: PlaceLite[] }[] }

/** Keeps the admin's order. Times come from the usual recalculation. */
export const readyToPlan = (r: ReadyPlan): Plan => ({
  days: r.itinerary.map((d) => ({ dayNumber: d.dayNumber, stops: d.places.map((place) => ({ place, distanceFromPreviousKm: null })), activities: [], knownMinutes: 0, unknownDurationCount: 0 })),
  stays: [], transport: [], selectedStayId: null, selectedTransportId: null,
  estimate: { currency: "INR", lines: [], knownTotal: 0, unknowns: ["Stays", "Transport", "Meals", "Entry fees and permits"], budget: { amount: null, status: "no_budget", difference: null } },
  assumptions: ["This is a ready-made plan. You can change it. Nothing is booked."],
  warnings: [],
});
