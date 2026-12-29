import { readFileSync } from "node:fs";
/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Guides and Experiences are switched off for now. Delete these redirects and restore the menu links to bring them back.
  // /kodagu/stays shows /stays filtered to Kodagu.
  rewrites: async () => {
    const slugs = JSON.parse(readFileSync(new URL("./src/lib/districts.json", import.meta.url), "utf8")).map((d) => d.slug).join("|");
    return [
      { source: `/:district(${slugs})`, destination: "/?district=:district" },
      { source: `/:district(${slugs})/:section(places|stays|transport)`, destination: "/:section?district=:district" },
    ];
  },
  redirects: async () => ["/guides", "/activities"].flatMap((p) => [p, `${p}/:path*`]).map((source) => ({ source, destination: "/", permanent: false })),
};
export default nextConfig;
