import { redirect } from "next/navigation";

/** NEEDS_CONFIRMATION: the operational dashboard (metrics) is Phase 6; until then land on content management. */
export default function AdminHome() {
  redirect("/admin/places");
}
