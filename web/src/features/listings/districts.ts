import { tryFetchContent } from "@/lib/content-api";

export interface DistrictOption { slug: string; name: string }

export const fetchDistricts = async () => (await tryFetchContent<{ items: DistrictOption[] }>("/destinations"))?.items ?? [];
/** A district slug from the address bar, or "" for all of Karnataka. */
export const districtSlug = (v?: string) => (v && /^[a-z-]{2,60}$/.test(v) ? v : "");
