import { districtName, districtPath } from "@/lib/districts";
import type { Metadata } from "next";
import { StaysIndex, type StaysParams } from "@/features/listings/StaysIndex";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ district?: string }> }): Promise<Metadata> {
  const { district } = await searchParams;
  const name = districtName(district);
  return {
    title: `Transport in ${name ?? "Karnataka"}`,
    description: `Transport in ${name ? `${name}, Karnataka` : "Karnataka"}. Details are indicative; confirm before you travel.`,
    alternates: { canonical: districtPath(name ? district! : "", "transport") },
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<StaysParams> }) {
  return <StaysIndex category="transport" searchParams={await searchParams} />;
}
