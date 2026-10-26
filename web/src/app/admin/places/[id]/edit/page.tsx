"use client";
import { useParams } from "next/navigation";
import { PlaceForm } from "@/features/admin/PlaceForm";

export default function EditPlacePage() {
  const { id } = useParams<{ id: string }>();
  return <PlaceForm id={id} />;
}
