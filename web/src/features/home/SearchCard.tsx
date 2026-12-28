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
import { INTERESTS } from "@/schemas/admin";
import { tagLabel } from "@/lib/categories";

type TabKey = "planner" | "places" | "stays" | "transport" | "guides";
const ICONS = { planner: <Route />, places: <PlaceOutlined />, stays: <Hotel />, transport: <DirectionsCar />, guides: <Group /> };
const TABS: { key: TabKey; label: string; href?: string; placeholder?: string }[] = [
  { key: "planner", label: "Trip Planner" },
  { key: "places", label: "Places", href: "/places", placeholder: "Search places, e.g. waterfall" },
  { key: "stays", label: "Stays", href: "/stays", placeholder: "Search stays by name or area" },
  { key: "transport", label: "Transport", href: "/transport", placeholder: "Search taxis, rentals, transfers" },
  { key: "guides", label: "Guides", href: "/guides", placeholder: "Search travel guides" },
];

/** Small caption above a field, as in the design. */
function Labelled({ text, children }: { text: string; children: React.ReactNode }) {
  return <Box><Typography variant="caption" color="text.secondary" display="block" aria-hidden>{text}</Typography>{children}</Box>;
}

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
    <Box component="form" onSubmit={submit} role="search" aria-label="Search and plan" sx={{ maxWidth: 932, mx: "auto", bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 10px 40px rgba(20,40,30,0.18)", px: 2, py: 1 }}>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons={false} aria-label="Search type" sx={{ mb: 1, minHeight: 40, borderBottom: 1, borderColor: "divider" }}>
        {TABS.map((t) => <Tab key={t.key} value={t.key} label={t.label} icon={ICONS[t.key]} iconPosition="start" sx={{ minHeight: 40, py: 0 }} />)}
      </Tabs>
      {tab === "planner" ? (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1.4fr 240px" }, alignItems: "start", pt: 0.75 }}>
          <Labelled text="Trip duration"><TextField select size="small" fullWidth hiddenLabel slotProps={{ select: { SelectDisplayProps: { "aria-label": "Trip duration" } } }} value={days} onChange={(e) => setDays(e.target.value)}>
            {Array.from({ length: 14 }, (_, i) => <MenuItem key={i} value={String(i + 1)}>{i + 1} {i === 0 ? "Day" : "Days"}</MenuItem>)}
          </TextField></Labelled>
          <Labelled text="Travelers"><TextField select size="small" fullWidth hiddenLabel slotProps={{ select: { SelectDisplayProps: { "aria-label": "Travelers" } } }} value={adults} onChange={(e) => setAdults(e.target.value)}>
            {Array.from({ length: 10 }, (_, i) => <MenuItem key={i} value={String(i + 1)}>{i + 1} {i === 0 ? "Adult" : "Adults"}</MenuItem>)}
          </TextField></Labelled>
          <Labelled text="Interests"><TextField select size="small" fullWidth hiddenLabel value={interests} slotProps={{ select: { SelectDisplayProps: { "aria-label": "Interests" }, multiple: true, displayEmpty: true, renderValue: (v) => ((v as string[]).length ? (v as string[]).map(tagLabel).join(", ") : "Any interest") } }} onChange={(e) => setInterests(typeof e.target.value === "string" ? e.target.value.split(",") : e.target.value)}>
            {INTERESTS.map((i) => <MenuItem key={i} value={i}>{tagLabel(i)}</MenuItem>)}
          </TextField></Labelled>
          <Box sx={{ pt: { md: 2.25 } }}>
            <Button type="submit" variant="contained" size="large" startIcon={<AutoAwesome />} endIcon={<ArrowForward />} sx={{ height: 40, borderRadius: 99, width: "100%", whiteSpace: "nowrap" }}>Generate Itinerary</Button>
            <Typography variant="caption" color="text.secondary" display="block" textAlign="center" sx={{ fontSize: 11 }}>Rule-based itinerary, local data</Typography>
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
