import type { Metadata } from "next";
import { Suspense } from "react";
import { TravelerEnquiry } from "@/features/enquiries/TravelerEnquiry";

// The private token lives in this page's URL: keep it out of search results and Referer headers.
export const metadata: Metadata = { title: "Your enquiry", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function EnquiryPage() {
  return (
    <Suspense>
      <TravelerEnquiry />
    </Suspense>
  );
}
