"use client";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Favorite from "@mui/icons-material/Favorite";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import { api } from "@/services/api";
import { useAuth } from "@/features/auth/useAuth";

export interface FavoriteItem { id: string; attraction: { slug: string } | null; listing: { slug: string } | null }
type Target = { attractionSlug: string } | { listingSlug: string };

export const isSaved = (items: FavoriteItem[] | undefined, t: Target) =>
  !!items?.some((i) => ("attractionSlug" in t ? i.attraction?.slug === t.attractionSlug : i.listing?.slug === t.listingSlug));

/** Save/unsave for signed-in users; visitors get a sign-in prompt instead of a dead button. */
export function FavoriteButton(target: Target & { redirectTo: string; variant?: "button" | "icon"; label?: string }) {
  const { redirectTo, variant = "button", label = "this item", ...t } = target;
  const { user } = useAuth();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["favorites"], enabled: !!user, queryFn: async () => (await api.get<{ items: FavoriteItem[] }>("/favorites")).data.items });
  const saved = isSaved(list.data, t);
  const toggle = useMutation({
    mutationFn: async () => (saved ? api.delete("/favorites", { data: t }) : api.put("/favorites", t)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["favorites"] }),
  });
  const glass = { bgcolor: "rgba(255,255,255,0.92)", "&:hover": { bgcolor: "#fff" } } as const;
  if (variant === "icon") {
    if (!user) return <IconButton component={Link} href={`/login?next=${encodeURIComponent(redirectTo)}`} aria-label="Sign in to save" size="small" sx={glass}><FavoriteBorder fontSize="small" /></IconButton>;
    return <IconButton size="small" aria-label={saved ? `Remove ${label} from favorites` : `Save ${label}`} aria-pressed={saved} disabled={toggle.isPending || list.isPending} onClick={() => toggle.mutate()} sx={glass}>{saved ? <Favorite fontSize="small" color="error" /> : <FavoriteBorder fontSize="small" />}</IconButton>;
  }
  if (!user) return <Button component={Link} href={`/login?next=${encodeURIComponent(redirectTo)}`} size="small">Sign in to save</Button>;
  return <Button size="small" variant={saved ? "contained" : "outlined"} aria-pressed={saved} disabled={toggle.isPending || list.isPending} onClick={() => toggle.mutate()}>{saved ? "Saved" : "Save"}</Button>;
}
