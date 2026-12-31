import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import type { ReadyPlan } from "@/features/planner/ready";

const STEPS = [
  ["Pick places", "Add the ones you like, or start from three quick questions."],
  ["Check your plan", "See times and distances each day, and change the order."],
  ["Save and share", "Sign in only when you want to keep it or send it."],
];

export function HowItWorks() {
  return (
    <Box component="section" aria-labelledby="how-heading" sx={{ my: 4 }}>
      <Typography id="how-heading" variant="h4" component="h2" sx={{ fontSize: 26, mb: 2 }}>How it works</Typography>
      <Box component="ol" sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" }, p: 0, m: 0, listStyle: "none" }}>
        {STEPS.map(([title, text], i) => (
          <Box component="li" key={title} sx={{ pt: 2, borderTop: "3px dashed", borderColor: "primary.main", position: "relative", "&::before": { content: '""', position: "absolute", top: -10, left: 0, width: 17, height: 17, borderRadius: "50%", bgcolor: "primary.main" } }}>
            <Typography variant="h6" component="h3">{title}</Typography>
            <Typography color="text.secondary">{text}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** Hidden until an admin has chosen at least one plan. */
export function WeekendPlans({ plans }: { plans: ReadyPlan[] }) {
  if (!plans.length) return null;
  return (
    <Box component="section" aria-labelledby="ready-heading" sx={{ my: 4 }}>
      <Typography id="ready-heading" variant="h4" component="h2" sx={{ fontSize: 26, mb: 2 }}>Ready-made weekend plans</Typography>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(3, 1fr)" } }}>
        {plans.map((p) => (
          <Box key={p.id} sx={{ p: 2.5, bgcolor: "background.paper", borderRadius: 4, display: "flex", flexDirection: "column", gap: 1 }}>
            <Typography variant="h6" component="h3">{p.title}</Typography>
            <Typography color="text.secondary" sx={{ flex: 1 }}>{p.itinerary.flatMap((d) => d.places.map((x) => x.name)).slice(0, 4).join(" · ")}</Typography>
            <Button component={Link} href={`/plan-your-trip?ready=${p.id}`} variant="outlined">See this plan</Button>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
