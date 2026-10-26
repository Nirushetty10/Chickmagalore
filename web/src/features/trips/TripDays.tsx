import Link from "next/link";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import { formatIndicativePrice } from "@/lib/price";
import { KIND_LABEL, type TripDay, type TripStop } from "./tripTypes";

export const stopName = (s: TripStop) => s.attraction?.name ?? s.listing?.name ?? "Removed item";
export const stopHref = (s: TripStop) => (s.attraction ? `/places/${s.attraction.slug}` : s.listing ? `/listings/${s.listing.slug}` : null);

/** Read-only rendering shared by the shared-trip page. */
export function TripDays({ days }: { days: TripDay[] }) {
  return (
    <>
      {days.map((d) => (
        <Box key={d.id} component="section" aria-label={`Day ${d.dayNumber}`} sx={{ p: 2, mb: 2, border: 1, borderColor: "divider", borderRadius: 2 }}>
          <Typography variant="h6" component="h2">Day {d.dayNumber}</Typography>
          {d.stops.length === 0 && <Typography color="text.secondary">Nothing planned.</Typography>}
          {d.stops.map((s) => {
            const href = stopHref(s);
            const price = s.listing ? formatIndicativePrice(s.listing.priceFrom, s.listing.priceBasis, s.listing.currency) : null;
            return (
              <Box key={s.id} sx={{ py: 0.75, opacity: s.available ? 1 : 0.6 }}>
                <Chip size="small" label={KIND_LABEL[s.kind]} sx={{ mr: 1 }} />
                {href && s.available ? <Link href={href}>{stopName(s)}</Link> : <span>{stopName(s)}</span>}
                {!s.available && <Typography variant="caption" color="error" sx={{ ml: 1 }}>No longer available</Typography>}
                <Typography variant="body2" color="text.secondary">{[s.attraction?.area ?? s.listing?.area, price, s.note].filter(Boolean).join(" · ")}</Typography>
              </Box>
            );
          })}
        </Box>
      ))}
    </>
  );
}
