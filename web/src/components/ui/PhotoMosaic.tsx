import Box from "@mui/material/Box";

/** One large photo with up to two beside it. Each opens full size. */
export function PhotoMosaic({ images, alt }: { images: string[]; alt: string }) {
  if (!images.length) return null;
  const shown = images.slice(0, 3);
  const extra = images.length - shown.length;
  return (
    <Box sx={{ display: "grid", gap: 1, height: { xs: 260, md: 460 }, borderRadius: 5, overflow: "hidden", gridTemplateColumns: shown.length > 1 ? { xs: "1fr", sm: "2fr 1fr" } : "1fr", gridTemplateRows: shown.length > 2 ? { xs: "1fr", sm: "1fr 1fr" } : "1fr" }}>
      {shown.map((src, i) => (
        <Box key={src} component="a" href={src} target="_blank" rel="noopener noreferrer" aria-label={`Open photo ${i + 1} of ${alt}`}
          sx={{ position: "relative", minHeight: 0, gridRow: i === 0 && shown.length > 2 ? { sm: "span 2" } : "auto", display: i ? { xs: "none", sm: "block" } : "block" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={i ? `${alt}, photo ${i + 1}` : alt} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          {extra > 0 && i === shown.length - 1 && <Box sx={{ position: "absolute", right: 12, bottom: 12, px: 1.5, py: 0.5, borderRadius: 99, bgcolor: "rgba(8,38,26,.85)", color: "#fff" }}>+{extra} more</Box>}
        </Box>
      ))}
    </Box>
  );
}
