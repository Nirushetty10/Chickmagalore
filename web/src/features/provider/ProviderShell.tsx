"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Container from "@mui/material/Container";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import { useAuth } from "@/features/auth/useAuth";
import { RequireRole } from "@/features/admin/RequireRole";

const TABS = [
  { label: "My listings", href: "/provider/listings" },
  { label: "Enquiries", href: "/provider/enquiries" },
  { label: "Analytics", href: "/provider/analytics" },
  { label: "Business profile", href: "/provider/profile" },
];

export function ProviderShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = TABS.find((t) => pathname.startsWith(t.href))?.href ?? false;
  const router = useRouter();
  const { user } = useAuth();
  const unverified = !!user?.roles.includes("PROVIDER") && user.emailVerifiedAt === null;
  useEffect(() => { if (unverified) router.replace("/verify-email"); }, [unverified, router]);
  return (
    <RequireRole role="PROVIDER">
      <Container maxWidth="md" sx={{ py: 3 }}>
        <Tabs value={current} variant="scrollable" aria-label="Provider sections" sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}>
          {TABS.map((t) => <Tab key={t.href} value={t.href} label={t.label} component={Link} href={t.href} />)}
        </Tabs>
        {unverified ? null : children}
      </Container>
    </RequireRole>
  );
}
