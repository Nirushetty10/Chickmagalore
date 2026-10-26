"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import EventNote from "@mui/icons-material/EventNote";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import MailOutline from "@mui/icons-material/MailOutline";
import PersonOutline from "@mui/icons-material/PersonOutline";
import { PageHero } from "@/components/ui/PageHero";
import { RequireRole } from "@/features/admin/RequireRole";

export const ACCOUNT_NAV = [
  { label: "My Profile", href: "/profile", icon: <PersonOutline /> },
  { label: "Saved Trips", href: "/my-trips", icon: <EventNote /> },
  { label: "Favorites", href: "/my-favorites", icon: <FavoriteBorder /> },
  { label: "My Enquiries", href: "/my-enquiries", icon: <MailOutline /> },
] as const;

/** Banner + sidebar shared by the signed-in traveler pages. */
export function AccountLayout({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <RequireRole role="TRAVELER">
      <PageHero size="sm" title={title} subtitle={subtitle} />
      <Container maxWidth="lg" sx={{ py: 4, display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "220px minmax(0,1fr)" }, alignItems: "start" }}>
        <Box component="nav" aria-label="Account" sx={{ display: "flex", flexDirection: { xs: "row", md: "column" }, gap: 0.5, overflowX: "auto" }}>
          {ACCOUNT_NAV.map((i) => {
            const active = pathname === i.href || pathname.startsWith(`${i.href}/`);
            return (
              <Box key={i.href} component={Link} href={i.href} aria-current={active ? "page" : undefined}
                sx={{ display: "flex", alignItems: "center", gap: 1.25, px: 1.75, py: 1.25, borderRadius: 2.5, textDecoration: "none", whiteSpace: "nowrap", fontWeight: active ? 700 : 500, color: active ? "primary.dark" : "text.primary", bgcolor: active ? "secondary.light" : "transparent", "&:hover": { bgcolor: "secondary.light" } }}>
                {i.icon}<Typography component="span" fontWeight="inherit">{i.label}</Typography>
              </Box>
            );
          })}
        </Box>
        <Box>{children}</Box>
      </Container>
    </RequireRole>
  );
}
