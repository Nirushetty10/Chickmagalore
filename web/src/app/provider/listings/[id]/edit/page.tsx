"use client";
import { useParams } from "next/navigation";
import { ListingForm } from "@/features/provider/ListingForm";

export default function EditListingPage() {
  const { id } = useParams<{ id: string }>();
  return <ListingForm id={id} />;
}
