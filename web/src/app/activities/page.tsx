import type { Metadata } from "next";
import { ListingsIndex } from "@/features/listings/ListingsIndex";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Experiences in Chikmagalur",
  description: "Guided treks, tours and local experiences in Chikmagalur (Chikkamagaluru), Karnataka. Prices are indicative; confirm with the provider.",
  alternates: { canonical: "/activities" },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string; q?: string; sort?: string; verified?: string }> }) {
  return <ListingsIndex category="activities" searchParams={await searchParams} />;
}
