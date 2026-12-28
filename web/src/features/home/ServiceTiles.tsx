import Link from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import DirectionsCar from "@mui/icons-material/DirectionsCar";
import Hotel from "@mui/icons-material/Hotel";
import Hiking from "@mui/icons-material/Hiking";
import MenuBook from "@mui/icons-material/MenuBook";

const TILES = [
  { href: "/stays", img: "/design/stays.jpg", title: "Stays", text: "Homestays, resorts and unique stays", icon: <Hotel />, from: "#1F6B4A", to: "#0F3F2C" },
  { href: "/transport", img: "/design/transport.jpg", title: "Transport", text: "Taxis, tempo travellers, bikes and more", icon: <DirectionsCar />, from: "#2F6F7A", to: "#123F4A" },
  { href: "/activities", img: "/design/experiences.jpg", title: "Experiences", text: "Coffee tours, treks, food and more", icon: <Hiking />, from: "#8A5A2B", to: "#4A2F14" },
  { href: "/guides", img: "/design/guides.jpg", title: "Local Guides", text: "Guides and local advice", icon: <MenuBook />, from: "#55703A", to: "#2A3E1B" },
] as const;

export function ServiceTiles() {
  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
      {TILES.map((t) => (
        <Box key={t.href} component={Link} href={t.href} sx={{ display: "flex", alignItems: "flex-end", gap: 1.5, p: 1.75, minHeight: 128, borderRadius: 4, color: "#fff", textDecoration: "none", background: `linear-gradient(180deg, transparent 20%, rgba(8,30,20,.85)), url(${t.img}) center/cover, ${t.from}`, "&:hover": { filter: "brightness(1.08)" } }}>
          <Box aria-hidden sx={{ width: 44, height: 44, borderRadius: "50%", bgcolor: "rgba(255,255,255,.92)", color: "primary.dark", display: "grid", placeItems: "center", flexShrink: 0 }}>{t.icon}</Box>
          <Box sx={{ flex: 1 }}><Typography variant="h6" component="h3" sx={{ fontSize: 19 }}>{t.title}</Typography><Typography variant="caption" sx={{ opacity: 0.9 }}>{t.text}</Typography></Box>
          <ArrowForward aria-hidden />
        </Box>
      ))}
    </Box>
  );
}
