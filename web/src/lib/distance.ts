/** "12 km · 25 min drive", or a labelled straight line when road data is missing. */
export const distanceLabel = (d: { distanceKm: number; driveMinutes?: number | null }) =>
  d.driveMinutes == null ? `${d.distanceKm} km straight line` : `${d.distanceKm} km · ${d.driveMinutes} min drive`;
