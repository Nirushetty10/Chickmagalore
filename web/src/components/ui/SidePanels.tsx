import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";

/** Dark-green call-to-action card ("Plan a Complete Trip"). */
export function PromoCard({ title = "Plan a Complete Trip", text, cta = "Open Trip Planner", href = "/plan-your-trip" }: { title?: string; text: string; cta?: string; href?: string }) {
  return (
    <Box sx={{ p: 3, borderRadius: 4, color: "#fff", background: "linear-gradient(135deg,#093F29 0%,#0E5A3A 60%,#2C7A56 100%)" }}>
      <Typography variant="h5" component="h2" sx={{ mb: 1 }}>{title}</Typography>
      <Typography variant="body2" sx={{ opacity: 0.92, mb: 2 }}>{text}</Typography>
      <Button component={Link} href={href} variant="contained" color="secondary" endIcon={<ArrowForward />}>{cta}</Button>
    </Box>
  );
}

/** White card with a short list of reassurances. Keep the copy factual: only promise what the platform does. */
export function WhyCard({ title, items }: { title: string; items: { title: string; text: string }[] }) {
  return (
    <Box sx={{ p: 3, borderRadius: 4, bgcolor: "background.paper", boxShadow: "0 2px 14px rgba(28,40,34,0.08)" }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>{title}</Typography>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.5 }}>
        {items.map((i) => (
          <Box component="li" key={i.title} sx={{ display: "flex", gap: 1.5 }}>
            <CheckCircleOutline color="primary" sx={{ mt: 0.25 }} aria-hidden />
            <Box><Typography fontWeight={600} variant="body2">{i.title}</Typography><Typography variant="caption" color="text.secondary">{i.text}</Typography></Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** Small icon + label row used under hero titles. */
export function HeroPoints({ items }: { items: { icon: React.ReactNode; title: string; text: string }[] }) {
  return (
    <Box sx={{ display: "flex", gap: { xs: 2, md: 4 }, flexWrap: "wrap" }}>
      {items.map((i) => (
        <Box key={i.title} sx={{ display: "flex", gap: 1.25, alignItems: "center" }}>
          <Box aria-hidden sx={{ width: 40, height: 40, borderRadius: "50%", display: "grid", placeItems: "center", border: "1px solid rgba(255,255,255,.5)", bgcolor: "rgba(255,255,255,.12)" }}>{i.icon}</Box>
          <Box><Typography fontWeight={600} variant="body2">{i.title}</Typography><Typography variant="caption" sx={{ opacity: 0.85 }}>{i.text}</Typography></Box>
        </Box>
      ))}
    </Box>
  );
}
