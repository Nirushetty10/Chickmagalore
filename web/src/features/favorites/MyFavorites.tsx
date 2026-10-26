"use client";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import DirectionsCar from "@mui/icons-material/DirectionsCar";
import Hiking from "@mui/icons-material/Hiking";
import Hotel from "@mui/icons-material/Hotel";
import Landscape from "@mui/icons-material/Landscape";
import Schedule from "@mui/icons-material/Schedule";
import { EmptyState } from "@/components/EmptyState";
import { MediaCard } from "@/components/ui/MediaCard";
import { PromoCard } from "@/components/ui/SidePanels";
import { AccountLayout } from "@/features/account/AccountLayout";
import { formatVisit } from "@/lib/format";
import { priceParts } from "@/lib/price";
import { api, toApiError } from "@/services/api";
import { FavoriteButton } from "./FavoriteButton";
import { GROUP_LABEL, arrangeFavorites, groupOf, type FavGroup, type FavRow } from "./groupFavorites";

const ICON: Record<FavGroup, React.ReactNode> = { places: <Landscape />, stays: <Hotel />, transport: <DirectionsCar />, experiences: <Hiking /> };

export function MyFavorites() {
  return <AccountLayout title="My Favorites" subtitle="All your saved places, stays, transport and experiences in one place."><List /></AccountLayout>;
}

function List() {
  const [group, setGroup] = useState<FavGroup | "all">("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"recent" | "name">("recent");
  const q = useQuery({ queryKey: ["favorites"], queryFn: async () => (await api.get<{ items: FavRow[] }>("/favorites")).data.items });
  const rows = useMemo(() => q.data ?? [], [q.data]);
  const totals = useMemo(() => { const t: Record<string, number> = { all: rows.length, places: 0, stays: 0, transport: 0, experiences: 0 }; rows.forEach((r) => { t[groupOf(r)]++; }); return t; }, [rows]);
  const groups = useMemo(() => arrangeFavorites(rows, { search, group, sort }), [rows, search, group, sort]);
  const visible = (Object.keys(groups) as FavGroup[]).filter((g) => groups[g].length > 0);

  return (
    <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1fr) 300px" }, alignItems: "start" }}>
      <Stack spacing={3}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} justifyContent="space-between">
          <Stack direction="row" gap={1} flexWrap="wrap" role="group" aria-label="Filter favorites">
            {(["all", "places", "stays", "transport", "experiences"] as const).map((g) => (
              <Chip key={g} clickable label={`${g === "all" ? "All" : GROUP_LABEL[g]} (${totals[g]})`} color={group === g ? "primary" : "default"} aria-pressed={group === g} onClick={() => setGroup(g)} />
            ))}
          </Stack>
          <Stack direction="row" spacing={1.5}>
            <TextField size="small" label="Search favorites" value={search} onChange={(e) => setSearch(e.target.value)} />
            <TextField select size="small" label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as "recent" | "name")} sx={{ minWidth: 150 }}>
              <MenuItem value="recent">Recently added</MenuItem>
              <MenuItem value="name">Name</MenuItem>
            </TextField>
          </Stack>
        </Stack>
        {q.isPending && <Skeleton variant="rounded" height={200} />}
        {q.error && <Alert severity="error">{toApiError(q.error).message}</Alert>}
        {q.data && visible.length === 0 && <EmptyState title={rows.length === 0 ? "Nothing saved yet" : "No favorites match"} hint={rows.length === 0 ? "Use the heart on a place or listing to save it here." : "Try another filter or search."} />}
        {visible.map((g) => (
          <Box key={g} component="section" aria-label={GROUP_LABEL[g]}>
            <Typography variant="h5" component="h2" sx={{ mb: 1.5 }}>Saved {GROUP_LABEL[g]} ({groups[g].length})</Typography>
            <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", xl: "repeat(3, 1fr)" } }}>
              {groups[g].map((r) => r.attraction ? (
                <MediaCard key={r.id} href={`/places/${r.attraction.slug}`} title={r.attraction.name} imageUrl={r.attraction.imageUrl} imageAlt={r.attraction.imageAlt} fallbackIcon={ICON[g]} location={r.attraction.area} imageHeight={130}
                  chips={r.attraction.visitMinutes ? [{ icon: <Schedule />, label: formatVisit(r.attraction.visitMinutes) }] : []}
                  favorite={<FavoriteButton variant="icon" attractionSlug={r.attraction.slug} label={r.attraction.name} redirectTo="/my-favorites" />} />
              ) : r.listing ? (
                <MediaCard key={r.id} href={`/listings/${r.listing.slug}`} title={r.listing.name} imageUrl={r.listing.imageUrl} imageAlt={r.listing.imageAlt} fallbackIcon={ICON[g]} location={r.listing.area} badge={r.listing.subtype ?? undefined} imageHeight={130}
                  price={priceParts(r.listing.priceFrom, r.listing.priceBasis, r.listing.currency)?.amount} priceNote={priceParts(r.listing.priceFrom, r.listing.priceBasis)?.basis}
                  favorite={<FavoriteButton variant="icon" listingSlug={r.listing.slug} label={r.listing.name} redirectTo="/my-favorites" />} />
              ) : null)}
            </Box>
          </Box>
        ))}
      </Stack>
      <PromoCard title="Plan a Trip with Your Favorites" text="Use the trip planner to combine places, stays and experiences into one itinerary." />
    </Box>
  );
}
