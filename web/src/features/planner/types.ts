export interface PlaceLite { id: string; slug: string; name: string; area: string | null; visitMinutes: number | null; accessNote: string | null }
export interface ServiceLite { id: string; slug: string; name: string; subtype: string | null; area: string | null; priceFrom: number | null; priceBasis: string | null; verified: boolean }
export interface Plan {
  /** Names of the districts the plan visits. */
  districts?: string[];
  days: { dayNumber: number; stops: { place: PlaceLite; distanceFromPreviousKm: number | null; arrival?: string; visitMinutes?: number; assumedVisit?: boolean; driveMinutes?: number | null }[]; date?: string | null; returnMinutes?: number | null; knownMinutes: number; unknownDurationCount: number; activities: ServiceLite[] }[];
  stays: ServiceLite[];
  transport: ServiceLite[];
  selectedStayId: string | null;
  selectedTransportId: string | null;
  estimate: {
    currency: "INR";
    lines: { label: string; amount: number; basis: string; listingId: string | null }[];
    knownTotal: number;
    unknowns: string[];
    budget: { amount: number | null; status: "no_budget" | "within_known_costs" | "over_known_costs"; difference: number | null };
  };
  assumptions: string[];
  warnings: string[];
  unplaced?: { id: string; name: string; reason: string }[];
}
