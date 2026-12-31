import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import VerifiedIcon from "@mui/icons-material/Verified";
import ArrowForward from "@mui/icons-material/ArrowForward";

export interface MetaChip { icon?: React.ReactNode; label: string }

interface Props {
  href: string;
  title: string;
  imageUrl?: string | null;
  imageAlt?: string | null;
  /** Shown when there is no photo. */
  fallbackIcon?: React.ReactNode;
  badge?: string;
  verified?: boolean;
  location?: string | null;
  description?: string | null;
  chips?: MetaChip[];
  tags?: string[];
  price?: string | null;
  priceNote?: string;
  cta?: string;
  /** Client component slot, e.g. a favourite heart. */
  favorite?: React.ReactNode;
  imageHeight?: number;
}

/** Shared card for places, stays, transport, experiences and favourites. Only renders data it is given. */
export function MediaCard({ href, title, imageUrl, imageAlt, fallbackIcon, badge, verified, location, description, chips = [], tags = [], price, priceNote, cta = "View Details", favorite, imageHeight = 168 }: Props) {
  return (
    <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Box sx={{ position: "relative", height: imageHeight, flexShrink: 0, overflow: "hidden", bgcolor: "#CFE6D6", background: imageUrl ? undefined : "linear-gradient(135deg,#BFE3CB 0%,#7FB696 55%,#3F7C5C 100%)", display: "grid", placeItems: "center", color: "rgba(255,255,255,.85)" }}>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={imageAlt ?? ""} loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <Box aria-hidden sx={{ "& svg": { fontSize: 56 } }}>{fallbackIcon}</Box>
        )}
        {badge && <Chip size="small" label={badge} sx={{ position: "absolute", top: 12, left: 12, bgcolor: "secondary.main", color: "primary.dark", fontWeight: 600 }} />}
        {favorite && <Box sx={{ position: "absolute", top: 8, right: 8 }}>{favorite}</Box>}
      </Box>
      <Box sx={{ p: 2, display: "flex", flexDirection: "column", gap: 0.75, flex: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
          <Typography variant="h6" component="h3" sx={{ fontSize: 19, lineHeight: 1.25 }}>
            <Link href={href} style={{ color: "inherit", textDecoration: "none" }}>{title}</Link>
          </Typography>
          {verified && <Chip size="small" icon={<VerifiedIcon />} color="success" variant="outlined" label="Verified" />}
        </Box>
        {location && (
          <Typography variant="body2" color="text.secondary" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <PlaceOutlined sx={{ fontSize: 16 }} aria-hidden /> {location}
          </Typography>
        )}
        {description && <Typography variant="body2" color="text.secondary">{description}</Typography>}
        {chips.length > 0 && (
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 0.5 }}>
            {chips.map((c) => (
              <Box key={c.label} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1, py: 0.35, bgcolor: "#F2F0E8", borderRadius: 1.5, fontSize: 13, "& svg": { fontSize: 16 } }}>{c.icon}{c.label}</Box>
            ))}
          </Box>
        )}
        {tags.length > 0 && (
          <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mt: 0.5 }}>
            {tags.map((t) => <Chip key={t} size="small" label={t} sx={{ bgcolor: "secondary.light", color: "primary.dark" }} />)}
          </Box>
        )}
        <Box sx={{ mt: "auto", pt: 1.5, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
          <Box>{price && <><Typography component="span" fontWeight={700}>{price}</Typography>{priceNote && <Typography component="span" variant="caption" color="text.secondary"> {priceNote}</Typography>}</>}</Box>
          <Button component={Link} href={href} variant="outlined" size="small" endIcon={<ArrowForward />}>{cta}</Button>
        </Box>
      </Box>
    </Card>
  );
}
