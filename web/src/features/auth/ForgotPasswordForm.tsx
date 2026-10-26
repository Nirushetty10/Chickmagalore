"use client";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { forgotSchema, type ForgotValues } from "@/schemas/auth";
import { api, toApiError } from "@/services/api";
import { AuthShell } from "./AuthShell";
import { deliveryNote, useEmailMode } from "./emailMode";

export function ForgotPasswordForm() {
  const mode = useEmailMode();
  const note = deliveryNote(mode);
  const send = useMutation({ mutationFn: async (v: ForgotValues) => { await api.post("/auth/forgot-password", v); return v.email; } });
  const { register, handleSubmit, formState: { errors } } = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema) });
  const done = send.isSuccess;

  return (
    <AuthShell heading="Forgot Password?" intro="No worries. Tell us your email and we'll start the reset." points={["Takes about a minute", "Each link works once and expires", "Other sessions are signed out after a reset"]} title={done ? "Check your email" : "Reset Your Password"} subtitle={done ? "If an account exists for that address, a reset link is on its way." : "Enter your registered email address."}>
      {done ? (
        <Stack spacing={2}>
          {note ? <Alert severity="warning">{note}</Alert> : <Typography variant="body2" color="text.secondary">Check your inbox and spam folder. The link expires in 1 hour.</Typography>}
          <Button component={Link} href="/login" variant="outlined">Back to sign in</Button>
        </Stack>
      ) : (
        <Stack component="form" spacing={2} noValidate onSubmit={handleSubmit((v) => send.mutate(v))}>
          {note && <Alert severity="warning">{note}</Alert>}
          {send.isError && <Alert severity="error">{toApiError(send.error).message}</Alert>}
          <TextField label="Email address" type="email" autoComplete="email" error={!!errors.email} helperText={errors.email?.message} {...register("email")} />
          <Button type="submit" variant="contained" size="large" disabled={send.isPending}>{send.isPending ? "Sending…" : "Send reset link"}</Button>
          <Typography variant="body2"><Link href="/login">Back to sign in</Link></Typography>
        </Stack>
      )}
    </AuthShell>
  );
}
