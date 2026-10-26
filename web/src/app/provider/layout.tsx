import type { Metadata } from "next";
import { ProviderShell } from "@/features/provider/ProviderShell";

export const metadata: Metadata = { title: "Provider dashboard", robots: { index: false, follow: false } };

export default function ProviderLayout({ children }: { children: React.ReactNode }) {
  return <ProviderShell>{children}</ProviderShell>;
}
