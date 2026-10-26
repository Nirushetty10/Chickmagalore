"use client";
import { useParams } from "next/navigation";
import { GuideForm } from "@/features/admin/GuideForm";

export default function EditGuidePage() {
  const { id } = useParams<{ id: string }>();
  return <GuideForm id={id} />;
}
