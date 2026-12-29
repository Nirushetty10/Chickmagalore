"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, toApiError } from "@/services/api";
import type { LoginValues, RegisterValues } from "@/schemas/auth";

export type Role = "TRAVELER" | "PROVIDER" | "ADMIN";
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  roles: Role[];
  /** Present on /auth/me. */
  phone?: string | null;
  createdAt?: string;
  emailVerifiedAt?: string | null;
}

const ME_KEY = ["auth", "me"] as const;

/** Current session state. `isLoading` is null (not false) once resolved, to work with `??`. */
export function useAuth() {
  const qc = useQueryClient();

  const me = useQuery({
    queryKey: ME_KEY,
    retry: false,
    queryFn: async () => {
      try {
        return (await api.get<{ user: AuthUser }>("/auth/me")).data.user;
      } catch (err) {
        if (toApiError(err).status === 401) return null;
        throw err;
      }
    },
  });

  const login = useMutation({
    mutationFn: async (values: LoginValues) => (await api.post<{ user: AuthUser }>("/auth/login", values)).data.user,
    onSuccess: (user) => {
      qc.setQueryData(ME_KEY, user);
      void qc.invalidateQueries({ queryKey: ME_KEY }); // login response lacks emailVerifiedAt
    },
  });

  const register = useMutation({
    mutationFn: async (values: RegisterValues) => (await api.post<{ user: AuthUser }>("/auth/register", values)).data.user,
    onSuccess: (user) => {
      qc.setQueryData(ME_KEY, user);
      void qc.invalidateQueries({ queryKey: ME_KEY }); // register response lacks emailVerifiedAt
    },
  });

  const logout = useMutation({
    mutationFn: async () => {
      await api.post("/auth/logout");
    },
    onSettled: () => {
      // Drop everything cached for the previous user.
      qc.clear();
      qc.setQueryData(ME_KEY, null);
    },
  });

  return { user: me.data ?? null, isLoading: me.isPending ? true : null, login, register, logout };
}
