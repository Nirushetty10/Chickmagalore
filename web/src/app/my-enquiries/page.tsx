import type { Metadata } from "next";
import { MyEnquiries } from "@/features/enquiries/MyEnquiries";

export const metadata: Metadata = { title: "My enquiries", robots: { index: false, follow: false } };

export default function MyEnquiriesPage() {
  return <MyEnquiries />;
}
