// Run from the server folder:  node scripts/check-routing.mjs [lat,lng lat,lng]
import "dotenv/config";

const key = process.env.ORS_API_KEY;
if (!key) {
  console.log("PROBLEM: ORS_API_KEY is not set. Add ORS_API_KEY=your_key to server/.env");
  process.exit(1);
}
// Default test: Chikmagalur town to Hassan town.
const [a, b] = [process.argv[2] ?? "13.3161,75.7720", process.argv[3] ?? "13.0072,76.0962"].map((s) => s.split(",").map(Number));
try {
  const res = await fetch("https://api.heigit.org/openrouteservice/v2/matrix/driving-car", {
    method: "POST",
    headers: { Authorization: key, "Content-Type": "application/json" },
    body: JSON.stringify({ locations: [a, b].map(([lat, lng]) => [lng, lat]), sources: [0], destinations: [1], metrics: ["distance", "duration"], units: "km" }),
    signal: AbortSignal.timeout(10000),
  });
  const text = await res.text();
  if (!res.ok) console.log(`PROBLEM: the service answered ${res.status}: ${text.slice(0, 300)}`);
  else {
    const data = JSON.parse(text);
    const km = data.distances?.[0]?.[0];
    if (typeof km === "number") console.log(`OK: ${km.toFixed(1)} km, ${Math.round(data.durations[0][0] / 60)} min by road`);
    else console.log("PROBLEM: no road route between these points. A pin may be too far from a road.");
  }
} catch (e) {
  console.log(`PROBLEM: could not reach the service (${e.cause?.code ?? e.message}).`);
}
