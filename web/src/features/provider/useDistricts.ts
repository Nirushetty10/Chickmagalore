"use client";
import { useEffect, useState } from "react";
import { api } from "@/services/api";

export interface District { id: string; slug: string; name: string }

/** Districts for a form dropdown. `scope` picks the signed-in area's endpoint. */
export function useDistricts(scope: "provider" | "admin") {
  const [districts, setDistricts] = useState<District[]>([]);
  useEffect(() => {
    let live = true;
    // On failure the list stays empty and the server files the listing under Chikmagalur.
    Promise.resolve(api.get<{ items: District[] }>(`/${scope}/destinations`)).then((r) => { if (live) setDistricts(r?.data.items ?? []); }, () => {});
    return () => { live = false; };
  }, [scope]);
  return districts;
}
