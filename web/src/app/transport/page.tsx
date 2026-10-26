import type { Metadata } from "next";
import { ListingsIndex } from "@/features/listings/ListingsIndex";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Transport in Chikmagalur",
  description: "Taxis, rentals and transfers in Chikmagalur (Chikkamagaluru), Karnataka. Prices are indicative; confirm with the provider.",
  alternates: { canonical: "/transport" },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string; q?: string; sort?: string; verified?: string }> }) {
  return <ListingsIndex category="transport" searchParams={await searchParams} />;
}
