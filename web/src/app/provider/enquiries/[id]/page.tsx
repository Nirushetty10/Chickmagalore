"use client";
import { useParams } from "next/navigation";
import { ProviderEnquiryDetail } from "@/features/provider/ProviderEnquiryDetail";

export default function ProviderEnquiryPage() {
  const { id } = useParams<{ id: string }>();
  return <ProviderEnquiryDetail id={id} />;
}
