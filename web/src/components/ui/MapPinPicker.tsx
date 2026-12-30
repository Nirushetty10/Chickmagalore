"use client";
import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MapLibre, Marker } from "maplibre-gl";
import { outsideKarnataka } from "@/lib/geo";

const CENTRE: [number, number] = [75.77, 13.32]; // Chikmagalur town, as [lng, lat]
const valid = (lat: string, lng: string) => lat.trim() !== "" && lng.trim() !== "" && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180;

/** Drag the pin or click the map to set coordinates. Typing in the fields moves the pin. */
export function MapPinPicker({ lat, lng, onChange }: { lat: string; lng: string; onChange: (lat: string, lng: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const marker = useRef<Marker | null>(null);
  const change = useRef(onChange);
  change.current = onChange;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import("maplibre-gl").then(({ default: gl }) => {
      if (cancelled || !box.current) return;
      const m = new gl.Map({ container: box.current, style: "https://tiles.openfreemap.org/styles/liberty", center: CENTRE, zoom: 8 });
      m.addControl(new gl.NavigationControl());
      const pin = new gl.Marker({ draggable: true }).setLngLat(CENTRE).addTo(m);
      const report = (p: { lat: number; lng: number }) => change.current(p.lat.toFixed(6), p.lng.toFixed(6));
      pin.on("dragend", () => report(pin.getLngLat()));
      m.on("click", (e) => { pin.setLngLat(e.lngLat); report(e.lngLat); });
      m.on("error", () => { if (!m.isStyleLoaded()) setFailed(true); });
      map.current = m;
      marker.current = pin;
      setReady(true);
    }).catch(() => setFailed(true));
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    if (!ready || !valid(lat, lng)) return;
    const at: [number, number] = [Number(lng), Number(lat)];
    marker.current?.setLngLat(at);
    if (!map.current?.getBounds().contains(at)) map.current?.jumpTo({ center: at });
  }, [ready, lat, lng]);

  return (
    <Box>
      {failed && <Alert severity="info" sx={{ mb: 1 }}>The map couldn’t load. Type the latitude and longitude instead.</Alert>}
      <Box ref={box} role="application" aria-label="Map: click or drag the pin to set the location" sx={{ height: 300, borderRadius: 2, overflow: "hidden", display: failed ? "none" : "block" }} />
      {valid(lat, lng) && outsideKarnataka(Number(lat), Number(lng)) && <Alert severity="warning" sx={{ mt: 1 }}>This point looks outside Karnataka. Please check it.</Alert>}
    </Box>
  );
}
