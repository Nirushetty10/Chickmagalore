"use client";
import { useDistricts } from "./useDistricts";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { PRICE_BASES, listingFormSchema, listingPayload, type ListingFormValues } from "@/schemas/provider";
import { api, toApiError } from "@/services/api";
import { useCategories, useMyBusiness, useSaveListing } from "./providerApi";

type Rec = Record<string, string | number | null | undefined>;
import { DISTRICTS } from "@/lib/districts";
import { ImageUpload } from "@/features/admin/ImageUpload";
import { folderName, placeImages } from "@/lib/place-images";

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const EMPTY: ListingFormValues = { categoryId: "", name: "", subtype: "", shortDescription: "", description: "", address: "", area: "", imageUrl: "", imageAlt: "", latitude: "", longitude: "", contactPhone: "", whatsappPhone: "", priceFrom: "", priceBasis: "", capacity: "" };

export function ListingForm({ id }: { id?: string }) {
  const business = useMyBusiness();
  const existing = useQuery({ queryKey: ["provider", "listing", id], enabled: !!id, queryFn: async () => (await api.get<Rec & { status: string }>(`/provider/listings/${id}`)).data });
  if (business.isPending || (id && existing.isPending)) return <Skeleton variant="rounded" height={320} />;
  if (!business.data) return <Alert severity="info" action={<Button component={Link} href="/provider/profile">Create profile</Button>}>Create your business profile before adding a listing.</Alert>;
  if (existing.error) return <Alert severity="error">{toApiError(existing.error).message}</Alert>;
  const e = existing.data;
  const initial: ListingFormValues = e
    ? { categoryId: s(e.categoryId), destinationId: s(e.destinationId), servedDistricts: (e.servedDistricts as string[] | undefined) ?? [], name: s(e.name), subtype: s(e.subtype), shortDescription: s(e.shortDescription), description: s(e.description), address: s(e.address), area: s(e.area), gallery: (e.gallery as string[] | undefined) ?? [], imageUrl: s(e.imageUrl), imageAlt: s(e.imageAlt), latitude: e.latitude === null ? "" : s(Number(e.latitude)), longitude: e.longitude === null ? "" : s(Number(e.longitude)), contactPhone: s(e.contactPhone), whatsappPhone: s(e.whatsappPhone), priceFrom: e.priceFrom === null ? "" : s(Number(e.priceFrom)), priceBasis: s(e.priceBasis), capacity: s(e.capacity) }
    : EMPTY;
  return <Body id={id} initial={initial} status={e?.status} />;
}

function Body({ id, initial, status }: { id?: string; initial: ListingFormValues; status?: string }) {
  const router = useRouter();
  const categories = useCategories();
  const districts = useDistricts("provider");
  const save = useSaveListing(id);
  const { register, control, handleSubmit, setValue, getValues, watch, formState: { errors } } = useForm<ListingFormValues>({ resolver: zodResolver(listingFormSchema), defaultValues: initial });
  const f = (n: keyof ListingFormValues) => ({ ...register(n), error: !!errors[n], helperText: errors[n]?.message });
  return (
    <Stack component="form" spacing={2} noValidate maxWidth={720} onSubmit={handleSubmit((v) => save.mutate(listingPayload(v), { onSuccess: () => router.push("/provider/listings") }))}>
      <Typography variant="h5" component="h1">{id ? "Edit listing" : "New listing"}</Typography>
      {status === "APPROVED" && <Alert severity="warning">This listing is live. Saving changes sends it back to review and hides it until it is approved again.</Alert>}
      {save.isError && <Alert severity="error">{toApiError(save.error).message}</Alert>}
      <Controller name="destinationId" control={control} render={({ field }) => (
        <TextField select label="District" {...field} value={districts.some((d) => d.id === field.value) ? field.value : ""} helperText="Chikmagalur if not chosen">
          {districts.map((d) => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
        </TextField>
      )} />
      <Controller name="categoryId" control={control} render={({ field }) => (
        <TextField select label="Category" {...field} error={!!errors.categoryId} helperText={errors.categoryId?.message}>
          {(categories.data ?? []).filter((c) => c.slug !== "activities").map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
        </TextField>
      )} />
      <TextField label="Name" {...f("name")} />
      <TextField label="Type (e.g. Homestay, Taxi, Guided trek)" {...f("subtype")} />
      <TextField label="Short description" {...f("shortDescription")} />
      <TextField label="Full description" multiline minRows={5} {...f("description")} />
      <TextField label="Address" {...f("address")} />
      <TextField label="Area (e.g. Mullayanagiri)" {...f("area")} />
      {categories.data?.find((c) => c.id === watch("categoryId"))?.slug === "transport" && (
        <Controller name="servedDistricts" control={control} render={({ field }) => (
          <TextField select label="Districts served" {...field} value={field.value ?? []} slotProps={{ select: { multiple: true } }}>
            {DISTRICTS.map((d) => <MenuItem key={d.slug} value={d.slug}>{d.name}</MenuItem>)}
          </TextField>
        )} />
      )}
      <ImageUpload endpoint="/provider/uploads" folder={folderName(watch("name"))} images={placeImages({ imageUrl: watch("imageUrl"), gallery: watch("gallery") })} onChange={(list) => {
        setValue("imageUrl", list[0] ?? "", { shouldValidate: true, shouldDirty: true });
        setValue("gallery", list.slice(1), { shouldDirty: true });
        if (list.length && !getValues("imageAlt")) setValue("imageAlt", getValues("name"));
      }} />
      <TextField label="Photo URL (optional, if not uploading)" slotProps={{ inputLabel: { shrink: true } }} {...f("imageUrl")} helperText={errors.imageUrl?.message ?? "Only use photos you own or have permission to use."} />
      <TextField label="Photo description (alt text)" slotProps={{ inputLabel: { shrink: true } }} {...f("imageAlt")} />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField label="Latitude" fullWidth {...f("latitude")} />
        <TextField label="Longitude" fullWidth {...f("longitude")} />
      </Stack>
      <TextField label="Contact phone" {...f("contactPhone")} />
      <TextField label="WhatsApp number" {...f("whatsappPhone")} />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField label="Indicative price from (INR)" fullWidth {...f("priceFrom")} />
        <Controller name="priceBasis" control={control} render={({ field }) => (
          <TextField select label="Pricing basis" fullWidth {...field} error={!!errors.priceBasis} helperText={errors.priceBasis?.message}>
            <MenuItem value="">None</MenuItem>
            {PRICE_BASES.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
          </TextField>
        )} />
      </Stack>
      <TextField label="Capacity (guests / seats)" {...f("capacity")} />
      <Stack direction="row" spacing={2}>
        <Button type="submit" variant="contained" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
        <Button onClick={() => router.push("/provider/listings")}>Cancel</Button>
      </Stack>
    </Stack>
  );
}
