"use client";
import { useState } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import Schedule from "@mui/icons-material/Schedule";
import Star from "@mui/icons-material/Star";
import { formatVisit } from "@/lib/format";
import { tagLabel } from "@/lib/categories";
import { metaDescription } from "@/lib/seo";
import type { Place } from "@/lib/content-api";
import { ImageCarousel } from "@/components/ui/ImageCarousel";
import { placeImages } from "@/lib/place-images";
import { TagIcon } from "@/components/ui/TagIcon";

type Item = Pick<Place, "slug" | "name" | "overview" | "area" | "visitMinutes" | "tags" | "imageUrl" | "imageAlt" | "gallery">;

/** Hero card for admin-curated ("featured") places; the dots switch between them. Renders nothing if there are none. */
export function FeaturedCard({ items }: { items: Item[] }) {
  const [i, setI] = useState(0);
  if (items.length === 0) return null;
  const p = items[Math.min(i, items.length - 1)]!;
  const tag = p.tags[0];
  return (
    <Box aria-label="Featured place" sx={{ position: "relative", width: { md: 300 }, borderRadius: 4, overflow: "hidden", color: "#fff", bgcolor: "rgba(10,45,30,.55)", border: "1px solid rgba(255,255,255,.25)", backdropFilter: "blur(6px)" }}>
      <Box sx={{ position: "relative", height: 196, background: p.imageUrl ? undefined : "linear-gradient(135deg,#7FB696,#2F6B4F)" }}>
                {p.imageUrl && <ImageCarousel key={p.slug} images={placeImages(p)} alt={p.imageAlt ?? ""} height="100%" />}
        <Chip size="small" icon={<Star />} label="Must Visit" sx={{ position: "absolute", top: 12, left: 12, bgcolor: "secondary.main", color: "primary.dark", fontWeight: 600 }} />
      </Box>
      <Box sx={{ position: "absolute", left: 0, right: 0, top: 80, height: 116, p: 1.5, display: "flex", gap: 1, alignItems: "flex-end", background: "linear-gradient(transparent, rgba(8,30,20,.9))" }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" component="h2">{p.name}</Typography>
          {(p.area || p.overview) && <Typography variant="body2" sx={{ opacity: 0.9, display: "flex", gap: 0.5, alignItems: "center" }}><PlaceOutlined sx={{ fontSize: 16 }} aria-hidden />{p.area ?? metaDescription(p.overview, 60)}</Typography>}
          <Box sx={{ display: "flex", gap: 2, mt: 1, fontSize: 13, flexWrap: "wrap" }}>
            {p.visitMinutes && <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}><Schedule sx={{ fontSize: 16 }} aria-hidden />{formatVisit(p.visitMinutes)}</Box>}
            {tag && <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}><TagIcon tag={tag} />{tagLabel(tag)}</Box>}
          </Box>
        </Box>
        <IconButton component={Link} href={`/places/${p.slug}`} aria-label={`View ${p.name}`} sx={{ bgcolor: "secondary.main", color: "primary.dark", "&:hover": { bgcolor: "secondary.dark" } }}><ArrowForward /></IconButton>
      </Box>
      {items.length > 1 && (
        <Box sx={{ display: "flex", justifyContent: "center", gap: 1, py: 0.75 }} role="group" aria-label="Choose featured place">
          {items.map((it, idx) => (
            <Box key={it.slug} component="button" type="button" aria-label={`Show ${it.name}`} aria-current={idx === i} onClick={() => setI(idx)}
              sx={{ width: idx === i ? 22 : 8, height: 8, borderRadius: 4, border: 0, p: 0, cursor: "pointer", bgcolor: idx === i ? "#fff" : "rgba(255,255,255,.5)", transition: "width .2s" }} />
          ))}
        </Box>
      )}
    </Box>
  );
}
