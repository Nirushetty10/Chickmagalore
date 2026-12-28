/** Cover photo first, then the rest, without blanks or repeats. No "use client": server and client both call it. */
export const placeImages = (p: { imageUrl?: string | null; gallery?: string[] | null }) =>
  [...new Set([p.imageUrl, ...(p.gallery ?? [])].filter((u): u is string => !!u))];
