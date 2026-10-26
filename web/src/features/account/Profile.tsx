"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { profileFormSchema, profilePayload, type ProfileFormValues } from "@/schemas/profile";
import { api, toApiError } from "@/services/api";
import { useAuth, type AuthUser } from "@/features/auth/useAuth";
import { deliveryNote, useEmailMode } from "@/features/auth/emailMode";
import { AccountLayout } from "./AccountLayout";

const CARD = { p: 3, bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 2px 14px rgba(28,40,34,0.08)" } as const;

export function Profile() {
  return (
    <AccountLayout title="My Profile" subtitle="Manage your personal information and account.">
      <Body />
    </AccountLayout>
  );
}

function Body() {
  const { user } = useAuth();
  const counts = useCounts();
  if (!user) return <Skeleton variant="rounded" height={240} />;
  return (
    <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1fr) 300px" }, alignItems: "start" }}>
      <Details user={user} />
      <Stack spacing={3}>
        <Box sx={CARD}>
          <Typography variant="h6" component="h2" gutterBottom>Your travel journey</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, textAlign: "center" }}>
            {([["Trips", counts.trips], ["Saved", counts.saved], ["Enquiries", counts.enquiries]] as const).map(([label, n]) => (
              <Box key={label}><Typography variant="h4" component="p">{n ?? "–"}</Typography><Typography variant="caption" color="text.secondary">{label}</Typography></Box>
            ))}
          </Box>
        </Box>
        <Box sx={CARD}>
          <Typography variant="h6" component="h2" gutterBottom>Account</Typography>
          <Typography variant="body2" color="text.secondary">Email</Typography>
          <Typography>{user.email}</Typography>
          <VerifyStatus user={user} />
          {user.createdAt && <><Typography variant="body2" color="text.secondary">Member since</Typography><Typography sx={{ mb: 1 }}>{new Date(user.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</Typography></>}
          <Stack direction="row" gap={0.75} flexWrap="wrap">{user.roles.map((r) => <Chip key={r} size="small" label={r.toLowerCase()} />)}</Stack>
        </Box>
      </Stack>
    </Box>
  );
}

/** Shows verified only when the server says so; otherwise offers a resend (and is honest if email can't be delivered). */
function VerifyStatus({ user }: { user: AuthUser }) {
  const qc = useQueryClient();
  const mode = useEmailMode();
  const note = deliveryNote(mode);
  const resend = useMutation({ mutationFn: async () => (await api.post<{ alreadyVerified: boolean }>("/auth/resend-verification")).data, onSuccess: (r) => { if (r.alreadyVerified) qc.invalidateQueries({ queryKey: ["auth", "me"] }); } });
  if (user.emailVerifiedAt) return <Chip size="small" color="success" label="Email verified" sx={{ mb: 1 }} />;
  return (
    <Box sx={{ mb: 1 }}>
      <Chip size="small" label="Email not verified" sx={{ mb: 0.5 }} />
      {note && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{note}</Typography>}
      {resend.isError && <Typography variant="caption" color="error" sx={{ display: "block" }}>{toApiError(resend.error).message}</Typography>}
      {resend.isSuccess && !resend.data.alreadyVerified && <Typography variant="caption" sx={{ display: "block" }}>A new verification link was created.</Typography>}
      <Button size="small" disabled={resend.isPending} onClick={() => resend.mutate()}>Resend verification email</Button>
    </Box>
  );
}

/** Real numbers from the traveler's own lists. */
function useCounts() {
  const trips = useQuery({ queryKey: ["trips"], queryFn: async () => (await api.get<{ items: unknown[] }>("/trips")).data.items.length });
  const saved = useQuery({ queryKey: ["favorites-count"], queryFn: async () => (await api.get<{ items: unknown[] }>("/favorites")).data.items.length });
  const enquiries = useQuery({ queryKey: ["my-enquiries-count"], queryFn: async () => (await api.get<{ total: number }>("/my/enquiries", { params: { pageSize: 1 } })).data.total });
  return { trips: trips.data, saved: saved.data, enquiries: enquiries.data };
}

function Details({ user }: { user: AuthUser }) {
  const qc = useQueryClient();
  const [saved, setSaved] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<ProfileFormValues>({ resolver: zodResolver(profileFormSchema), defaultValues: { name: user.name, phone: user.phone ?? "" } });
  const save = useMutation({
    mutationFn: async (v: ProfileFormValues) => (await api.patch<{ user: AuthUser }>("/auth/me", profilePayload(v))).data.user,
    onSuccess: (u) => { qc.setQueryData(["auth", "me"], u); setSaved(true); },
  });
  const f = (n: keyof ProfileFormValues) => ({ ...register(n), error: !!errors[n], helperText: errors[n]?.message });
  return (
    <Stack component="form" spacing={2} noValidate sx={CARD} onSubmit={handleSubmit((v) => { setSaved(false); save.mutate(v); })} aria-label="Personal details">
      <Typography variant="h5" component="h2">Personal details</Typography>
      {save.isError && <Alert severity="error">{toApiError(save.error).message}</Alert>}
      {saved && <Alert severity="success">Saved.</Alert>}
      <TextField label="Full name" autoComplete="name" {...f("name")} />
      <TextField label="Phone number" autoComplete="tel" {...f("phone")} helperText={errors.phone?.message ?? "Optional. Providers only see it if you include it in an enquiry."} />
      <TextField label="Email" value={user.email} disabled helperText="Your email can't be changed here." />
      <Button type="submit" variant="contained" disabled={save.isPending} sx={{ alignSelf: "flex-start" }}>{save.isPending ? "Saving…" : "Save changes"}</Button>
    </Stack>
  );
}
