import type { Metadata } from "next";
import { MyTrips } from "@/features/trips/MyTrips";

export const metadata: Metadata = { title: "My trips", robots: { index: false, follow: false } };

export default function MyTripsPage() {
  return <MyTrips />;
}
