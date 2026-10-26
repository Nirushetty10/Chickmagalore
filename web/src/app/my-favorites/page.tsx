import type { Metadata } from "next";
import { MyFavorites } from "@/features/favorites/MyFavorites";

export const metadata: Metadata = { title: "Saved", robots: { index: false, follow: false } };

export default function MyFavoritesPage() {
  return <MyFavorites />;
}
