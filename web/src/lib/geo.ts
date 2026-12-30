/** Approximate bounding box of Karnataka. Used only to warn, never to block. */
export const outsideKarnataka = (lat: number, lng: number) => lat < 11.5 || lat > 18.5 || lng < 74 || lng > 78.6;
