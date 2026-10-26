import type { Metadata } from "next";
import { Suspense } from "react";
import { Planner } from "@/features/planner/Planner";

export const metadata: Metadata = {
  title: "Free Chikmagalur Trip Planner",
  description: "Build a suggested multi-day itinerary for Chikmagalur (Chikkamagaluru) with places, stays and transport. Free, no account needed.",
  alternates: { canonical: "/plan-your-trip" },
};

export default function PlanYourTripPage() {
  return (
    <Suspense>
      <Planner />
    </Suspense>
  );
}
