"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Button from "@mui/material/Button";
import Add from "@mui/icons-material/Add";
import Check from "@mui/icons-material/Check";
import { togglePicked, usePicked, type Picked } from "./selection";

export function AddToPlanButton({ place }: { place: Picked }) {
  const added = usePicked().some((p) => p.id === place.id);
  return (
    <Button size="small" variant={added ? "contained" : "outlined"} startIcon={added ? <Check /> : <Add />} aria-pressed={added}
      aria-label={added ? `Remove ${place.name} from plan` : `Add ${place.name} to plan`} onClick={() => togglePicked(place)}>
      {added ? "Added" : "Add to plan"}
    </Button>
  );
}

/** Floating count. Hidden when nothing is added, and on the planner itself. */
export function PlanBar() {
  const count = usePicked().length;
  const pathname = usePathname();
  if (!count || pathname?.startsWith("/plan-your-trip")) return null;
  return (
    <Button component={Link} href="/plan-your-trip" variant="contained" sx={{ position: "fixed", right: 16, bottom: "calc(16px + env(safe-area-inset-bottom, 0px))", zIndex: 1200, borderRadius: 99, px: 3, py: 1.25, boxShadow: 6 }}>
      {count} {count === 1 ? "place" : "places"}: View my plan
    </Button>
  );
}
