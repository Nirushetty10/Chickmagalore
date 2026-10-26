"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { resetSchema, type ResetValues } from "@/schemas/auth";
import { api, toApiError } from "@/services/api";
import { AuthShell } from "./AuthShell";

export function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  const reset = useMutation({ mutationFn: async (v: ResetValues) => api.post("/auth/reset-password", { token, password: v.password }) });
  const { register, handleSubmit, formState: { errors } } = useForm<ResetValues>({ resolver: zodResolver(resetSchema) });
  const body = (() => {
    if (!token) return (
      <Stack spacing={2}><Alert severity="warning">This link is missing its reset code. Please request a new one.</Alert><Button component={Link} href="/forgot-password" variant="contained">Request a new link</Button></Stack>
    );
    if (reset.isSuccess) return (
      <Stack spacing={2}><Alert severity="success">Your password has been changed and you were signed out everywhere.</Alert><Button component={Link} href="/login" variant="contained">Sign in</Button></Stack>
    );
    return (
      <Stack component="form" spacing={2} noValidate onSubmit={handleSubmit((v) => reset.mutate(v))}>
        {reset.isError && <Alert severity="error" action={<Button color="inherit" size="small" component={Link} href="/forgot-password">New link</Button>}>{toApiError(reset.error).message}</Alert>}
        <TextField label="New password" type="password" autoComplete="new-password" error={!!errors.password} helperText={errors.password?.message ?? "At least 10 characters"} {...register("password")} />
        <TextField label="Confirm new password" type="password" autoComplete="new-password" error={!!errors.confirm} helperText={errors.confirm?.message} {...register("confirm")} />
        <Button type="submit" variant="contained" size="large" disabled={reset.isPending}>{reset.isPending ? "Saving…" : "Change password"}</Button>
        <Typography variant="body2"><Link href="/login">Back to sign in</Link></Typography>
      </Stack>
    );
  })();
  return (
    <AuthShell heading="Choose a new" accent="password" intro="Pick something at least 10 characters long." points={["The link works once", "You'll be signed out everywhere", "Then sign in with the new password"]} title="Reset Your Password" subtitle="Enter and confirm a new password.">
      {body}
    </AuthShell>
  );
}
