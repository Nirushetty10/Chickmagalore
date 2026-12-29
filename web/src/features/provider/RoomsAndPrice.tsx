"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { api, toApiError } from "@/services/api";

/** Owner-controlled availability and price: goes live at once, with no review. */
function Fields({ id, price, rooms }: { id: string; price: string | null; rooms: number | null }) {
  const qc = useQueryClient();
  const [p, setP] = useState(price ? String(Number(price)) : "");
  const [r, setR] = useState(rooms === null ? "" : String(rooms));
  const save = useMutation({
    mutationFn: async () => api.patch(`/provider/listings/${id}/availability`, { priceFrom: p === "" ? null : Number(p), roomsAvailable: r === "" ? null : Number(r) }),
    onSuccess: () => qc.invalidateQueries(),
  });
  return (
    <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center", my: 1 }}>
      <TextField size="small" type="number" label="Rooms available" value={r} onChange={(e) => setR(e.target.value)} />
      <TextField size="small" type="number" label="Price (INR)" value={p} onChange={(e) => setP(e.target.value)} />
      <Button size="small" variant="outlined" disabled={save.isPending} onClick={() => save.mutate()}>Update</Button>
      {save.isSuccess && <Alert severity="success">Updated</Alert>}
      {save.isError && <Alert severity="error">{toApiError(save.error).message}</Alert>}
    </Box>
  );
}

type Props = { id: string; price: string | null; rooms: number | null };

/** Collapsed until asked for, to keep the listing cards short. */
export function RoomsAndPrice(props: Props) {
  const [open, setOpen] = useState(false);
  return open ? <Fields {...props} /> : <Button size="small" onClick={() => setOpen(true)}>Update rooms &amp; price</Button>;
}
