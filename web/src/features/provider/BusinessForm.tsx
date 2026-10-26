"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { businessFormSchema, businessPayload, type BusinessFormValues } from "@/schemas/provider";
import { toApiError } from "@/services/api";
import { useMyBusiness, useSaveBusiness } from "./providerApi";

export function BusinessForm() {
  const business = useMyBusiness();
  if (business.isPending) return <Skeleton variant="rounded" height={260} />;
  if (business.error) return <Alert severity="error">{toApiError(business.error).message}</Alert>;
  const b = business.data;
  return (
    <BusinessFormBody
      exists={!!b}
      initial={{ name: b?.name ?? "", description: b?.description ?? "", phone: b?.phone ?? "", whatsappPhone: b?.whatsappPhone ?? "" }}
    />
  );
}

function BusinessFormBody({ exists, initial }: { exists: boolean; initial: BusinessFormValues }) {
  const save = useSaveBusiness(exists);
  const [saved, setSaved] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<BusinessFormValues>({ resolver: zodResolver(businessFormSchema), defaultValues: initial });
  const f = (n: keyof BusinessFormValues) => ({ ...register(n), error: !!errors[n], helperText: errors[n]?.message });
  return (
    <Stack component="form" spacing={2} noValidate maxWidth={640} onSubmit={handleSubmit((v) => { setSaved(false); save.mutate(businessPayload(v), { onSuccess: () => setSaved(true) }); })}>
      <Typography variant="h5" component="h1">{exists ? "Business profile" : "Create your business profile"}</Typography>
      {!exists && <Alert severity="info">You need a business profile before you can add listings.</Alert>}
      {save.isError && <Alert severity="error">{toApiError(save.error).message}</Alert>}
      {saved && <Alert severity="success">Saved.</Alert>}
      <TextField label="Business name" {...f("name")} />
      <TextField label="About your business" multiline minRows={3} {...f("description")} />
      <TextField label="Phone" {...f("phone")} />
      <TextField label="WhatsApp number" {...f("whatsappPhone")} />
      <Button type="submit" variant="contained" disabled={save.isPending} sx={{ alignSelf: "flex-start" }}>{save.isPending ? "Saving…" : "Save"}</Button>
    </Stack>
  );
}
