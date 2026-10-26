import type { Metadata } from "next";
import { Profile } from "@/features/account/Profile";

export const metadata: Metadata = { title: "My profile", robots: { index: false, follow: false } };

export default function ProfilePage() {
  return <Profile />;
}
