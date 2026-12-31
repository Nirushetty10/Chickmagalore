"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";

export type Status = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export const useAdminList = <T,>(resource: "places" | "guides" | "audit-logs" | "listings", page: number, status?: Status | "") =>
  useQuery({
    queryKey: ["admin", resource, page, status ?? ""],
    queryFn: async () => (await api.get<Page<T>>(`/admin/${resource}`, { params: { page, ...(status ? { status } : {}) } })).data,
  });

export const useAdminItem = <T,>(resource: "places" | "guides", id: string) =>
  useQuery({ queryKey: ["admin", resource, "item", id], enabled: !!id, queryFn: async () => (await api.get<T>(`/admin/${resource}/${id}`)).data });

export const useLookup = <T,>(path: "destinations" | "authors") =>
  useQuery({ queryKey: ["admin", path], queryFn: async () => (await api.get<{ items: T[] }>(`/admin/${path}`)).data.items });

/** Create (no id) or update (id) a place/guide, then refresh the admin caches. */
export function useSave(resource: "places" | "guides", id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: unknown) => (id ? api.patch(`/admin/${resource}/${id}`, payload) : api.post(`/admin/${resource}`, payload)).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}