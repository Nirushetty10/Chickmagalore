"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { loginSchema, type LoginValues } from "@/schemas/auth";
import { toApiError } from "@/services/api";
import { safeRedirect } from "@/lib/redirect";
import { AuthFormShell } from "./AuthFormShell";
import { useAuth } from "./useAuth";

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { login } = useAuth();
  const [show, setShow] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = (values: LoginValues) =>
    login.mutate(values, { onSuccess: () => router.replace(safeRedirect(next)) });

  return (
    <AuthFormShell mode="login" title="Welcome Back" subtitle="Sign in to plan your next Chikmagalur trip.">
      <Stack component="form" spacing={2} noValidate onSubmit={handleSubmit(onSubmit)}>
        {login.isError && <Alert severity="error">{toApiError(login.error).message}</Alert>}
        <TextField label="Email" type="email" autoComplete="email" error={!!errors.email} helperText={errors.email?.message} {...register("email")} />
        <TextField label="Password" type={show ? "text" : "password"} autoComplete="current-password" error={!!errors.password} helperText={errors.password?.message} {...register("password")}
          slotProps={{ input: { endAdornment: <InputAdornment position="end"><IconButton aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((v) => !v)} edge="end">{show ? <VisibilityOff /> : <Visibility />}</IconButton></InputAdornment> } }} />
        <Typography variant="body2" sx={{ textAlign: "right" }}><Link href="/forgot-password">Forgot password?</Link></Typography>
        <Button type="submit" variant="contained" size="large" disabled={login.isPending}>
          {login.isPending ? "Signing in…" : "Sign in"}
        </Button>
        <Typography variant="body2">
          Don&apos;t have an account? <Link href="/register">Sign up</Link>
        </Typography>
      </Stack>
    </AuthFormShell>
  );
}
