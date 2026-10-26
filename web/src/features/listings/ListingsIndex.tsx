import Link from "next/link";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import DirectionsCar from "@mui/icons-material/DirectionsCar";
import Hiking from "@mui/icons-material/Hiking";
import Hotel from "@mui/icons-material/Hotel";
import Park from "@mui/icons-material/Park";
import Verified from "@mui/icons-material/Verified";
import { EmptyState } from "@/components/EmptyState";
import { ListingCard } from "@/components/ListingCard";
import { GetSearchBar } from "@/components/ui/GetSearchBar";
import { CardGrid, IndexLayout } from "@/components/ui/IndexLayout";
import { HeroPoints, PromoCard, WhyCard } from "@/components/ui/SidePanels";
import { fetchContent, type Listing, type Paginated } from "@/lib/content-api";

export type ListingCategory = "stays" | "transport" | "activities";

const CONFIG = {
  stays: {
    basePath: "/stays", noun: "stays", eyebrow: "Stays", title: "Stay in", accent: "Chikmagalur",
    subtitle: "Cozy homestays, scenic resorts and unique stays amidst coffee estates and misty hills.",
    points: [{ icon: <Park />, title: "Nature stays", text: "Amidst green hills" }, { icon: <Hotel />, title: "Homestays to resorts", text: "Choose your style" }, { icon: <Verified />, title: "Reviewed listings", text: "Verified is a separate check" }],
    why: [{ title: "Reviewed before they go live", text: "Every listing is checked by our team." }, { title: "Verified badge is earned", text: "Registering never makes a business verified." }, { title: "Indicative prices", text: "Confirm the final price with the provider." }, { title: "Direct contact", text: "Enquire or WhatsApp. Nothing is booked here." }],
    promo: "Combine stays, places and experiences for the perfect Chikmagalur itinerary.",
  },
  transport: {
    basePath: "/transport", noun: "vehicles and services", eyebrow: "Explore freely", title: "Transport in", accent: "Chikmagalur",
    subtitle: "Taxis, tempo travellers, self-drive vehicles and local transport for a comfortable journey.",
    points: [{ icon: <DirectionsCar />, title: "Cabs to tempo travellers", text: "For any group size" }, { icon: <Verified />, title: "Reviewed listings", text: "Verified is a separate check" }],
    why: [{ title: "Reviewed before they go live", text: "Every listing is checked by our team." }, { title: "Indicative pricing", text: "Per day, per trip or per km. Confirm with the provider." }, { title: "Direct contact", text: "Enquire or WhatsApp the operator." }],
    promo: "Combine transport with stays, places and experiences for the perfect itinerary.",
  },
  activities: {
    basePath: "/activities", noun: "experiences and guides", eyebrow: "Unique experiences", title: "Authentic Experiences in", accent: "Chikmagalur",
    subtitle: "From coffee plantation tours to treks, discover experiences run by local operators and guides.",
    points: [{ icon: <Hiking />, title: "Treks and walks", text: "With local guides" }, { icon: <Park />, title: "Plantation and nature", text: "Coffee, wildlife, culture" }, { icon: <Verified />, title: "Reviewed listings", text: "Verified is a separate check" }],
    why: [{ title: "Reviewed before they go live", text: "Every listing is checked by our team." }, { title: "Check requirements", text: "Permits and weather can affect activities; ask the provider." }, { title: "Direct contact", text: "Enquire or WhatsApp the operator." }],
    promo: "Combine experiences with stays, transport and places for the perfect itinerary.",
  },
} as const;

interface Props {
  category: ListingCategory;
  searchParams: { page?: string; q?: string; sort?: string; verified?: string };
}

/** Server-rendered, URL-driven search: filters survive reloads and sharing. */
export async function ListingsIndex({ category, searchParams }: Props) {
  const c = CONFIG[category];
  const page = Math.max(1, Number.parseInt(searchParams.page ?? "1", 10) || 1);
  const q = (searchParams.q ?? "").slice(0, 100);
  const sort = ["newest", "name", "price_asc"].includes(searchParams.sort ?? "") ? (searchParams.sort as string) : "newest";
  const verified = searchParams.verified === "true";
  const qs = new URLSearchParams({ category, page: String(page), sort, ...(q ? { q } : {}), ...(verified ? { verified: "true" } : {}) });
  const data = await fetchContent<Paginated<Listing>>(`/listings?${qs}`);
  const href = (p: number) => `${c.basePath}?${new URLSearchParams({ sort, page: String(p), ...(q ? { q } : {}), ...(verified ? { verified: "true" } : {}) })}`;

  return (
    <IndexLayout
      hero={{ eyebrow: c.eyebrow, title: c.title, accent: c.accent, subtitle: c.subtitle, size: "md", children: <HeroPoints items={[...c.points]} /> }}
      search={<GetSearchBar action={c.basePath} q={q} label={`Search ${c.noun}`} placeholder="Name or area" verified={verified} sort={{ value: sort, options: [["newest", "Newest"], ["name", "Name"], ["price_asc", "Price: low to high (where stated)"]] }} />}
      heading={<Typography color="text.secondary" sx={{ mb: 2 }} aria-live="polite">{data.total} {data.total === 1 ? "result" : "results"}{q ? ` for “${q}”` : ""}</Typography>}
      sidebar={<><WhyCard title="Why book with us?" items={[...c.why]} /><PromoCard text={c.promo} /></>}
    >
      {data.items.length === 0 ? (
        <EmptyState title={q || verified ? "No matches" : "No listings yet"} hint={q || verified ? "Try a different name or area, or clear the filters." : "Listings appear here once providers are approved."} />
      ) : (
        <CardGrid>{data.items.map((l) => <ListingCard key={l.slug} listing={l} />)}</CardGrid>
      )}
      {data.totalPages > 1 && (
        <Stack direction="row" spacing={2} justifyContent="center" alignItems="center" sx={{ mt: 4 }} component="nav" aria-label="Pagination">
          <Button component={Link} href={href(page - 1)} disabled={page <= 1}>Previous</Button>
          <Typography variant="body2">Page {data.page} of {data.totalPages}</Typography>
          <Button component={Link} href={href(page + 1)} disabled={page >= data.totalPages}>Next</Button>
        </Stack>
      )}
    </IndexLayout>
  );
}
