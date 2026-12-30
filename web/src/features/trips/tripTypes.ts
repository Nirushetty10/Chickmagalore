export interface TripStop {
  id: string;
  position: number;
  kind: "PLACE" | "STAY" | "TRANSPORT" | "ACTIVITY";
  note: string | null;
  available: boolean;
  attraction: { id?: string; slug: string; name: string; area: string | null; visitMinutes: number | null; accessNote: string | null } | null;
  listing: { slug: string; name: string; area: string | null; priceFrom: string | null; priceBasis: string | null; currency: string; category: { slug: string } } | null;
}
export interface TripDay { id: string; dayNumber: number; stops: TripStop[] }
export interface TripEnquiry { reference: string; status: string; createdAt: string; listing: { slug: string; name: string }; quotes: { amount: string; currency: string }[] }
export interface TripView {
  id?: string;
  title: string;
  days: number;
  startDate: string | null;
  interests?: string[];
  pace?: string;
  startLat?: number | null;
  startLng?: number | null;
  adults: number;
  children: number;
  itinerary: TripDay[];
  enquiries?: TripEnquiry[];
}

export const KIND_LABEL: Record<TripStop["kind"], string> = { PLACE: "Place", STAY: "Stay", TRANSPORT: "Transport", ACTIVITY: "Activity" };

/** Sum of the latest quote on each enquiry that is still alive. Quotes are offers, not confirmed prices. */
export function quotedTotal(enquiries: TripEnquiry[]): { total: number; count: number } {
  const live = enquiries.filter((e) => !["DECLINED", "CANCELLED"].includes(e.status) && e.quotes[0]);
  return { total: live.reduce((s, e) => s + Number(e.quotes[0]!.amount), 0), count: live.length };
}
