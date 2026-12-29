"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, toApiError } from "@/services/api";

export interface MyListing {
  id: string;
  slug: string;
  name: string;
  status: "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "NEEDS_CHANGES" | "SUSPENDED" | "ARCHIVED";
  pausedAt: string | null;
  verifiedAt: string | null;
  priceFrom?: string | null;
  roomsAvailable?: number | null;
  updatedAt: string;
  category: { slug: string; name: string };
}

export const useMyListings = () =>
  useQuery({ queryKey: ["provider", "listings"], queryFn: async () => (await api.get<{ items: MyListing[] }>("/provider/listings")).data.items });

/** 404 means "no business yet" and is returned as null so screens can prompt for one. */
export const useMyBusiness = () =>
  useQuery({
    queryKey: ["provider", "business"],
    retry: false,
    queryFn: async () => {
      try {
        return (await api.get<Record<string, string | null>>("/provider/business")).data;
      } catch (err) {
        if (toApiError(err).status === 404) return null;
        throw err;
      }
    },
  });

export const useCategories = () =>
  useQuery({ queryKey: ["categories"], staleTime: 10 * 60_000, queryFn: async () => (await api.get<{ items: { id: string; slug: string; name: string }[] }>("/categories")).data.items });

export function useListingAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "submit" | "archive" | "pause" | "resume" | "restore" }) => (await api.post(`/provider/listings/${id}/${action}`)).data,
    onSettled: () => qc.invalidateQueries({ queryKey: ["provider"] }),
  });
}

export function useSaveBusiness(exists: boolean) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: unknown) => (exists ? api.patch("/provider/business", payload) : api.post("/provider/business", payload)).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["provider"] }),
  });
}

export function useSaveListing(id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: unknown) => (id ? api.patch(`/provider/listings/${id}`, payload) : api.post("/provider/listings", payload)).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["provider"] }),
  });
}
