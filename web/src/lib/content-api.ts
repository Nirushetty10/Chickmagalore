import { notFound } from "next/navigation";

const BASE = `${process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000"}/api/v1`;

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export interface Place {
  openingTime?: string | null;
  closingTime?: string | null;
  closedDays?: string[];
  bestMonths?: number[];
  effort?: string | null;
  familyFriendly?: boolean | null;
  visitNote?: string | null;
  id: string;
  slug: string;
  name: string;
  overview: string | null;
  area: string | null;
  featured: boolean;
  imageUrl: string | null;
  imageAlt: string | null;
  gallery?: string[];
  visitMinutes: number | null;
  tags: string[];
  accessNote: string | null;
  latitude: string | null;
  longitude: string | null;
  sourceNote: string | null;
  lastVerifiedAt: string | null;
  updatedAt: string;
  destination: { slug: string; name: string };
}
export interface Guide {
  slug: string;
  title: string;
  summary: string;
  heroImageUrl: string | null;
  heroImageAlt: string | null;
  publishedAt: string | null;
  updatedAt: string;
  author: { name: string };
  body?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

/** No caching in development, so admin changes show at once. */
const REVALIDATE = process.env.NODE_ENV === "development" ? 0 : 300;

/** Server-side fetch. Revalidates every 5 minutes in production; 404 maps to Next's not-found page. */
export async function fetchContent<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { next: { revalidate: REVALIDATE } });
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`API ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

/** For sitemap and similar: returns null instead of throwing when the API is unreachable. */
export async function tryFetchContent<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${BASE}${path}`, { next: { revalidate: REVALIDATE } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export interface Listing {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  imageAlt: string | null;
  subtype: string | null;
  shortDescription: string | null;
  description: string | null;
  address: string | null;
  area: string | null;
  latitude: string | null;
  longitude: string | null;
  contactPhone: string | null;
  whatsappPhone: string | null;
  priceFrom: string | null;
  priceBasis: string | null;
  currency: string;
  capacity: number | null;
  roomsAvailable?: number | null;
  destination?: { slug: string; name: string } | null;
  gallery?: string[];
  verifiedAt: string | null;
  updatedAt: string;
  category: { slug: string; name: string };
  business: { slug: string; name: string };
}
