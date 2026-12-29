/** Cover photo first, then the rest, without blanks or repeats. No "use client": server and client both call it. */
export const placeImages = (p: { imageUrl?: string | null; gallery?: string[] | null }) =>
  [...new Set([p.imageUrl, ...(p.gallery ?? [])].filter((u): u is string => !!u))];

/** A safe folder name made from a title. */
export const folderName = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");
