"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";

export type EmailMode = "none" | "console" | "live";

/** What this deployment can really do with email, straight from the API. */
export function useEmailMode(): EmailMode | undefined {
  return useQuery({ queryKey: ["features"], staleTime: Infinity, retry: false, queryFn: async () => (await api.get<{ emailDelivery: EmailMode }>("/features")).data.emailDelivery }).data;
}

/** A warning to show next to anything that depends on email; undefined when email really is delivered. */
export function deliveryNote(mode: EmailMode | undefined): string | undefined {
  if (mode === "none") return "Email delivery isn't set up on this site yet, so no message can be sent. Please contact the site owner.";
  if (mode === "console") return "Development mode: the message is printed in the server console, not emailed.";
  return undefined;
}
