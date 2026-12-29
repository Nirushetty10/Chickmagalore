"use client";
import { DistrictPicker } from "./DistrictPicker";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Toolbar from "@mui/material/Toolbar";
import ArrowForward from "@mui/icons-material/ArrowForward";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import MenuIcon from "@mui/icons-material/Menu";
import PersonIcon from "@mui/icons-material/Person";
import SearchIcon from "@mui/icons-material/Search";
import { Logo } from "@/components/brand/Logo";
import { useAuth } from "@/features/auth/useAuth";
import { ProviderRedirect } from "./ProviderRedirect";
import { NAV_ITEMS, isActive } from "./nav";

const ACCOUNT_LINKS = [
  { label: "Saved trips", href: "/my-trips" },
  { label: "Favorites", href: "/my-favorites" },
  { label: "My enquiries", href: "/my-enquiries" },
  { label: "My profile", href: "/profile" },
];

export function Header() {
  const pathname = usePathname();
  const { user, isLoading, logout } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const extra = [
    ...(user?.roles.includes("PROVIDER") ? [{ label: "Provider dashboard", href: "/provider/listings" }] : []),
    ...(user?.roles.includes("ADMIN") ? [{ label: "Admin", href: "/admin/places" }] : []),
  ];
  // A business account gets only its dashboard: no traveller menu, search or favorites.
  const providerOnly = !!user?.roles.includes("PROVIDER") && !user.roles.includes("ADMIN");
  const menuLinks = !user ? [] : providerOnly ? [{ label: "Dashboard", href: "/provider/listings" }] : [...ACCOUNT_LINKS, ...extra];

  return (
    <AppBar position="sticky" color="inherit" elevation={0} sx={{ bgcolor: "rgba(251,248,241,0.92)", backdropFilter: "blur(10px)", borderBottom: 1, borderColor: "divider" }}>
      <Toolbar sx={{ gap: 1.5, minHeight: { xs: 56, md: 56 }, px: { lg: "8.5%" } }}>
        <Logo />
        {!providerOnly && <DistrictPicker />}
        {providerOnly && <ProviderRedirect verifiedAt={user?.emailVerifiedAt} />}
        {providerOnly ? <Box sx={{ flex: 1 }} /> : (
        <Box component="nav" aria-label="Primary" sx={{ display: { xs: "none", lg: "flex" }, gap: 0.5, mx: "auto" }}>
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Button key={item.href} component={Link} href={item.href} color="inherit" size="small" aria-current={active ? "page" : undefined}
                sx={{ fontWeight: active ? 700 : 500, color: active ? "primary.main" : "text.primary", borderRadius: 0, borderBottom: 2, borderColor: active ? "primary.main" : "transparent", px: 1.25 }}>
                {item.label}
              </Button>
            );
          })}
        </Box>
        )}
        <Box sx={{ flex: 1, display: { lg: "none" } }} />
        {!providerOnly && (
          <>
        <IconButton component={Link} href="/explore" aria-label="Search" size="small"><SearchIcon /></IconButton>
        <IconButton component={Link} href={user ? "/my-favorites" : "/login?next=/my-favorites"} aria-label="Favorites" size="small"><FavoriteBorder /></IconButton>
          </>
        )}
        {isLoading ? null : (user ? (
          <>
            <IconButton aria-label="Account menu" aria-haspopup="menu" size="small" onClick={(e) => setAnchor(e.currentTarget)} sx={{ bgcolor: "primary.dark", color: "#fff", "&:hover": { bgcolor: "primary.main" } }}><PersonIcon fontSize="small" /></IconButton>
            <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
              {menuLinks.map((l) => <MenuItem key={l.href} component={Link} href={l.href} onClick={() => setAnchor(null)}>{l.label}</MenuItem>)}
              <Divider />
              <MenuItem disabled={logout.isPending} onClick={() => { setAnchor(null); logout.mutate(); }}>Sign out</MenuItem>
            </Menu>
          </>
        ) : (
          <IconButton component={Link} href="/login" aria-label="Sign in" size="small" sx={{ bgcolor: "primary.dark", color: "#fff", "&:hover": { bgcolor: "primary.main" } }}><PersonIcon fontSize="small" /></IconButton>
        ))}
        {!providerOnly && (
          <>
        <Button component={Link} href="/plan-your-trip" variant="contained" size="small" endIcon={<ArrowForward />} sx={{ display: { xs: "none", sm: "inline-flex" }, ml: 0.5 }}>Plan Your Trip</Button>
        <IconButton aria-label="Open menu" edge="end" onClick={() => setDrawer(true)} sx={{ display: { lg: "none" } }}><MenuIcon /></IconButton>
          </>
        )}
      </Toolbar>
      <Drawer anchor="right" open={drawer} onClose={() => setDrawer(false)}>
        <List sx={{ width: 270 }} component="nav" aria-label="Main navigation">
          {[...NAV_ITEMS, { label: "Plan Your Trip", href: "/plan-your-trip" }].map((i, idx) => (
            <ListItemButton key={`${i.href}-${idx}`} component={Link} href={i.href} onClick={() => setDrawer(false)}><ListItemText primary={i.label} /></ListItemButton>
          ))}
          <Divider sx={{ my: 1 }} />
          {[...menuLinks, { label: "List your business", href: "/list-your-business" }].map((i) => (
            <ListItemButton key={i.href} component={Link} href={i.href} onClick={() => setDrawer(false)}><ListItemText primary={i.label} /></ListItemButton>
          ))}
          {!user && <ListItemButton component={Link} href="/login" onClick={() => setDrawer(false)}><ListItemText primary="Sign in" /></ListItemButton>}
          {user && <ListItemButton disabled={logout.isPending} onClick={() => { setDrawer(false); logout.mutate(); }}><ListItemText primary="Sign out" /></ListItemButton>}
        </List>
      </Drawer>
    </AppBar>
  );
}
