import type { Metadata } from "next";
import Link from "next/link";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";

export const metadata: Metadata = { title: "List your business", alternates: { canonical: "/list-your-business" } };

/** NEEDS_CONFIRMATION: copy and the free-launch terms are placeholder text for editorial review. */
export default function ListYourBusinessPage() {
  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Typography variant="h3" component="h1" gutterBottom>List your business</Typography>
      <Typography sx={{ mb: 2 }}>Homestays, resorts, taxis, rentals, guides and activity operators can create a free listing during our launch phase. Travelers contact you directly by phone or WhatsApp.</Typography>
      <Typography sx={{ mb: 3 }}>Every listing is reviewed before it appears publicly. Registering does not mark a business as verified.</Typography>
      <Button component={Link} href="/register" variant="contained" size="large">Create a provider account</Button>
    </Container>
  );
}
