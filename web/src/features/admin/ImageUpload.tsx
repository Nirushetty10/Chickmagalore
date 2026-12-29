"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import UploadFile from "@mui/icons-material/UploadFile";
import { api, toApiError } from "@/services/api";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 10;

/** Drag-and-drop or browse. Photos go into the item's own folder. The first image is the cover. */
export function ImageUpload({ folder, images, onChange, endpoint = "/admin/uploads/places" }: { endpoint?: string; folder: string; images: string[]; onChange: (images: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const validFolder = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(folder);

  const [over, setOver] = useState(false);

  const add = async (files: File[]) => {
    if (!files.length || busy || !validFolder) return;
    if (images.length + files.length > MAX_IMAGES) return setError(`You can add up to ${MAX_IMAGES} images.`);
    if (files.some((f) => !TYPES.includes(f.type) || f.size > MAX_BYTES)) return setError("Choose JPG, PNG or WebP images up to 5 MB each.");
    setError(null);
    setBusy(true);
    let next = images;
    try {
      for (const file of files) {
        const { data } = await api.post<{ url: string }>(`${endpoint}?folder=${folder}`, file, { headers: { "Content-Type": file.type }, timeout: 60_000 });
        next = [...next, data.url];
        onChange(next); // keep what has uploaded even if a later file fails
      }
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box>
      <Box component="label"
        onDragOver={(e: React.DragEvent) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e: React.DragEvent) => { e.preventDefault(); setOver(false); void add(Array.from(e.dataTransfer.files)); }}
        sx={{ display: "block", textAlign: "center", p: 3, border: "2px dashed", borderColor: over ? "primary.main" : "divider", borderRadius: 3, bgcolor: over ? "secondary.light" : "background.paper", cursor: validFolder ? "pointer" : "not-allowed", opacity: validFolder ? 1 : 0.6, "&:focus-within": { borderColor: "primary.main" } }}>
        <UploadFile color="primary" />
        <Box sx={{ fontWeight: 600 }}>{busy ? "Uploading…" : "Drop images here or click to browse"}</Box>
        <Box sx={{ fontSize: 12, color: "text.secondary" }}>JPG, PNG or WebP, up to 5 MB each, {MAX_IMAGES} images in all</Box>
        <input type="file" multiple accept={TYPES.join(",")} disabled={busy || !validFolder} style={{ position: "absolute", opacity: 0, width: 1, height: 1 }}
          onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void add(files); }} />
      </Box>
      {!validFolder && <Box sx={{ mt: 0.5, fontSize: 12, color: "text.secondary" }}>Enter the name or slug first. It names the image folder.</Box>}
      {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, mt: 1.5 }}>
        {images.map((src, n) => (
          <Box key={src} sx={{ width: 160 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={`Image ${n + 1}`} style={{ width: "100%", height: 100, objectFit: "cover", borderRadius: 8, display: "block" }} />
            <Button size="small" disabled={busy || n === 0} onClick={() => onChange([src, ...images.filter((u) => u !== src)])}>{n === 0 ? "Cover" : "Make cover"}</Button>
            <Button size="small" color="error" disabled={busy} onClick={() => onChange(images.filter((u) => u !== src))}>Remove</Button>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
