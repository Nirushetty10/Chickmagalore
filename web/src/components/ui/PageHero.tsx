import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { HeroArt } from "./HeroArt";
import { ImageCarousel } from "./ImageCarousel";

interface Props {
  title: string;
  /** Second line, shown in mint. */
  accent?: string;
  eyebrow?: string;
  subtitle?: string;
  /** Row of small points under the subtitle. */
  children?: React.ReactNode;
  /** Right-hand slot (e.g. a featured card). */
  aside?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  /** Reserve space for a search card that overlaps the bottom edge. */
  overlap?: boolean;
  /** Photo for this page (overrides the site default). */
  image?: string | null;
  /** Photos for a taller hero that slides when there are two or more. */
  slides?: string[];
  /** Rendered above the title (e.g. breadcrumbs). */
  top?: React.ReactNode;
}

const PAD = { sm: { xs: 5, md: 6 }, md: { xs: 6, md: 8 }, lg: { xs: 7, md: 11 } } as const;
const photo = process.env.NEXT_PUBLIC_HERO_IMAGE_URL;

/** Site-wide banner. Shows a licensed photo if NEXT_PUBLIC_HERO_IMAGE_URL is set, otherwise illustrated hills. */
export function PageHero({ title, accent, eyebrow, subtitle, children, aside, size = "md", overlap = false, image, top, slides }: Props) {
  const bg = image ?? photo;
  return (
    <Box component="section" sx={{ position: "relative", overflow: "hidden", color: "#fff", bgcolor: "#1F5A40", pb: overlap ? { xs: 10, md: 9 } : PAD[size], ...(slides?.length && { minHeight: { xs: 420, md: 500 }, display: "flex", flexDirection: "column", justifyContent: "flex-end" }) }}>
      {slides?.length ? <Box sx={{ position: "absolute", inset: 0 }}><ImageCarousel images={slides} alt={title} height="100%" dots /></Box> : bg ? <Box aria-hidden sx={{ position: "absolute", inset: 0, backgroundImage: `url(${bg})`, backgroundSize: "cover", backgroundPosition: "center" }} /> : <HeroArt />}
      <Box aria-hidden sx={{ position: "absolute", inset: 0, pointerEvents: "none", background: "linear-gradient(90deg, rgba(8,38,26,.72) 0%, rgba(8,38,26,.42) 55%, rgba(8,38,26,.2) 100%)" }} />
      <Container maxWidth={size === "lg" ? false : "lg"} sx={{ position: "relative", width: "100%", pt: size === "lg" ? { xs: 5, md: 3.5 } : PAD[size], ...(size === "lg" && { px: { lg: "8%" } }), display: "grid", gap: 4, gridTemplateColumns: aside ? { xs: "1fr", md: size === "lg" ? "minmax(0, 1fr) auto" : "1.4fr 1fr" } : "1fr", alignItems: "center" }}>
        <Box>
          {top && <Box sx={{ mb: 2 }}>{top}</Box>}
          {eyebrow && <Typography sx={{ letterSpacing: "0.2em", fontSize: 12, fontWeight: 600, mb: 1, opacity: 0.9 }}>{eyebrow.toUpperCase()}</Typography>}
          <Typography variant="h1" sx={{ fontSize: { xs: 36, md: size === "lg" ? 56 : 48 }, lineHeight: 1.08 }}>
            {title}
            {accent && <Box component="span" sx={{ display: "block", color: "secondary.main" }}>{accent}</Box>}
          </Typography>
          {subtitle && <Typography sx={{ mt: size === "lg" ? 1 : 2, maxWidth: 560, fontSize: { xs: 16, md: 18 }, opacity: 0.95 }}>{subtitle}</Typography>}
          {children && <Box sx={{ mt: size === "lg" ? 2 : 3 }}>{children}</Box>}
        </Box>
        {aside && <Box>{aside}</Box>}
      </Container>
    </Box>
  );
}
