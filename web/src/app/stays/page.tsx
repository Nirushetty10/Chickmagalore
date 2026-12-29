import { districtName, districtPath } from "@/lib/districts";
import type { Metadata } from "next";
import { StaysIndex, type StaysParams } from "@/features/listings/StaysIndex";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ district?: string }> }): Promise<Metadata> {
  const { district } = await searchParams;
  const name = districtName(district);
  return {
    title: `Stays in ${name ?? "Karnataka"}`,
    description: `Stays in ${name ? `${name}, Karnataka` : "Karnataka"}. Details are indicative; confirm before you travel.`,
    alternates: { canonical: districtPath(name ? district! : "", "stays") },
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<StaysParams> }) {
  return <StaysIndex searchParams={await searchParams} />;
}
