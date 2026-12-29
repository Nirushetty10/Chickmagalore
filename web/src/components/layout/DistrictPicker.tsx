"use client";
import { usePathname, useRouter } from "next/navigation";
import TextField from "@mui/material/TextField";
import { DISTRICTS, districtPath } from "@/lib/districts";

const SECTIONS = ["places", "stays", "transport"];

/** Switches district while staying on the same section. */
export function DistrictPicker() {
  const parts = (usePathname() ?? "/").split("/").filter(Boolean);
  const router = useRouter();
  const current = DISTRICTS.some((d) => d.slug === parts[0]) ? parts[0]! : "";
  const section = parts[current ? 1 : 0] ?? "";
  return (
    <TextField select size="small" value={current} onChange={(e) => router.push(districtPath(e.target.value, SECTIONS.includes(section) ? section : ""))}
      slotProps={{ select: { native: true }, htmlInput: { "aria-label": "District" } }} sx={{ minWidth: 140, "& .MuiOutlinedInput-root": { borderRadius: 99, fontSize: 13 } }}>
      <option value="">All Karnataka</option>
      {DISTRICTS.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
    </TextField>
  );
}
