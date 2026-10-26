import Link from "next/link";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Typography from "@mui/material/Typography";

export function Crumbs({ items, light = false }: { items: { label: string; href?: string }[]; light?: boolean }) {
  const color = light ? "rgba(255,255,255,.85)" : "text.secondary";
  return (
    <Breadcrumbs aria-label="Breadcrumb" sx={{ color, "& .MuiBreadcrumbs-separator": { color } }}>
      {items.map((i) => i.href ? <Link key={i.label} href={i.href} style={{ color: "inherit", textDecoration: "none" }}>{i.label}</Link> : <Typography key={i.label} sx={{ color: light ? "#fff" : "text.primary", fontSize: "inherit" }}>{i.label}</Typography>)}
    </Breadcrumbs>
  );
}
