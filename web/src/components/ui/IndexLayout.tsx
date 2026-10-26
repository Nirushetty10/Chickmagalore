import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import { PageHero } from "./PageHero";

interface Props {
  hero: React.ComponentProps<typeof PageHero>;
  /** Overlapping search card. */
  search?: React.ReactNode;
  /** Chip row or similar under the search card. */
  filters?: React.ReactNode;
  heading?: React.ReactNode;
  children: React.ReactNode;
  sidebar?: React.ReactNode;
}

/** Hero + overlapping search + results grid + optional right column. Shared by all index pages. */
export function IndexLayout({ hero, search, filters, heading, children, sidebar }: Props) {
  return (
    <>
      <PageHero {...hero} overlap={!!search} />
      <Container maxWidth="lg" sx={{ mt: search ? { xs: -7, md: -8 } : 4, position: "relative", zIndex: 1 }}>
        {search}
        {filters && <Box sx={{ mt: 3 }}>{filters}</Box>}
        <Box sx={{ mt: 4, display: "grid", gap: 3, gridTemplateColumns: sidebar ? { xs: "1fr", md: "minmax(0,1fr) 320px" } : "1fr", alignItems: "start" }}>
          <Box>
            {heading}
            {children}
          </Box>
          {sidebar && <Box sx={{ display: "grid", gap: 3 }}>{sidebar}</Box>}
        </Box>
      </Container>
    </>
  );
}

export function CardGrid({ children, cols = 2 }: { children: React.ReactNode; cols?: 2 | 3 }) {
  return <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", ...(cols === 3 ? { lg: "repeat(3, 1fr)" } : {}) } }}>{children}</Box>;
}
