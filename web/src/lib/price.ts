const BASIS: Record<string, string> = { PER_NIGHT: "per night", PER_DAY: "per day", PER_KM: "per km", PER_PERSON: "per person", PER_TRIP: "per trip" };

/** Always labelled indicative; returns null when the provider supplied no price. */
export function formatIndicativePrice(priceFrom: string | number | null, basis: string | null, currency = "INR"): string | null {
  if (priceFrom === null || basis === null) return null;
  const amount = new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(priceFrom));
  return `From ${amount} ${BASIS[basis] ?? ""} (indicative)`.replace("  ", " ");
}

/** Split form for cards: { amount: "₹2,500", basis: "per night" }. Null when the provider gave no price. */
export function priceParts(priceFrom: string | number | null, basis: string | null, currency = "INR"): { amount: string; basis: string } | null {
  if (priceFrom === null || basis === null) return null;
  const amount = new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(priceFrom));
  return { amount: `From ${amount}`, basis: BASIS[basis] ?? "" };
}
