import type { Metadata } from "next";
import { SharedTrip } from "@/features/trips/SharedTrip";

// The token is in the URL: keep it out of search results and Referer headers.
export const metadata: Metadata = { title: "Shared trip", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function SharedTripPage() {
  return <SharedTrip />;
}
