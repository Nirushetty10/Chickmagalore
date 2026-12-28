/** Primary navigation, in the order shown in the design. */
export const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Places", href: "/places" },
  { label: "Stays", href: "/stays" },
  { label: "Transport", href: "/transport" },
  { label: "Guides", href: "/guides" },
  { label: "Travel Planner", href: "/plan-your-trip" },
  { label: "Experiences", href: "/activities" },
] as const;

export const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
