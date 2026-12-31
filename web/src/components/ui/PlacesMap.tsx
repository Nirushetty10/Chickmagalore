"use client";
import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MapLibre, Marker } from "maplibre-gl";
import { readPicked, togglePicked } from "@/features/plan/selection";

export interface MapPlace { id: string; slug: string; name: string; latitude: string | null; longitude: string | null }

/** Popup built with DOM nodes and textContent, so a place name can never inject HTML. */
function popupFor(p: MapPlace) {
  const root = document.createElement("div");
  const name = Object.assign(document.createElement("a"), { textContent: p.name, href: `/places/${encodeURIComponent(p.slug)}` });
  name.style.cssText = "display:block;font-weight:600;margin-bottom:6px;color:#0f3d2a";
  const button = Object.assign(document.createElement("button"), { type: "button" });
  const label = () => (button.textContent = readPicked().some((x) => x.id === p.id) ? "Remove from plan" : "Add to plan");
  button.style.cssText = "padding:6px 12px;border-radius:99px;border:0;background:#145c3f;color:#fff;cursor:pointer";
  button.onclick = () => { togglePicked(p); label(); };
  label();
  root.append(name, button);
  return { root, label };
}

/** MapLibre map with OpenFreeMap tiles. Map credits stay visible. The page's list works without it. */
export function PlacesMap({ places, numbered = false, route = false, height = 420 }: { places: MapPlace[]; numbered?: boolean; route?: boolean; height?: number | { xs: number; md: number } }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(places.map((p) => [p.id, p.latitude, p.longitude]));

  useEffect(() => {
    let map: MapLibre | null = null;
    let cancelled = false;
    const markers: Marker[] = [];
    import("maplibre-gl").then(({ default: gl }) => {
      if (cancelled || !box.current) return;
      const m = new gl.Map({ container: box.current, style: "https://tiles.openfreemap.org/styles/liberty", center: [75.77, 13.32], zoom: 7 });
      map = m;
      m.addControl(new gl.NavigationControl());
      m.on("error", () => { if (!m.isStyleLoaded()) setFailed(true); });
      const points = places.filter((p) => p.latitude && p.longitude).map((p) => ({ p, at: [Number(p.longitude), Number(p.latitude)] as [number, number] }));
      points.forEach(({ p, at }, i) => {
        const el = Object.assign(document.createElement("button"), { type: "button", textContent: numbered ? String(i + 1) : "" });
        el.setAttribute("aria-label", p.name);
        el.style.cssText = "width:28px;height:28px;border-radius:50%;border:3px solid #fff;background:#145c3f;color:#fff;font-weight:700;font-size:12px;box-shadow:0 2px 6px rgba(0,0,0,.35);cursor:pointer";
        const popup = popupFor(p);
        const bubble = new gl.Popup({ offset: 18 }).setDOMContent(popup.root);
        bubble.on("open", popup.label); // the plan may have changed since the pin was drawn
        markers.push(new gl.Marker({ element: el }).setLngLat(at).setPopup(bubble).addTo(m));
      });
      if (points.length) {
        const bounds = new gl.LngLatBounds();
        points.forEach(({ at }) => bounds.extend(at));
        m.fitBounds(bounds, { padding: 50, maxZoom: 12, duration: 0 });
      }
      if (route && points.length > 1) {
        m.on("load", () => {
          m.addSource("route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: points.map((x) => x.at) } } });
          m.addLayer({ id: "route", type: "line", source: "route", paint: { "line-color": "#145c3f", "line-width": 3, "line-dasharray": [2, 1] } });
        });
      }
    }).catch(() => setFailed(true));
    return () => { cancelled = true; markers.forEach((x) => x.remove()); map?.remove(); };
    // `key` stands for `places`: rebuild only when the pins actually change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, numbered, route]);

  if (failed) return <Alert severity="info">The map couldn’t load. All places are still in the list.</Alert>;
  const unmapped = places.filter((p) => !p.latitude || !p.longitude).length;
  return (
    <>
      <Box ref={box} role="region" aria-label="Map of places" sx={{ height, borderRadius: 4, overflow: "hidden" }} />
      {unmapped > 0 && <Alert severity="info" sx={{ mt: 1 }}>{unmapped === 1 ? "1 place has" : `${unmapped} places have`} no map location yet, so no pin is shown.</Alert>}
    </>
  );
}
