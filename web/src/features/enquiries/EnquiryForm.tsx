"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormHelperText from "@mui/material/FormHelperText";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { enquiryFormSchema, enquiryPayload, type EnquiryFormValues } from "@/schemas/enquiry";
import { api, toApiError } from "@/services/api";

interface Created { reference: string; accessToken?: string; duplicate: boolean }

const DEFAULTS: EnquiryFormValues = { travelerName: "", travelerEmail: "", travelerPhone: "", startDate: "", endDate: "", travelerCount: "1", budget: "", message: "", consent: false, website: "" };

export function EnquiryForm({ listingSlug, listingName }: { listingSlug: string; listingName: string }) {
  const [done, setDone] = useState<Created | null>(null);
  const send = useMutation({ mutationFn: async (v: EnquiryFormValues) => (await api.post<Created>("/enquiries", enquiryPayload(listingSlug, v))).data, onSuccess: setDone });
  const { register, handleSubmit, formState: { errors } } = useForm<EnquiryFormValues>({ resolver: zodResolver(enquiryFormSchema), defaultValues: DEFAULTS });
  const f = (n: keyof EnquiryFormValues) => ({ ...register(n), error: !!errors[n], helperText: errors[n]?.message as string | undefined });

  if (done) {
    const link = done.accessToken ? `/enquiries/${done.reference}?token=${done.accessToken}` : null;
    return (
      <Alert severity="success" role="status">
        <Typography fontWeight={600}>{done.duplicate ? "You already sent this enquiry." : "Your enquiry has been recorded."} Reference {done.reference}</Typography>
        <Typography variant="body2" sx={{ mt: 1 }}>
          It is now available to the provider. This is a request, not a booking, and nothing is confirmed until you agree details directly with them.
        </Typography>
        {link && (
          <Typography variant="body2" sx={{ mt: 1 }}>
            Save your private link to check replies and quotes: <Link href={link}>{done.reference}</Link>. It is shown only now, and anyone with it can view this enquiry.
          </Typography>
        )}
      </Alert>
    );
  }

  return (
    <Stack component="form" spacing={2} noValidate onSubmit={handleSubmit((v) => send.mutate(v))} aria-label={`Enquire about ${listingName}`}>
      <Typography variant="h5" component="h2">Send an enquiry</Typography>
      {send.isError && <Alert severity="error">{toApiError(send.error).message}</Alert>}
      <TextField label="Your name" autoComplete="name" {...f("travelerName")} />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField label="Email" type="email" autoComplete="email" fullWidth {...f("travelerEmail")} />
        <TextField label="Phone / WhatsApp" autoComplete="tel" fullWidth {...f("travelerPhone")} />
      </Stack>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField label="From" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...f("startDate")} />
        <TextField label="To" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...f("endDate")} />
        <TextField label="Travelers" fullWidth {...f("travelerCount")} />
      </Stack>
      <TextField label="Budget (INR, optional)" {...f("budget")} />
      <TextField label="Message" multiline minRows={3} {...f("message")} />
      {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-10000px", height: 0, width: 0, opacity: 0 }} {...register("website")} />
      <div>
        <FormControlLabel control={<Checkbox {...register("consent")} />} label="I agree to share these details with the provider so they can reply." />
        {errors.consent && <FormHelperText error>{errors.consent.message}</FormHelperText>}
      </div>
      <Button type="submit" variant="contained" size="large" disabled={send.isPending}>{send.isPending ? "Sending…" : "Send enquiry"}</Button>
    </Stack>
  );
}
