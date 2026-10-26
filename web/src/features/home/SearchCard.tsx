"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import AutoAwesome from "@mui/icons-material/AutoAwesome";
import Search from "@mui/icons-material/Search";
import { INTERESTS } from "@/schemas/admin";
import { tagLabel } from "@/lib/categories";

type TabKey = "planner" | "places" | "stays" | "transport" | "guides";
const TABS: { key: TabKey; label: string; href?: string; placeholder?: string }[] = [
  { key: "planner", label: "Trip Planner" },
  { key: "places", label: "Places", href: "/places", placeholder: "Search places, e.g. waterfall" },
  { key: "stays", label: "Stays", href: "/stays", placeholder: "Search stays by name or area" },
  { key: "transport", label: "Transport", href: "/transport", placeholder: "Search taxis, rentals, transfers" },
  { key: "guides", label: "Guides", href: "/guides", placeholder: "Search travel guides" },
];

/** Home-page search. The planner tab hands off to /plan-your-trip, which builds the itinerary there. */
export function SearchCard() {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("planner");
  const [days, setDays] = useState("3");
  const [adults, setAdults] = useState("2");
  const [interests, setInterests] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const current = TABS.find((t) => t.key === tab)!;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === "planner") {
      const params = new URLSearchParams({ days, adults, autostart: "1", ...(interests.length ? { interests: interests.join(",") } : {}) });
      router.push(`/plan-your-trip?${params}`);
    } else {
      router.push(q.trim() ? `${current.href}?q=${encodeURIComponent(q.trim())}` : current.href!);
    }
  };

  return (
    <Box component="form" onSubmit={submit} role="search" aria-label="Search and plan" sx={{ bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 10px 40px rgba(20,40,30,0.18)", p: { xs: 2, md: 3 } }}>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons={false} aria-label="Search type" sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}>
        {TABS.map((t) => <Tab key={t.key} value={t.key} label={t.label} />)}
      </Tabs>
      {tab === "planner" ? (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1.4fr auto" }, alignItems: "start" }}>
          <TextField select label="Trip duration" value={days} onChange={(e) => setDays(e.target.value)}>
            {Array.from({ length: 14 }, (_, i) => <MenuItem key={i} value={String(i + 1)}>{i + 1} {i === 0 ? "Day" : "Days"}</MenuItem>)}
          </TextField>
          <TextField select label="Travelers" value={adults} onChange={(e) => setAdults(e.target.value)}>
            {Array.from({ length: 10 }, (_, i) => <MenuItem key={i} value={String(i + 1)}>{i + 1} {i === 0 ? "Adult" : "Adults"}</MenuItem>)}
          </TextField>
          <TextField select label="Interests" value={interests} slotProps={{ select: { multiple: true, displayEmpty: true, renderValue: (v) => ((v as string[]).length ? (v as string[]).map(tagLabel).join(", ") : "Any interest") }, inputLabel: { shrink: true } }} onChange={(e) => setInterests(typeof e.target.value === "string" ? e.target.value.split(",") : e.target.value)}>
            {INTERESTS.map((i) => <MenuItem key={i} value={i}>{tagLabel(i)}</MenuItem>)}
          </TextField>
          <Box>
            <Button type="submit" variant="contained" size="large" startIcon={<AutoAwesome />} endIcon={<ArrowForward />} sx={{ height: 56, whiteSpace: "nowrap" }}>Generate Itinerary</Button>
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ gridColumn: "1 / -1" }}>
            Rule-based itinerary built from the places and providers published here. Free, no account needed, nothing is booked.
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr auto" } }}>
          <TextField label={current.label} placeholder={current.placeholder} value={q} onChange={(e) => setQ(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <Button type="submit" variant="contained" size="large" startIcon={<Search />} sx={{ height: 56 }}>Search</Button>
        </Box>
      )}
    </Box>
  );
}
