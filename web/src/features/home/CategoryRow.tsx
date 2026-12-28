import Link from "next/link";
import Box from "@mui/material/Box";
import Pets from "@mui/icons-material/Pets";
import Restaurant from "@mui/icons-material/Restaurant";
import Typography from "@mui/material/Typography";
import { HOME_CATEGORIES, tagLabel } from "@/lib/categories";
import { TagIcon } from "@/components/ui/TagIcon";

const TINT: Record<string, string> = { nature: "#DDF3E2", coffee: "#FBE9D9", trekking: "#FDE2E0", waterfalls: "#DCEEFB", temples: "#FBEBD0", viewpoints: "#E9E1F7" };

/** Each circle filters /places by the same interest tag the trip planner uses. */
export function CategoryRow() {
  return (
    <Box component="nav" aria-label="Browse places by interest" sx={{ display: "flex", position: "relative", zIndex: 1, width: "fit-content", maxWidth: "100%", mx: "auto", justifyContent: "center", flexWrap: "wrap", py: 1.5 }}>
      {HOME_CATEGORIES.map((c) => (
        <Box key={c} component={Link} href={`/places?tag=${c}`} sx={{ textAlign: "center", textDecoration: "none", color: "text.primary", width: 104 }}>
          <Box sx={{ width: 42, height: 42, mx: "auto", mb: 0.75, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: TINT[c], color: "primary.dark", "& svg": { fontSize: 22 } }}><TagIcon tag={c} fontSize="medium" /></Box>
          <Typography variant="caption" noWrap display="block" sx={{ fontWeight: 500, fontSize: 11 }}>{tagLabel(c)}</Typography>
        </Box>
      ))}
      {[{ label: "Wildlife", icon: <Pets />, bg: "#DDF3E2" }, { label: "Local Food", icon: <Restaurant />, bg: "#FDE2E0" }].map((x) => (
        <Box key={x.label} component={Link} href="/activities" sx={{ textAlign: "center", textDecoration: "none", color: "text.primary", width: 88 }}>
          <Box sx={{ width: 42, height: 42, mx: "auto", mb: 0.75, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: x.bg, color: "primary.dark" }}>{x.icon}</Box>
          <Typography variant="caption" noWrap display="block" sx={{ fontWeight: 500, fontSize: 11 }}>{x.label}</Typography>
        </Box>
      ))}
    </Box>
  );
}
