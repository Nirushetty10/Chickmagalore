"use client";
import type { UseFormReturn } from "react-hook-form";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { MapPinPicker } from "@/components/ui/MapPinPicker";
import { PIN, START_POINTS } from "@/lib/start-points";
import type { PlannerFormValues } from "@/schemas/planner";

/** Where and when the trip starts. */
export function StartFields({ form }: { form: UseFormReturn<PlannerFormValues> }) {
  const { register, setValue, watch, formState: { errors } } = form;
  const name = watch("startLocation");
  const set = (key: "startLocation" | "startLat" | "startLng", value: string) => setValue(key, value, { shouldDirty: true });
  const choose = (next: string) => {
    const city = START_POINTS.find((c) => c.name === next);
    set("startLocation", next);
    set("startLat", city ? String(city.lat) : "");
    set("startLng", city ? String(city.lng) : "");
  };
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <TextField select label="Start from" value={name === PIN || START_POINTS.some((c) => c.name === name) ? name : ""} onChange={(e) => choose(e.target.value)} helperText="Includes the drive there and back">
        <MenuItem value="">Not chosen</MenuItem>
        {START_POINTS.map((c) => <MenuItem key={c.name} value={c.name}>{c.name}</MenuItem>)}
        <MenuItem value={PIN}>Choose on the map</MenuItem>
      </TextField>
      {name === PIN && <MapPinPicker lat={watch("startLat") ?? ""} lng={watch("startLng") ?? ""} onChange={(lat, lng) => { set("startLat", lat); set("startLng", lng); }} />}
      <TextField type="date" label="Start date" slotProps={{ inputLabel: { shrink: true } }} {...register("startDate")} error={!!errors.startDate} helperText={errors.startDate?.message ?? "Used to check weekly closing days"} />
    </Box>
  );
}
