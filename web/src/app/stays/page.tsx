import type { Metadata } from "next";
import { ListingsIndex } from "@/features/listings/ListingsIndex";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Stays in Chikmagalur",
  description: "Homestays, resorts and hotels in Chikmagalur (Chikkamagaluru), Karnataka. Prices are indicative; confirm with the provider.",
  alternates: { canonical: "/stays" },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string; q?: string; sort?: string; verified?: string }> }) {
  return <ListingsIndex category="stays" searchParams={await searchParams} />;
}
