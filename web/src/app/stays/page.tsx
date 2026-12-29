import type { Metadata } from "next";
import { StaysIndex, type StaysParams } from "@/features/listings/StaysIndex";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Stays in Chikmagalur",
  description: "Homestays, resorts and hotels in Chikmagalur (Chikkamagaluru), Karnataka. Prices are indicative; confirm with the provider.",
  alternates: { canonical: "/stays" },
};

export default async function Page({ searchParams }: { searchParams: Promise<StaysParams> }) {
  return <StaysIndex searchParams={await searchParams} />;
}
