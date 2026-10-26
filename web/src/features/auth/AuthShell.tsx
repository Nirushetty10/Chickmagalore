import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import { HeroArt } from "@/components/ui/HeroArt";

/** Split layout: hills and a short pitch on the left, the form card on the right. */
export function AuthShell({ heading, accent, intro, points, title, subtitle, children }: { heading: string; accent?: string; intro: string; points: string[]; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <Box component="section" sx={{ position: "relative", overflow: "hidden", bgcolor: "#1F5A40", color: "#fff", minHeight: { md: 620 } }}>
      <HeroArt />
      <Box aria-hidden sx={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(8,38,26,.72) 0%, rgba(8,38,26,.4) 60%, rgba(8,38,26,.15) 100%)" }} />
      <Container maxWidth="lg" sx={{ position: "relative", py: { xs: 4, md: 8 }, display: "grid", gap: 5, gridTemplateColumns: { xs: "1fr", md: "1.1fr 1fr" }, alignItems: "center" }}>
        <Box sx={{ display: { xs: "none", md: "block" } }}>
          <Typography variant="h1" sx={{ fontSize: 52, lineHeight: 1.08 }}>{heading}{accent && <Box component="span" sx={{ display: "block", color: "secondary.main" }}>{accent}</Box>}</Typography>
          <Typography sx={{ mt: 2, fontSize: 18, maxWidth: 420, opacity: 0.95 }}>{intro}</Typography>
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 3, display: "grid", gap: 1.5 }}>
            {points.map((p) => <Box component="li" key={p} sx={{ display: "flex", gap: 1.5, alignItems: "center" }}><CheckCircleOutline sx={{ color: "secondary.main" }} aria-hidden />{p}</Box>)}
          </Box>
        </Box>
        <Paper sx={{ p: { xs: 3, sm: 4 }, borderRadius: 4, maxWidth: 520, width: "100%", justifySelf: { md: "end" }, color: "text.primary" }}>
          <Typography variant="h4" component="h1">{title}</Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>{subtitle}</Typography>
          {children}
        </Paper>
      </Container>
    </Box>
  );
}
