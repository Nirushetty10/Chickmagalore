import type { Metadata } from "next";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { Crumbs } from "@/components/ui/Crumbs";
import { PageHero } from "@/components/ui/PageHero";
import { PromoCard } from "@/components/ui/SidePanels";
import { fetchContent, type Guide } from "@/lib/content-api";
import { SITE_URL, metaDescription, safeJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const g = await fetchContent<Guide>(`/guides/${encodeURIComponent(slug)}`);
  return {
    title: g.seoTitle ?? g.title,
    description: g.seoDescription ?? metaDescription(g.summary),
    alternates: { canonical: `/guides/${g.slug}` },
    openGraph: { type: "article", title: g.seoTitle ?? g.title, publishedTime: g.publishedAt ?? undefined, modifiedTime: g.updatedAt, images: g.heroImageUrl ? [g.heroImageUrl] : undefined },
  };
}

/** NEEDS_CONFIRMATION: body is rendered as plain paragraphs (safe by default). Add a sanitised markdown renderer? */
export default async function GuidePage({ params }: Props) {
  const { slug } = await params;
  const g = await fetchContent<Guide>(`/guides/${encodeURIComponent(slug)}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.title,
    author: { "@type": "Person", name: g.author.name },
    datePublished: g.publishedAt,
    dateModified: g.updatedAt,
    mainEntityOfPage: `${SITE_URL}/guides/${g.slug}`,
  };
  const paragraphs = (g.body ?? "").split(/\n{2,}/).filter(Boolean);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <PageHero size="md" image={g.heroImageUrl} top={<Crumbs light items={[{ label: "Home", href: "/" }, { label: "Guides", href: "/guides" }, { label: g.title }]} />} title={g.title} subtitle={`By ${g.author.name} · Updated ${new Date(g.updatedAt).toLocaleDateString("en-IN")}`} />
      <Container maxWidth="md" sx={{ py: 5 }}>
        {paragraphs.map((p, i) => <Typography key={i} paragraph sx={{ whiteSpace: "pre-line", fontSize: 18, lineHeight: 1.75 }}>{p}</Typography>)}
        <Box sx={{ mt: 5 }}><PromoCard text="Build your own suggested itinerary with places, stays and experiences." /></Box>
      </Container>
    </>
  );
}
