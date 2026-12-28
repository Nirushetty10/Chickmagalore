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

/** Uploads several photos into the place's own folder. The first image is the cover. */
export function ImageUpload({ folder, images, onChange }: { folder: string; images: string[]; onChange: (images: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const validFolder = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(folder);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // lets the same files be chosen again
    if (!files.length) return;
    if (images.length + files.length > MAX_IMAGES) return setError(`A place can have up to ${MAX_IMAGES} images.`);
    if (files.some((f) => !TYPES.includes(f.type) || f.size > MAX_BYTES)) return setError("Choose JPG, PNG or WebP images up to 5 MB each.");
    setError(null);
    setBusy(true);
    let next = images;
    try {
      for (const file of files) {
        const { data } = await api.post<{ url: string }>(`/admin/uploads/places?folder=${folder}`, file, { headers: { "Content-Type": file.type }, timeout: 60_000 });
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
      <Button component="label" variant="outlined" startIcon={<UploadFile />} disabled={busy || !validFolder}>
        {busy ? "Uploading…" : "Upload images"}
        <input type="file" hidden multiple accept={TYPES.join(",")} onChange={pick} />
      </Button>
      {!validFolder && <Box sx={{ mt: 0.5, fontSize: 12, color: "text.secondary" }}>Enter the slug first. It names the image folder.</Box>}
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
