"use client";
import { useRouter } from "next/navigation";
import { placeImages } from "@/lib/place-images";
import { MapPinPicker } from "@/components/ui/MapPinPicker";
import { PlaceVisitFields } from "./PlaceVisitFields";
import { ImageUpload } from "./ImageUpload";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { INTERESTS, placeFormSchema, placePayload, type PlaceFormValues } from "@/schemas/admin";
import { toApiError } from "@/services/api";
import { useAdminItem, useLookup, useSave } from "./adminApi";

interface PlaceRecord {
  destinationId: string;
  slug: string;
  name: string;
  overview: string | null;
  area: string | null;
  featured: boolean;
  imageUrl: string | null;
  gallery?: string[];
  imageAlt: string | null;
  visitMinutes: number | null;
  tags: string[];
  accessNote: string | null;
  excludeFromPlanner: boolean;
  openingTime?: string | null;
  closingTime?: string | null;
  closedDays?: string[] | null;
  bestMonths?: number[] | null;
  effort?: string | null;
  familyFriendly?: boolean | null;
  visitNote?: string | null;
  latitude: string | number | null;
  longitude: string | number | null;
  sourceNote: string | null;
  lastVerifiedAt: string | null;
  status: PlaceFormValues["status"];
}

const EMPTY: PlaceFormValues = { openingTime: "", closingTime: "", closedDays: [], bestMonths: [], effort: "", familyFriendly: "", visitNote: "", destinationId: "", slug: "", name: "", overview: "", area: "", featured: false, imageUrl: "", gallery: [], imageAlt: "", visitMinutes: "", tags: [], accessNote: "", excludeFromPlanner: false, latitude: "", longitude: "", sourceNote: "", lastVerifiedAt: "", status: "DRAFT" };

const toValues = (p: PlaceRecord): PlaceFormValues => ({
  destinationId: p.destinationId,
  slug: p.slug,
  name: p.name,
  overview: p.overview ?? "",
  area: p.area ?? "",
  featured: p.featured,
  imageUrl: p.imageUrl ?? "",
  gallery: p.gallery ?? [],
  imageAlt: p.imageAlt ?? "",
  visitMinutes: p.visitMinutes === null ? "" : String(p.visitMinutes),
  tags: p.tags as PlaceFormValues["tags"],
  accessNote: p.accessNote ?? "",
  excludeFromPlanner: p.excludeFromPlanner,
  openingTime: p.openingTime ?? "",
  closingTime: p.closingTime ?? "",
  closedDays: p.closedDays ?? [],
  bestMonths: (p.bestMonths ?? []).map(String),
  effort: p.effort ?? "",
  familyFriendly: p.familyFriendly == null ? "" : p.familyFriendly ? "YES" : "NO",
  visitNote: p.visitNote ?? "",
  latitude: p.latitude === null ? "" : String(Number(p.latitude)),
  longitude: p.longitude === null ? "" : String(Number(p.longitude)),
  sourceNote: p.sourceNote ?? "",
  lastVerifiedAt: p.lastVerifiedAt ? p.lastVerifiedAt.slice(0, 10) : "",
  status: p.status,
});

export function PlaceForm({ id }: { id?: string }) {
  const existing = useAdminItem<PlaceRecord>("places", id ?? "");
  if (id && existing.isPending) return <Skeleton variant="rounded" height={320} />;
  if (id && existing.error) return <Alert severity="error">{toApiError(existing.error).message}</Alert>;
  return <PlaceFormBody id={id} initial={id && existing.data ? toValues(existing.data) : EMPTY} />;
}

