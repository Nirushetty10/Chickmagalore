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
import Route from "@mui/icons-material/Route";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import Hotel from "@mui/icons-material/Hotel";
import DirectionsCar from "@mui/icons-material/DirectionsCar";
import Group from "@mui/icons-material/GroupOutlined";
import { START_POINTS } from "@/lib/start-points";

type TabKey = "planner" | "places" | "stays" | "transport" | "guides";
const ICONS = { planner: <Route />, places: <PlaceOutlined />, stays: <Hotel />, transport: <DirectionsCar />, guides: <Group /> };
const TABS: { key: TabKey; label: string; href?: string; placeholder?: string }[] = [
  { key: "planner", label: "Trip Planner" },
  { key: "places", label: "Places", href: "/places", placeholder: "Search places, e.g. waterfall" },
  { key: "stays", label: "Stays", href: "/stays", placeholder: "Search stays by name or area" },
  { key: "transport", label: "Transport", href: "/transport", placeholder: "Search taxis, rentals, transfers" },
];

const WHO: Record<string, { adults: string; children: string }> = {
  Solo: { adults: "1", children: "0" }, Couple: { adults: "2", children: "0" }, Family: { adults: "2", children: "2" }, Friends: { adults: "4", children: "0" },
};

/** Home-page search. The planner tab hands off to /plan-your-trip, which builds the itinerary there. */
export function SearchCard() {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("planner");
  const [from, setFrom] = useState("");
  const [date, setDate] = useState("");
  const [who, setWho] = useState("Couple");
  const [q, setQ] = useState("");
  const current = TABS.find((t) => t.key === tab)!;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === "planner") {
      const start = START_POINTS.find((c) => c.name === from);
      const params = new URLSearchParams({ days: "2", ...WHO[who], ...(start && { from: start.name }), ...(date && { date }), autostart: "1" });
      router.push(`/plan-your-trip?${params}`);
    } else {
      router.push(q.trim() ? `${current.href}?q=${encodeURIComponent(q.trim())}` : current.href!);
    }
  };

  return (
    <Box component="form" onSubmit={submit} role="search" aria-label="Search and plan" sx={{ maxWidth: 932, mx: "auto", bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 10px 40px rgba(20,40,30,0.18)", px: 2, py: 1 }}>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons={false} aria-label="Search type" sx={{ mb: 1, minHeight: 40, borderBottom: 1, borderColor: "divider" }}>
        {TABS.map((t) => <Tab key={t.key} value={t.key} label={t.label} icon={ICONS[t.key]} iconPosition="start" sx={{ minHeight: 40, py: 0 }} />)}
      </Tabs>
      {tab === "planner" ? (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr 240px" }, alignItems: "start", pt: 1.5 }}>
          <TextField select size="small" label="From" value={from} onChange={(e) => setFrom(e.target.value)}>
            <MenuItem value="">Not chosen</MenuItem>
            {START_POINTS.map((c) => <MenuItem key={c.name} value={c.name}>{c.name}</MenuItem>)}
          </TextField>
          <TextField type="date" size="small" label="When" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField select size="small" label="Who" value={who} onChange={(e) => setWho(e.target.value)}>
            {Object.keys(WHO).map((w) => <MenuItem key={w} value={w}>{w}</MenuItem>)}
          </TextField>
          <Box>
            <Button type="submit" variant="contained" size="large" startIcon={<AutoAwesome />} endIcon={<ArrowForward />} sx={{ height: 40, borderRadius: 99, width: "100%", whiteSpace: "nowrap" }}>Show my weekend</Button>
            <Typography variant="caption" color="text.secondary" display="block" textAlign="center" sx={{ fontSize: 11 }}>Rule-based itinerary, 2 days to start</Typography>
          </Box>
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
