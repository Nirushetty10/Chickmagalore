"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { MapPinPicker } from "@/components/ui/MapPinPicker";
import { ImageUpload } from "@/features/admin/ImageUpload";
import { folderName } from "@/lib/place-images";
import { useDistricts } from "@/features/provider/useDistricts";
import { api, toApiError } from "@/services/api";

interface Row { id: string; name: string; area: string | null; ownerEmail: string | null; claimed: boolean }

const FIELDS = [
  ["name", "Stay name *"], ["subtype", "Type (Homestay, Resort, Hotel, Cottage)"], ["shortDescription", "Short description *"], ["description", "Full description *"],
  ["area", "Area *"], ["address", "Address"], ["contactPhone", "Contact phone *"], ["priceFrom", "Price per night (INR)"], ["roomsAvailable", "Rooms available"],
  ["capacity", "Max guests"], ["latitude", "Latitude"], ["longitude", "Longitude"], ["ownerEmail", "Owner email (optional, can be added later)"],
] as const;
const NUMBERS = ["priceFrom", "roomsAvailable", "capacity", "latitude", "longitude"];

/** The server's message plus the rejected fields, so the admin knows what to fix. */
function explain(error: unknown): string {
  const fields = (error as { response?: { data?: { error?: { details?: { fieldErrors?: Record<string, string[]> } } } } }).response?.data?.error?.details?.fieldErrors ?? {};
  const list = Object.entries(fields).map(([k, m]) => `${FIELDS.find(([name]) => name === k)?.[1].replace(" *", "") ?? k}: ${m.join(", ")}`);
  return [toApiError(error).message, ...list].join(" · ");
}

const HINTS: Record<string, string> = { contactPhone: "Digits with country code, for example +91 followed by 10 digits", latitude: "Fill latitude and longitude together, or leave both empty" };
const MAX: Record<string, number> = { name: 120, subtype: 60, shortDescription: 200, description: 5000, area: 100, address: 300 };

export function AdminStays() {
  const qc = useQueryClient();
  const [v, setV] = useState<Record<string, string>>({});
  const [images, setImages] = useState<string[]>([]);
  const districts = useDistricts("admin");
  const [district, setDistrict] = useState("");
  const [ok, setOk] = useState(false);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const list = useQuery({ queryKey: ["admin", "stays"], queryFn: async () => (await api.get<{ items: Row[] }>("/admin/stays")).data.items });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "stays"] });
  const add = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {};
      for (const [k] of FIELDS) { const t = (v[k] ?? "").trim(); body[k] = !t ? null : NUMBERS.includes(k) ? Number(t) : t; }
      if (images.length) Object.assign(body, { imageUrl: images[0], gallery: images.slice(1), imageAlt: body.name });
      if (body.priceFrom !== null) body.priceBasis = "PER_NIGHT";
      if (district) body.destinationId = district;
      await api.post("/admin/stays", body);
    },
    onSuccess: () => { setV({}); setImages([]); setOk(false); },
    onSettled: refresh,
  });
  const link = useMutation({ mutationFn: async (r: Row) => api.post(`/admin/stays/${r.id}/owner`, { email: emails[r.id] ?? r.ownerEmail }), onSettled: refresh });

  return (
    <Box>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>Add a stay for an owner</Typography>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
        <TextField select size="small" label="District" value={district} onChange={(e) => setDistrict(e.target.value)} helperText="Chikmagalur if not chosen">
          {districts.map((d) => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
        </TextField>
        {FIELDS.map(([k, label]) => <TextField key={k} size="small" label={label} value={v[k] ?? ""} type={NUMBERS.includes(k) ? "number" : "text"} multiline={k === "description" || k === "shortDescription"} helperText={MAX[k] && k.endsWith("escription") ? `${(v[k] ?? "").length}/${MAX[k]}` : HINTS[k]} slotProps={{ htmlInput: { maxLength: MAX[k] } }} onChange={(e) => setV({ ...v, [k]: e.target.value })} />)}
      </Box>
      <Box sx={{ mt: 2 }}><MapPinPicker lat={v.latitude ?? ""} lng={v.longitude ?? ""} onChange={(latitude, longitude) => setV((old) => ({ ...old, latitude, longitude }))} /></Box>
      <Box sx={{ mt: 2 }}><ImageUpload endpoint="/admin/uploads/listings" folder={folderName(v.name ?? "")} images={images} onChange={setImages} /></Box>
      <FormControlLabel sx={{ display: "block", my: 1 }} control={<Checkbox checked={ok} onChange={(e) => setOk(e.target.checked)} />} label="I have the owner’s permission to list this property and use its photos" />
      {add.isError && <Alert severity="error" sx={{ mb: 1 }}>{explain(add.error)}</Alert>}
      {add.isSuccess && <Alert severity="success" sx={{ mb: 1 }}>The stay is now listed.</Alert>}
      <Button variant="contained" disabled={!ok || add.isPending} onClick={() => add.mutate()}>Add and list</Button>

      <Typography variant="h6" component="h2" sx={{ mt: 4, mb: 1 }}>Stays added by admin</Typography>
      {link.isError && <Alert severity="error">{toApiError(link.error).message}</Alert>}
      {link.isSuccess && <Alert severity="success">Owner link sent.</Alert>}
      {list.data?.map((r) => (
        <Box key={r.id} sx={{ display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap", py: 1.5, borderBottom: 1, borderColor: "divider" }}>
          <Typography sx={{ flex: 1, minWidth: 180 }}>{r.name}{r.area ? `, ${r.area}` : ""}</Typography>
          {r.claimed ? <Typography variant="body2" color="text.secondary">Owned by {r.ownerEmail}</Typography> : (
            <>
              <TextField size="small" type="email" label="Owner email" value={emails[r.id] ?? r.ownerEmail ?? ""} onChange={(e) => setEmails({ ...emails, [r.id]: e.target.value })} />
              <Button variant="outlined" disabled={link.isPending || !(emails[r.id] ?? r.ownerEmail)} onClick={() => link.mutate(r)}>Send owner link</Button>
            </>
          )}
        </Box>
      ))}
    </Box>
  );
}
