"use client";
import { useEffect, useState } from "react";
import Box from "@mui/material/Box";

const INTERVAL_MS = 5000;
const TURN_MS = 2500;

// Cards share one timer and take turns, so only one of them slides at any moment.
const queue: (() => void)[] = [];
let timer: ReturnType<typeof setInterval> | undefined;

function takeTurns(next: () => void) {
  queue.push(next);
  timer ??= setInterval(() => {
    const first = queue.shift()!;
    queue.push(first);
    first();
  }, TURN_MS);
  return () => {
    queue.splice(queue.indexOf(next), 1);
    if (queue.length) return;
    clearInterval(timer);
    timer = undefined;
  };
}

/** Slowly sliding photos. One image renders as a plain picture: no motion, no dots. */
export function ImageCarousel({ images, alt, height, dots = false }: { images: string[]; alt: string; height: number | string | object; dots?: boolean }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const many = images.length > 1;
  const i = many ? index % images.length : 0;

  useEffect(() => {
    // Respect the visitor's reduced-motion setting.
    if (!many || paused || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const next = () => setIndex((n) => n + 1);
    // Carousels with dots (hero, listing photos) stand alone and keep their own timer.
    if (!dots) return takeTurns(next);
    const t = setInterval(next, INTERVAL_MS);
    return () => clearInterval(t);
  }, [many, paused, dots]);

  return (
    <Box onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} sx={{ position: "relative", overflow: "hidden", height, bgcolor: "#7FB696" }}>
      <Box sx={{ display: "flex", height: "100%", transform: `translateX(-${i * 100}%)`, transition: "transform 1.4s ease-in-out" }}>
        {images.map((src, n) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt={n === 0 ? alt : `${alt}, photo ${n + 1}`} aria-hidden={n !== i} style={{ width: "100%", height: "100%", objectFit: "cover", flexShrink: 0 }} />
        ))}
      </Box>
      {many && dots && (
        <Box sx={{ position: "absolute", bottom: 12, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 1 }}>
          {images.map((src, n) => (
            <Box key={src} component="button" type="button" aria-label={`Show photo ${n + 1}`} aria-current={n === i} onClick={() => setIndex(n)}
              sx={{ width: n === i ? 24 : 10, height: 10, borderRadius: 5, border: 0, p: 0, cursor: "pointer", bgcolor: n === i ? "#fff" : "rgba(255,255,255,.55)" }} />
          ))}
        </Box>
      )}
    </Box>
  );
}