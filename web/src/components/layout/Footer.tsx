import Link from "next/link";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { Logo } from "@/components/brand/Logo";

const COLUMNS = [
  { title: "Explore", links: [["Places to visit", "/places"], ["Stays", "/stays"], ["Transport", "/transport"], ["Experiences", "/activities"], ["Travel guides", "/guides"]] },
  { title: "Plan", links: [["Trip planner", "/plan-your-trip"], ["Saved trips", "/my-trips"], ["Favorites", "/my-favorites"], ["My enquiries", "/my-enquiries"]] },
  { title: "For businesses", links: [["List your business", "/list-your-business"], ["Provider dashboard", "/provider/listings"]] },
] as const;

/** NEEDS_CONFIRMATION: contact details and legal pages are editable content (not built yet), so none are linked. */
export function Footer() {
  return (
    <Box component="footer" sx={{ mt: 8, bgcolor: "primary.dark", color: "#fff", pt: 6, pb: 4 }}>
      <Container maxWidth="lg">
        <Box sx={{ display: "grid", gap: 4, gridTemplateColumns: { xs: "1fr 1fr", md: "1.6fr 1fr 1fr 1fr" } }}>
          <Box sx={{ gridColumn: { xs: "1 / -1", md: "auto" } }}>
            <Logo light />
            <Typography variant="body2" sx={{ mt: 2, maxWidth: 320, opacity: 0.85 }}>A regional guide, free trip planner and marketplace for Chikmagalur (Chikkamagaluru), Karnataka.</Typography>
          </Box>
          {COLUMNS.map((c) => (
            <Box key={c.title} component="nav" aria-label={c.title}>
              <Typography variant="subtitle2" sx={{ mb: 1.5, color: "secondary.main" }}>{c.title}</Typography>
              <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1 }}>
                {c.links.map(([label, href]) => <li key={href}><Link href={href} style={{ color: "inherit", opacity: 0.9, textDecoration: "none", fontSize: 14 }}>{label}</Link></li>)}
              </Box>
            </Box>
          ))}
        </Box>
        <Typography variant="caption" sx={{ display: "block", mt: 5, opacity: 0.75 }}>
          Prices and travel times shown here are indicative. Contacting a provider is an enquiry, not a booking, and no payment is taken on this site.
        </Typography>
      </Container>
    </Box>
  );
}