function PlaceFormBody({ id, initial }: { id?: string; initial: PlaceFormValues }) {
  const router = useRouter();
  const destinations = useLookup<{ id: string; name: string }>("destinations");
  const save = useSave("places", id);
  const { register, control, handleSubmit, setValue, getValues, watch, formState: { errors } } = useForm<PlaceFormValues>({ resolver: zodResolver(placeFormSchema), defaultValues: initial });
  const field = (name: keyof PlaceFormValues) => ({ ...register(name), error: !!errors[name], helperText: errors[name]?.message });

  return (
    <Stack component="form" spacing={2} noValidate maxWidth={720} onSubmit={handleSubmit((v) => save.mutate(placePayload(v), { onSuccess: () => router.push("/admin/places") }))}>
      <Typography variant="h5" component="h1">{id ? "Edit place" : "New place"}</Typography>
      {save.isError && <Alert severity="error">{toApiError(save.error).message}</Alert>}
      <Controller name="destinationId" control={control} render={({ field: f }) => (
        <TextField select label="Destination" {...f} error={!!errors.destinationId} helperText={errors.destinationId?.message ?? (destinations.isError ? "Couldn't load destinations" : undefined)}>
          {(destinations.data ?? []).map((d) => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
        </TextField>
      )} />
      <TextField label="Name" {...field("name")} />
      <TextField label="Slug" {...field("slug")} helperText={errors.slug?.message ?? "Changing a published slug creates a redirect from the old URL"} />
      <TextField label="Area" {...field("area")} />
      <ImageUpload folder={watch("slug")} images={placeImages({ imageUrl: watch("imageUrl"), gallery: watch("gallery") })} onChange={(list) => {
        setValue("imageUrl", list[0] ?? "", { shouldValidate: true, shouldDirty: true });
        setValue("gallery", list.slice(1), { shouldDirty: true });
        if (list.length && !getValues("imageAlt")) setValue("imageAlt", getValues("name"));
      }} />
      <TextField label="Image URL or /images/ path" slotProps={{ inputLabel: { shrink: true } }} {...field("imageUrl")} helperText={errors.imageUrl?.message ?? "Use only licensed or permitted photos"} />
      <TextField label="Image alt text" slotProps={{ inputLabel: { shrink: true } }} {...field("imageAlt")} />
      <Controller name="featured" control={control} render={({ field: f }) => (
        <FormControlLabel control={<Checkbox checked={f.value} onChange={(e) => f.onChange(e.target.checked)} />} label="Feature on the home page (“Must Visit”)" />
      )} />
      <TextField label="Overview" multiline minRows={4} {...field("overview")} />
      <MapPinPicker lat={watch("latitude")} lng={watch("longitude")} onChange={(lat, lng) => {
        setValue("latitude", lat, { shouldDirty: true, shouldValidate: true });
        setValue("longitude", lng, { shouldDirty: true, shouldValidate: true });
      }} />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField slotProps={{ inputLabel: { shrink: true } }} label="Latitude" fullWidth {...field("latitude")} />
        <TextField slotProps={{ inputLabel: { shrink: true } }} label="Longitude" fullWidth {...field("longitude")} />
      </Stack>
      <Typography variant="subtitle2" sx={{ pt: 1 }}>Trip planner</Typography>
      <TextField label="Typical visit length (minutes)" {...field("visitMinutes")} helperText={errors.visitMinutes?.message ?? "Leave blank unless sourced; the planner will not guess"} />
      <Controller name="tags" control={control} render={({ field: f }) => (
        <TextField select label="Interest tags" slotProps={{ select: { multiple: true } }} {...f} value={f.value ?? []} helperText="Used to match travelers' interests">
          {INTERESTS.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
        </TextField>
      )} />
      <TextField label="Access note (permits, restrictions, weather)" multiline minRows={2} {...field("accessNote")} helperText={errors.accessNote?.message ?? "Only add verified information; it is shown to travelers"} />
      <PlaceVisitFields control={control} />
      <Controller name="excludeFromPlanner" control={control} render={({ field: f }) => (
        <FormControlLabel control={<Checkbox checked={f.value} onChange={(e) => f.onChange(e.target.checked)} />} label="Never schedule this place automatically (known restriction)" />
      )} />
      <TextField label="Source of facts" {...field("sourceNote")} helperText="Where time-sensitive details came from" />
      <TextField label="Last verified" type="date" slotProps={{ inputLabel: { shrink: true } }} {...field("lastVerifiedAt")} />
      <Controller name="status" control={control} render={({ field: f }) => (
        <TextField select label="Status" {...f}>
          <MenuItem value="DRAFT">Draft (not public)</MenuItem>
          <MenuItem value="PUBLISHED">Published</MenuItem>
          <MenuItem value="ARCHIVED">Archived (not public)</MenuItem>
        </TextField>
      )} />
      <Stack direction="row" spacing={2}>
        <Button type="submit" variant="contained" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
        <Button onClick={() => router.push("/admin/places")}>Cancel</Button>
      </Stack>
    </Stack>
  );
}