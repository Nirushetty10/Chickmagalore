/** Which districts a plan may draw from: the chosen ones, else those of the places the visitor added. */
export const planDistricts = (chosen: string[], addedPlaceDistricts: string[]) => [...new Set(chosen.length ? chosen : addedPlaceDistricts)];

/** Places come from those districts, plus anything the visitor added. No district at all means no restriction. */
export const placeScope = (districts: string[], addedIds: string[]) =>
  districts.length ? { OR: [{ destination: { slug: { in: districts } } }, ...(addedIds.length ? [{ id: { in: addedIds } }] : [])] } : {};
/** Listings in those districts, or (transport) serving them. */
export const listingScope = (districts: string[]) => (districts.length ? { OR: [{ destination: { slug: { in: districts } } }, { servedDistricts: { hasSome: districts } }] } : {});
