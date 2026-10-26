"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import CalendarMonth from "@mui/icons-material/CalendarMonth";
import Groups from "@mui/icons-material/Groups";
import Hotel from "@mui/icons-material/Hotel";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import { EmptyState } from "@/components/EmptyState";
import { AccountLayout } from "@/features/account/AccountLayout";
import { api, toApiError } from "@/services/api";
import { StatusPill } from "./StatusPill";

interface Row {
  reference: string; status: string; createdAt: string; updatedAt: string; startDate: string | null; endDate: string | null; travelerCount: number;
  listing: { slug: string; name: string; area: string | null; imageUrl: string | null; imageAlt: string | null; category: { slug: string; name: string } };
}

export const dateRange = (start: string | null, end: string | null) => {
  const f = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return start ? (end && end !== start ? `${f(start)} – ${f(end)}` : f(start)) : null;
};

export function MyEnquiries() {
  return <AccountLayout title="My Enquiries" subtitle="Track your enquiries, quotes and replies in one place."><List /></AccountLayout>;
}

function List() {
  const [cat, setCat] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"updated" | "created">("updated");
  const q = useQuery({ queryKey: ["my-enquiries"], queryFn: async () => (await api.get<{ items: Row[] }>("/my/enquiries", { params: { pageSize: 50 } })).data.items });
  const rows = useMemo(() => q.data ?? [], [q.data]);
  const cats = useMemo(() => { const m = new Map<string, string>(); rows.forEach((r) => m.set(r.listing.category.slug, r.listing.category.name)); return [...m]; }, [rows]);
  const shown = rows
    .filter((r) => (cat === "all" || r.listing.category.slug === cat) && `${r.listing.name} ${r.reference}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => (sort === "updated" ? b.updatedAt.localeCompare(a.updatedAt) : b.createdAt.localeCompare(a.createdAt)));
  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} justifyContent="space-between">
        <Stack direction="row" gap={1} flexWrap="wrap" role="group" aria-label="Filter enquiries">
          <Chip clickable label={`All Enquiries (${rows.length})`} color={cat === "all" ? "primary" : "default"} aria-pressed={cat === "all"} onClick={() => setCat("all")} />
          {cats.map(([slug, name]) => <Chip key={slug} clickable label={`${name} (${rows.filter((r) => r.listing.category.slug === slug).length})`} color={cat === slug ? "primary" : "default"} aria-pressed={cat === slug} onClick={() => setCat(slug)} />)}
        </Stack>
        <Stack direction="row" spacing={1.5}>
          <TextField size="small" label="Search enquiries" value={search} onChange={(e) => setSearch(e.target.value)} />
          <TextField select size="small" label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as "updated" | "created")} sx={{ minWidth: 150 }}>
            <MenuItem value="updated">Last updated</MenuItem>
            <MenuItem value="created">Date sent</MenuItem>
          </TextField>
        </Stack>
      </Stack>
      {q.isPending && <Skeleton variant="rounded" height={160} />}
      {q.error && <Alert severity="error">{toApiError(q.error).message}</Alert>}
      {q.data && shown.length === 0 && <EmptyState title={rows.length === 0 ? "No enquiries yet" : "No enquiries match"} hint={rows.length === 0 ? "Enquiries you send while signed in appear here." : "Try another filter or search."} />}
      {shown.map((r) => {
        const dates = dateRange(r.startDate, r.endDate);
        return (
          <Box key={r.reference} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "150px 1fr" }, bgcolor: "background.paper", borderRadius: 4, overflow: "hidden", boxShadow: "0 2px 14px rgba(28,40,34,0.08)" }}>
            <Box sx={{ minHeight: 110, position: "relative", display: "grid", placeItems: "center", color: "rgba(255,255,255,.85)", background: r.listing.imageUrl ? undefined : "linear-gradient(135deg,#BFE3CB 0%,#7FB696 55%,#3F7C5C 100%)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {r.listing.imageUrl ? <img src={r.listing.imageUrl} alt={r.listing.imageAlt ?? ""} style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", inset: 0 }} /> : <Hotel sx={{ fontSize: 44 }} aria-hidden />}
              <Chip size="small" label={r.listing.category.name} sx={{ position: "absolute", top: 8, left: 8, bgcolor: "#fff", fontWeight: 600 }} />
            </Box>
            <Box sx={{ p: 2, display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
              <Box sx={{ minWidth: 220, flex: 1 }}>
                <Typography variant="h6" component="h3">{r.listing.name}</Typography>
                {r.listing.area && <Typography variant="body2" color="text.secondary" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}><PlaceOutlined sx={{ fontSize: 16 }} aria-hidden />{r.listing.area}</Typography>}
                <Stack direction="row" gap={2} flexWrap="wrap" sx={{ mt: 1, fontSize: 13, color: "text.secondary" }}>
                  {dates && <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}><CalendarMonth sx={{ fontSize: 16 }} aria-hidden />{dates}</Box>}
                  <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}><Groups sx={{ fontSize: 16 }} aria-hidden />{r.travelerCount} {r.travelerCount === 1 ? "traveler" : "travelers"}</Box>
                  <Box>{r.reference}</Box>
                </Stack>
              </Box>
              <Stack spacing={1} alignItems={{ xs: "flex-start", sm: "flex-end" }}>
                <StatusPill status={r.status} />
                <Typography variant="caption" color="text.secondary">Updated {new Date(r.updatedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</Typography>
                <Button component={Link} href={`/enquiries/${r.reference}`} variant="outlined" size="small" endIcon={<ArrowForward />}>View Details</Button>
              </Stack>
            </Box>
          </Box>
        );
      })}
    </Stack>
  );
}
