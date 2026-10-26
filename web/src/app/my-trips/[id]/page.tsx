import type { Metadata } from "next";
import { TripEditor } from "@/features/trips/TripEditor";

export const metadata: Metadata = { title: "Trip", robots: { index: false, follow: false } };

export default function TripPage() {
  return <TripEditor />;
}
