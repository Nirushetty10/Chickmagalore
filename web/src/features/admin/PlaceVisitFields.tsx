"use client";
import { Controller, type Control } from "react-hook-form";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { PlaceFormValues } from "@/schemas/admin";

const DAYS = [["MON", "Monday"], ["TUE", "Tuesday"], ["WED", "Wednesday"], ["THU", "Thursday"], ["FRI", "Friday"], ["SAT", "Saturday"], ["SUN", "Sunday"]] as const;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((m, i) => [String(i + 1), m] as const);
const EFFORT = [["", "Unknown"], ["EASY", "Easy"], ["MODERATE", "Moderate"], ["HARD", "Hard"]] as const;
const FAMILY = [["", "Unknown"], ["YES", "Yes"], ["NO", "No"]] as const;

type Name = "openingTime" | "closingTime" | "closedDays" | "bestMonths" | "effort" | "familyFriendly" | "visitNote";

/** Visit details used by the planner and suggestions. Leave anything unverified empty. */
export function PlaceVisitFields({ control }: { control: Control<PlaceFormValues> }) {
  const input = (name: Name, label: string, options?: readonly (readonly [string, string])[], extra: { multiple?: boolean; time?: boolean; max?: number } = {}) => (
    <Controller name={name} control={control} render={({ field, fieldState }) => (
      <TextField {...field} value={field.value ?? (extra.multiple ? [] : "")} label={label} fullWidth select={!!options} type={extra.time ? "time" : "text"}
        error={!!fieldState.error} helperText={fieldState.error?.message}
        slotProps={{ select: { multiple: extra.multiple }, htmlInput: { maxLength: extra.max }, ...(extra.time && { inputLabel: { shrink: true } }) }}>
        {options?.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
      </TextField>
    )} />
  );
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
      <Typography component="legend" variant="subtitle1" sx={{ mb: 1 }}>Visit details (leave empty if unknown)</Typography>
      {input("openingTime", "Opening time", undefined, { time: true })}
      {input("closingTime", "Closing time", undefined, { time: true })}
      {input("closedDays", "Closed days", DAYS, { multiple: true })}
      {input("bestMonths", "Best months", MONTHS, { multiple: true })}
      {input("effort", "Effort", EFFORT)}
      {input("familyFriendly", "Family friendly", FAMILY)}
      {input("visitNote", "Parking or last-walk note", undefined, { max: 300 })}
    </Box>
  );
}
