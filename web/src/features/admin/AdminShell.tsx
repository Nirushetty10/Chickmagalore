"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Container from "@mui/material/Container";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import { RequireRole } from "./RequireRole";

const TABS = [
  { label: "Places", href: "/admin/places" },
  { label: "Guides", href: "/admin/guides" },
  { label: "Listings", href: "/admin/listings" },
  { label: "Add stays", href: "/admin/stays" },
  { label: "Ready plans", href: "/admin/ready-plans" },
  { label: "Audit log", href: "/admin/audit-logs" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = TABS.find((t) => pathname.startsWith(t.href))?.href ?? false;
  return (
    <RequireRole role="ADMIN">
      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Tabs value={current} variant="scrollable" aria-label="Admin sections" sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}>
          {TABS.map((t) => (
            <Tab key={t.href} value={t.href} label={t.label} component={Link} href={t.href} />
          ))}
        </Tabs>
        {children}
      </Container>
    </RequireRole>
  );
}
