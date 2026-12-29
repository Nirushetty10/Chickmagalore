import Link from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { SERIF } from "@/theme";
import { BRAND } from "@/lib/brand";

export function MountainMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.7} viewBox="0 0 60 42" aria-hidden="true">
      <path d="M0 42 L19 12 L28 24 L38 6 L60 42 Z" fill="#0E5A3A" />
      <path d="M38 6 L44 16 L40 14 L36 18 L33 13 Z" fill="#fff" opacity="0.9" />
      <path d="M0 42 L19 12 L27 23 L21 27 L16 22 L9 33 Z" fill="#1F7A52" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Box component={Link} href="/" aria-label={`${BRAND.name}: ${BRAND.tagline}, home`} sx={{ display: "inline-flex", alignItems: "center", gap: 1, textDecoration: "none" }}>
      <MountainMark />
      <Box sx={{ lineHeight: 1 }}>
        <Typography component="span" sx={{ display: "block", fontFamily: SERIF, fontWeight: 700, fontSize: 24, color: light ? "#fff" : "primary.dark", letterSpacing: "-0.01em" }}>{BRAND.name}</Typography>
        <Typography component="span" sx={{ display: "block", fontSize: 9, letterSpacing: "0.08em", textTransform: "uppercase", color: light ? "rgba(255,255,255,.8)" : "text.secondary", mt: 0.25 }}>{BRAND.tagline}</Typography>
      </Box>
    </Box>
  );
}
