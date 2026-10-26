/** Plain link to Google Maps (no embed, no API key). Only used when coordinates are stored. */
export const mapsUrl = (lat: string | number, lng: string | number) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
